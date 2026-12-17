// Generátor pixel-art ikon (dřevěný kalendář se srdíčkem) pro PWA i nativní Android aplikaci
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// 24×24 pixel-art ikona našeho kalendáře v dřevěném bločku
const GRID = [
  "bbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbb..kkkkkkkkkkkk..bbbb",
  "bbbb.kddddddddddddk.bbbb",
  "bbbb.keeeeeeeeeeeek.bbbb",
  "bbbbkppppppppppppppkbbbb",
  "bbbbkpwwwwwwwwwwwwpkbbbb",
  "bbbbkpwsssssssssswpkbbbb",
  "bbbbkpws..rr..rr.wpkbbbb",
  "bbbbkpws.rrrrrrrrwpkbbbb",
  "bbbbkpws.rrrrrrrrwpkbbbb",
  "bbbbkpws..rrrrrr.wpkbbbb",
  "bbbbkpws...rrrr..wpkbbbb",
  "bbbbkpws....rr...wpkbbbb",
  "bbbbkpwsssssssssswpkbbbb",
  "bbbbkpwwwwwwwwwwwwpkbbbb",
  "bbbkkppppppppppppppkkbbb",
  "bbkhhhhhhhhhhhhhhhhhhkbb",
  "bbkwwwwwwwwwwwwwwwwwwkbb",
  "bbkwooooooHRRoooooooWkbb",
  "bbkwooooooRRRRooooooWkbb",
  "bbkWWWWWWWWrrWWWWWWWWkbb",
  "bbbkkkkkkkkkkkkkkkkkkbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbb",
];

const PAL = {
  b: [0x26, 0x18, 0x10, 255], // teplé dřevěné pozadí
  ".": [0x26, 0x18, 0x10, 255],
  k: [0x1c, 0x0e, 0x07, 255], // tmavý obrys
  d: [0xcb, 0xb5, 0x92, 255], // zadní kartičky
  e: [0xe3, 0xd0, 0xad, 255], // prostřední kartičky
  p: [0xfb, 0xf2, 0xdf, 255], // přední krémová kartička
  w: [0xff, 0xfa, 0xf0, 255], // světlá hrana / odlesk
  s: [0xf2, 0xe2, 0xc4, 255], // vnitřek kartičky
  r: [0xc9, 0x4e, 0x4e, 255], // červené srdíčko
  R: [0xe0, 0x6f, 0x61, 255], // srdíčko na dřevě
  H: [0xf2, 0x9b, 0x8e, 255],
  h: [0xc8, 0x8d, 0x55, 255], // horní hrana dřevěného bločku
  o: [0x8f, 0x5b, 0x34, 255], // dubové dřevo
  W: [0x6e, 0x44, 0x26, 255], // stín dřeva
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

function makePng(size, round = false) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const gw = GRID[0].length;
  const gh = GRID.length;
  const cx = (size - 1) / 2;
  const rMax = size / 2;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (1 + size * 4);
    raw[rowOff] = 0;
    const gy = Math.min(gh - 1, Math.floor((y / size) * gh));
    for (let x = 0; x < size; x++) {
      const gx = Math.min(gw - 1, Math.floor((x / size) * gw));
      let rgba = PAL[GRID[gy][gx]] || PAL.b;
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

const root = process.cwd();
const pubIcons = path.join(root, "public", "icons");
fs.mkdirSync(pubIcons, { recursive: true });
fs.writeFileSync(path.join(pubIcons, "icon-192.png"), makePng(192));
fs.writeFileSync(path.join(pubIcons, "icon-512.png"), makePng(512));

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
    fs.writeFileSync(path.join(dir, "ic_launcher.png"), makePng(launcherSz));
    fs.writeFileSync(path.join(dir, "ic_launcher_round.png"), makePng(launcherSz, true));
    fs.writeFileSync(path.join(dir, "ic_launcher_foreground.png"), makePng(fgSz));
  }
}

console.log("Pixel-art ikony vygenerovány.");
