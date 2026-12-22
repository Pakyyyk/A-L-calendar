// Generátor pixel-art ikon kalendáře pro PWA, favicon i nativní Android aplikaci.
// Hlavní grafika kalendáře drží přísnou 62% safe-zónu (řádky/sloupce 8..31 ve 40×40 mřížce),
// takže Android adaptive icon (kruh/squircle) nikdy neořízne rohy ani kroužky kalendáře.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// 40×40 mřížka: celý kalendář je v x=8..31, y=8..31 (24/40 = 60 % šířky i výšky, rohy zaoblené -> <62 % kruh!)
const SAFE_GRID = [
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbb..kkk......kkk..bbbbbbbbbbbb",
  "bbbbbbbbbbbb..ksk......ksk..bbbbbbbbbbbb",
  "bbbbbbbbbb.kkkkkkkkkkkkkkkkkk.bbbbbbbbbb",
  "bbbbbbbbbbkRRRRRRRRRRRRRRRRRRkbbbbbbbbbb",
  "bbbbbbbbbbkRhhhhhhhhhhhhhhhhRkbbbbbbbbbb",
  "bbbbbbbbbbkRRRRRkkRRRRkkRRRRRkbbbbbbbbbb",
  "bbbbbbbbbbkddddddddddddddddddkbbbbbbbbbb",
  "bbbbbbbbbbkkkkkkkkkkkkkkkkkkkkbbbbbbbbbb",
  "bbbbbbbbbbkwwwwwwwwwwwwwwwwwwkbbbbbbbbbb",
  "bbbbbbbbbbkwppppppppppppppppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppggppggppggpppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppggppggppggpppwkbbbbbbbbbb",
  "bbbbbbbbbbkwppppppppppppppppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppggppprrprrpppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppggpprrrrrrrppwkbbbbbbbbbb",
  "bbbbbbbbbbkwppppppprrrrrrrppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppggppprrrrrpppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppggpppprrrppppwkbbbbbbbbbb",
  "bbbbbbbbbbkwpppppppppprpppppwkbbbbbbbbbb",
  "bbbbbbbbbbkwppppppppppppppppwkbbbbbbbbbb",
  "bbbbbbbbbbkeeeeeeeeeeeeeeeeeekbbbbbbbbbb",
  "bbbbbbbbbbbkkkkkkooooookkkkkkbbbbbbbbbbb",
  "bbbbbbbbbbbb....kooooook....bbbbbbbbbbbb",
  "bbbbbbbbbbbb.....kkkkkk.....bbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
];

// Kompaktní výřez (28×28 ze středu) pro malý 32×32 favicon v záložce prohlížeče
const FAVICON_GRID = SAFE_GRID.slice(6, 34).map((row) => row.slice(6, 34));

const PAL = {
  b: [0x26, 0x18, 0x10, 255], // teplé tmavě dřevěné pozadí (#261810)
  ".": [0x26, 0x18, 0x10, 255],
  k: [0x18, 0x0c, 0x06, 255], // ostrý tmavý pixel obrys
  s: [0xe6, 0xdf, 0xd3, 255], // kovové kroužky vazby kalendáře
  R: [0xc9, 0x44, 0x44, 255], // červené záhlaví kalendáře
  h: [0xe8, 0x74, 0x6b, 255], // odlesk na červeném záhlaví
  d: [0x96, 0x2c, 0x2c, 255], // stín záhlaví kalendáře
  w: [0xff, 0xfb, 0xf2, 255], // světlý okraj listu kalendáře
  p: [0xf7, 0xed, 0xd8, 255], // krémový papír kalendáře
  e: [0xdf, 0xca, 0xa4, 255], // spodní hrana štosu listů
  g: [0x7c, 0x60, 0x46, 255], // políčka dnů v mřížce kalendáře
  r: [0xd6, 0x3e, 0x4e, 255], // zvýrazněné červené srdíčko data
  o: [0x96, 0x61, 0x3a, 255], // malý dubový stojánek pod kalendářem
};

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function makePngFromGrid(grid, size, { round = false, transparentBg = false } = {}) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const gw = grid[0].length;
  const gh = grid.length;
  const cx = (size - 1) / 2;
  const rMax = size / 2;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (1 + size * 4);
    raw[rowOff] = 0;
    const gy = Math.min(gh - 1, Math.floor((y / size) * gh));
    for (let x = 0; x < size; x++) {
      const gx = Math.min(gw - 1, Math.floor((x / size) * gw));
      const cell = grid[gy][gx];
      let rgba = PAL[cell] || PAL.b;
      if (transparentBg && (cell === "b" || cell === ".")) {
        rgba = [0, 0, 0, 0];
      }
      if (round) {
        const dist = Math.hypot(x - cx, y - cx);
        if (dist > rMax) rgba = [0, 0, 0, 0];
      }
      const p = rowOff + 1 + x * 4;
      raw[p] = rgba[0];
      raw[p + 1] = rgba[1];
      raw[p + 2] = rgba[2];
      raw[p + 3] = rgba[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeIcoFromPng(pngBuf, size = 32) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(1, 4); // 1 image

  const dir = Buffer.alloc(16);
  dir[0] = size === 256 ? 0 : size;
  dir[1] = size === 256 ? 0 : size;
  dir[2] = 0;
  dir[3] = 0;
  dir.writeUInt16LE(1, 4); // planes
  dir.writeUInt16LE(32, 6); // 32 bpp
  dir.writeUInt32LE(pngBuf.length, 8);
  dir.writeUInt32LE(6 + 16, 12); // offset

  return Buffer.concat([header, dir, pngBuf]);
}

const root = process.cwd();
const pubIcons = path.join(root, "public", "icons");
fs.mkdirSync(pubIcons, { recursive: true });
fs.writeFileSync(path.join(pubIcons, "icon-192.png"), makePngFromGrid(SAFE_GRID, 192));
fs.writeFileSync(path.join(pubIcons, "icon-512.png"), makePngFromGrid(SAFE_GRID, 512));

// Favicon v src/app/favicon.ico
const appFavicon = path.join(root, "src", "app", "favicon.ico");
if (fs.existsSync(path.dirname(appFavicon))) {
  const favPng = makePngFromGrid(FAVICON_GRID, 32, { round: false });
  fs.writeFileSync(appFavicon, makeIcoFromPng(favPng, 32));
}

// Android launcher + adaptive foreground ikony (62% safe zóna proti ořezu na mobilu)
const androidRes = path.join(root, "android", "app", "src", "main", "res");
if (fs.existsSync(androidRes)) {
  const mipmaps = [
    ["mipmap-mdpi", 48, 108],
    ["mipmap-hdpi", 72, 162],
    ["mipmap-xhdpi", 96, 216],
    ["mipmap-xxhdpi", 144, 324],
    ["mipmap-xxxhdpi", 192, 432],
  ];
  for (const [folder, launcherSz, fgSz] of mipmaps) {
    const dir = path.join(androidRes, folder);
    if (!fs.existsSync(dir)) continue;
    fs.writeFileSync(path.join(dir, "ic_launcher.png"), makePngFromGrid(SAFE_GRID, launcherSz));
    fs.writeFileSync(
      path.join(dir, "ic_launcher_round.png"),
      makePngFromGrid(SAFE_GRID, launcherSz, { round: true })
    );
    fs.writeFileSync(
      path.join(dir, "ic_launcher_foreground.png"),
      makePngFromGrid(SAFE_GRID, fgSz, { transparentBg: true })
    );
  }
}

console.log("Nové pixel-art ikony kalendáře (62% safe-zone) vygenerovány.");
