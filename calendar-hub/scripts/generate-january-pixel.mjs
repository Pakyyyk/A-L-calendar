// Generuje věrnou pixel-art verzi lednové stránky kalendáře (public/calendar/01.jpg -> public/calendar/01-pixel.png).
// Rozlišení 156×220 px je přesný 2× celočíselný násobek kartičky na stojánku (78×110 logických jednotek),
// takže každý pixel se vykreslí s nulovým rozmazáním (nearest-neighbor 1:1) a bez neceločíselných artefaktů.
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_JPG = path.join(ROOT, "public", "calendar", "01.jpg");
const OUT_PNG = path.join(ROOT, "public", "calendar", "01-pixel.png");

const PW = 156;
const PH = 220;

// 2×2 Bayerova matice pro čistý retro pixel-art dithering
const BAYER_2X2 = [
  [-0.375, 0.125],
  [0.375, -0.125],
];

// Ostré 3×5 pixel-art číslice 0..9
const DIGITS_3X5 = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "011", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
};

// Serifový pixel-art nápis "Leden" (výška 9 px) přesně podle sazby na 01.jpg
const LEDEN_SERIF = [
  "111000.00000.000110.00000.000000",
  "010000.00000.000010.00000.000000",
  "010000.00000.000010.00000.000000",
  "010000.01110.011110.01110.110110",
  "010000.10001.100010.10001.011001",
  "010000.11111.100010.11111.010001",
  "010000.10000.100010.10000.010001",
  "010001.10001.100010.10001.010001",
  "111111.01110.011111.01110.111011",
];

// Čitelné 3×4 / 3×5 pixel-art zkratky dnů PO ÚT ST ČT PÁ SO NE (včetně háčku a čárek!)
const DOW_GLYPHS = [
  // PO
  [
    "000.000",
    "000.000",
    "111.111",
    "101.101",
    "111.101",
    "100.111",
  ],
  // ÚT
  [
    "010.000",
    "000.000",
    "101.111",
    "101.010",
    "101.010",
    "111.010",
  ],
  // ST
  [
    "000.000",
    "000.000",
    "111.111",
    "100.010",
    "001.010",
    "111.010",
  ],
  // ČT
  [
    "101.000",
    "010.000",
    "111.111",
    "100.010",
    "100.010",
    "111.010",
  ],
  // PÁ
  [
    "000.010",
    "000.000",
    "111.111",
    "101.101",
    "111.111",
    "100.101",
  ],
  // SO
  [
    "000.000",
    "000.000",
    "111.111",
    "100.101",
    "001.101",
    "111.111",
  ],
  // NE
  [
    "000.000",
    "000.000",
    "101.111",
    "111.110",
    "111.100",
    "101.111",
  ],
];

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function insideRoundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x;
  const cy = y < y0 + r ? y0 + r : y > y1 - r ? y1 - r : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r + 0.35;
}

function buildQuantizedPalette(samples, k = 38) {
  let seed = 20260131;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const centroids = [samples[Math.floor(nextRand() * samples.length)].slice()];
  const dists = new Float64Array(samples.length);

  while (centroids.length < k) {
    let total = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      let best = Infinity;
      for (const c of centroids) {
        const dr = s[0] - c[0];
        const dg = s[1] - c[1];
        const db = s[2] - c[2];
        const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (d < best) best = d;
      }
      dists[i] = best;
      total += best;
    }
    let pick = nextRand() * total;
    let chosenIdx = 0;
    for (let i = 0; i < samples.length; i++) {
      pick -= dists[i];
      if (pick <= 0) {
        chosenIdx = i;
        break;
      }
    }
    centroids.push(samples[chosenIdx].slice());
  }

  for (let iter = 0; iter < 16; iter++) {
    const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
    for (const s of samples) {
      let bestIdx = 0;
      let bestD = Infinity;
      for (let cIdx = 0; cIdx < k; cIdx++) {
        const c = centroids[cIdx];
        const dr = s[0] - c[0];
        const dg = s[1] - c[1];
        const db = s[2] - c[2];
        const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (d < bestD) {
          bestD = d;
          bestIdx = cIdx;
        }
      }
      sums[bestIdx][0] += s[0];
      sums[bestIdx][1] += s[1];
      sums[bestIdx][2] += s[2];
      sums[bestIdx][3] += 1;
    }
    for (let cIdx = 0; cIdx < k; cIdx++) {
      if (sums[cIdx][3] > 0) {
        centroids[cIdx][0] = sums[cIdx][0] / sums[cIdx][3];
        centroids[cIdx][1] = sums[cIdx][1] / sums[cIdx][3];
        centroids[cIdx][2] = sums[cIdx][2] / sums[cIdx][3];
      }
    }
  }

  return centroids.map((c) => [clampByte(c[0]), clampByte(c[1]), clampByte(c[2])]);
}

function nearestPaletteColor(r, g, b, palette) {
  let best = palette[0];
  let bestD = Infinity;
  for (const c of palette) {
    const dr = r - c[0];
    const dg = g - c[1];
    const db = b - c[2];
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

async function main() {
  // Přesné cílové boxy Fotky 1 a překrývající Fotky 2 v mřížce 156×220
  const p1 = {
    x0: Math.round((81 / 1241) * PW),   // 10
    y0: Math.round((82 / 1755) * PH),   // 10
    x1: Math.round((737 / 1241) * PW),  // 93
    y1: Math.round((504 / 1755) * PH),  // 63
    r: 4,
  };
  const p2 = {
    x0: Math.round((483 / 1241) * PW),  // 61
    y0: Math.round((463 / 1755) * PH),  // 58
    x1: Math.round((1171 / 1241) * PW), // 147
    y1: Math.round((883 / 1755) * PH),  // 111
    r: 4,
  };

  const p1W = p1.x1 - p1.x0 + 1;
  const p1H = p1.y1 - p1.y0 + 1;
  const p2W = p2.x1 - p2.x0 + 1;
  const p2H = p2.y1 - p2.y0 + 1;

  // Vyřízneme každou fotku o 4 zdrojové pixely uvnitř jejího rámečku z 01.jpg,
  // takže se do okrajů nikdy nepřimíchá bílý fotopapír při downsamplingu!
  const p1Raw = await sharp(SRC_JPG)
    .extract({ left: 85, top: 86, width: 649, height: 415 })
    .modulate({ saturation: 1.16, brightness: 1.01 })
    .sharpen({ sigma: 1.1, m1: 1.15, m2: 1.4 })
    .resize(p1W, p1H, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .raw()
    .toBuffer();

  const p2Raw = await sharp(SRC_JPG)
    .extract({ left: 487, top: 467, width: 681, height: 413 })
    .modulate({ saturation: 1.16, brightness: 1.01 })
    .sharpen({ sigma: 1.1, m1: 1.15, m2: 1.4 })
    .resize(p2W, p2H, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .raw()
    .toBuffer();

  // Sestavíme společnou 38-barevnou retro paletu z obou fotek
  const samples = [];
  for (let i = 0; i < p1Raw.length; i += 3) {
    samples.push([p1Raw[i], p1Raw[i + 1], p1Raw[i + 2]]);
  }
  for (let i = 0; i < p2Raw.length; i += 3) {
    samples.push([p2Raw[i], p2Raw[i + 1], p2Raw[i + 2]]);
  }
  const palette = buildQuantizedPalette(samples, 38);

  const out = Buffer.alloc(PW * PH * 4);
  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= PW || y < 0 || y >= PH) return;
    const i = (y * PW + x) * 4;
    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
    out[i + 3] = a;
  };

  // Čistý teplý fotopapír #fcfbf7
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      setPx(x, y, 0xfc, 0xfb, 0xf7, 255);
    }
  }

  const ditherStrength = 7.0;
  const paintPhoto = (box, buf, w) => {
    for (let ly = 0; ly <= box.y1 - box.y0; ly++) {
      for (let lx = 0; lx <= box.x1 - box.x0; lx++) {
        const gx = box.x0 + lx;
        const gy = box.y0 + ly;
        if (!insideRoundedRect(gx, gy, box.x0, box.y0, box.x1, box.y1, box.r)) {
          continue;
        }
        const idx = (ly * w + lx) * 3;
        const bayer = BAYER_2X2[gy & 1][gx & 1] * ditherStrength;
        const boost = (v) => clampByte((v - 128) * 1.09 + 128 + bayer);
        const [qr, qg, qb] = nearestPaletteColor(
          boost(buf[idx]),
          boost(buf[idx + 1]),
          boost(buf[idx + 2]),
          palette
        );
        setPx(gx, gy, qr, qg, qb);
      }
    }
  };

  // 1. Vykreslíme Fotku 1 (ulice + sgrafitová fasáda se svítícím oknem + my dva)
  paintPhoto(p1, p1Raw, p1W);

  // Jemný 1px stín pod překryvem Fotky 2 na Fotce 1, aby vrstvení obou fotek krásně vyniklo
  for (let x = p2.x0 - 1; x <= p1.x1; x++) {
    const y = p2.y0 - 1;
    if (insideRoundedRect(x, y, p1.x0, p1.y0, p1.x1, p1.y1, p1.r)) {
      const i = (y * PW + x) * 4;
      out[i] = Math.round(out[i] * 0.68);
      out[i + 1] = Math.round(out[i + 1] * 0.68);
      out[i + 2] = Math.round(out[i + 2] * 0.68);
    }
  }
  for (let y = p2.y0; y <= p1.y1; y++) {
    const x = p2.x0 - 1;
    if (insideRoundedRect(x, y, p1.x0, p1.y0, p1.x1, p1.y1, p1.r)) {
      const i = (y * PW + x) * 4;
      out[i] = Math.round(out[i] * 0.68);
      out[i + 1] = Math.round(out[i + 1] * 0.68);
      out[i + 2] = Math.round(out[i + 2] * 0.68);
    }
  }

  // 2. Vykreslíme překrývající Fotku 2 (cihlová zeď + nápis FONTÁNA + prosklený vchod + spojené ruce)
  paintPhoto(p2, p2Raw, p2W);

  // 3. Ostrá 1px pixel-art typografie "Leden", "01" a kalendářní tabulka 31 dní
  const drawBitmap = (rows, ox, oy, rgb) => {
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      let rxOut = 0;
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === ".") {
          rxOut += 1;
          continue;
        }
        if (ch === "1") setPx(ox + rxOut, oy + ry, rgb[0], rgb[1], rgb[2]);
        rxOut += 1;
      }
    }
  };

  const drawNumber = (num, centerX, topY, rgb) => {
    const str = String(num);
    const totalW = str.length * 3 + (str.length - 1);
    let curX = Math.round(centerX - totalW / 2);
    for (const ch of str) {
      const glyph = DIGITS_3X5[ch];
      if (glyph) drawBitmap(glyph, curX, topY, rgb);
      curX += 4;
    }
  };

  const tableLeft = 15;
  const tableRight = 141; // šířka 126 px = 7 sloupců po 18 px!
  const headerRuleY = 126;

  // Nápis "Leden" vlevo a cihlově hnědé "01" vpravo
  drawBitmap(LEDEN_SERIF, tableLeft, headerRuleY - 11, [0x22, 0x1d, 0x1a]);
  drawBitmap(DIGITS_3X5["0"], tableRight - 8, headerRuleY - 8, [0x8c, 0x5c, 0x42]);
  drawBitmap(DIGITS_3X5["1"], tableRight - 3, headerRuleY - 8, [0x8c, 0x5c, 0x42]);

  // Tmavá vodorovná linka pod názvem měsíce
  for (let x = tableLeft; x <= tableRight; x++) {
    setPx(x, headerRuleY, 0x3b, 0x31, 0x2b);
  }

  // 7 sloupců po 18 px: 15, 33, 51, 69, 87, 105, 123, 141
  const colEdges = [15, 33, 51, 69, 87, 105, 123, 141];

  // Záhlaví dnů PO ÚT ST ČT PÁ SO NE
  for (let c = 0; c < 7; c++) {
    const cx = Math.round((colEdges[c] + colEdges[c + 1]) / 2);
    const glyph = DOW_GLYPHS[c];
    const gw = glyph[0].length;
    const col = c >= 5 ? [0x9e, 0x5a, 0x3f] : [0x6e, 0x65, 0x5f];
    drawBitmap(glyph, Math.round(cx - gw / 2), headerRuleY + 2, col);
  }

  // Mřížka 5 týdnů (řádky po 11 px: y = 135..190)
  const rowEdges = [135, 146, 157, 168, 179, 190];
  for (const ry of rowEdges) {
    for (let x = tableLeft; x <= tableRight; x++) {
      setPx(x, ry, 0xe8, 0xe1, 0xd6);
    }
  }
  for (let c = 1; c < 7; c++) {
    const vx = colEdges[c];
    for (let y = rowEdges[0]; y <= rowEdges[5]; y++) {
      setPx(vx, y, 0xea, 0xe3, 0xd8);
    }
  }

  // Čísla dnů 1..31 (1. leden = pátek, sloupec 4)
  let day = 1;
  for (let r = 0; r < 5; r++) {
    const topY = rowEdges[r] + 3;
    for (let c = 0; c < 7; c++) {
      if (r === 0 && c < 4) continue;
      if (day > 31) break;
      const cx = Math.round((colEdges[c] + colEdges[c + 1]) / 2);
      const col = c >= 5 ? [0xa3, 0x5d, 0x41] : [0x2c, 0x26, 0x22];
      drawNumber(day, cx, topY, col);
      day++;
    }
  }

  await sharp(out, { raw: { width: PW, height: PH, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(OUT_PNG);

  console.log(`Generated ${OUT_PNG} (${PW}x${PH})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
