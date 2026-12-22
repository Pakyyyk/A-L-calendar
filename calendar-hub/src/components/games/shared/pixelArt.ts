/* =====================================================================
   SDÍLENÉ PIXEL-ART SPRITY A POMOCNÉ FUNKCE PRO MINIHRY (BŘEZEN–PROSINEC)
   Zachovává 100% jednotný vzhled našich dvou postaviček z ledna a února.
   ===================================================================== */

export type Palette = Record<string, string>;

export const BASE_PAL: Palette = {
  k: "#0f0c16",
  s: "#f6cfae",
  m: "#c2546e",
  l: "#b9cfe0",
  w: "#ffffff",
};

// Holka (Adélka): dlouhé hnědé vlasy, hnědé oči, černá bunda, modré džíny
export const GIRL_PAL: Palette = {
  ...BASE_PAL,
  A: "#6e3f24",
  a: "#8f5636",
  h: "#4d2a16",
  e: "#85461a",
  J: "#2c2d38",
  j: "#1d1e26",
  r: "#464859",
  L: "#3d74b0",
  B: "#f5f5fa",
};

// Kluk (Luky): krátké hnědé vlasy, modré oči / brýle, černá bunda, modré džíny
export const BOY_PAL: Palette = {
  ...BASE_PAL,
  A: "#5c341d",
  a: "#7d492b",
  h: "#3f2212",
  e: "#2278e8",
  J: "#292a35",
  j: "#1b1c24",
  r: "#464859",
  L: "#35669e",
  B: "#20212b",
  d: "#56586b",
};

export const HEART_PAL: Palette = {
  k: "#5a1030",
  R: "#ff4d7d",
  w: "#ffd1dc",
};

export const GIRL_FRONT = [
  "..........",
  "..kkkkkk..",
  ".kaAAAAak.",
  ".kAAAAAAk.",
  ".kAAssAAk.",
  ".kAssssAk.",
  ".ksessesk.",
  ".kssmmssk.",
  ".kAAssAAk.",
  "kJAAJJAAJk",
  "kJAAJJAAJk",
  "kJJJrJJJJk",
  "ksJJrJJJJk",
  ".kjjjjjjk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kkkkkkkk.",
];

export const BOY_FRONT = [
  "..........",
  "..kkkkkk..",
  ".kaAAAAak.",
  ".kaAAAAak.",
  ".kAssssAk.",
  ".kssssssk.",
  ".ksessesk.",
  ".kssmmssk.",
  "..kssssk..",
  "kJJrrrrJJk",
  "kJJJJrJJJk",
  "kJjJJrJJjk",
  "kJjJJrJJjk",
  "kJjJJJJJjk",
  "kjjjjjjjsk",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kkkkkkkk.",
];

export const GIRL_BACK = [
  "..........",
  "..kkkkkk..",
  ".kAAhhAAk.",
  ".kaAAAAak.",
  ".kaAAAAak.",
  ".kAAAAAAk.",
  ".kAAAAAAk.",
  ".kAAAAAAk.",
  "kJAAAAAAJk",
  "kJJAhhAJJk",
  "kJJAAAAJJk",
  "kJJJAAJJJk",
  "kJJJJJJJJk",
  ".kjjjjjjk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kkkkkkkk.",
];

export const BOY_BACK = [
  "..........",
  "..kkkkkk..",
  ".kaAAAAak.",
  ".kaAAAAak.",
  ".kAAAAAAk.",
  ".ksAAAAsk.",
  "..kshhsk..",
  "..kssssk..",
  "kJJjjjjJJk",
  "kJJJJJJJJk",
  "kJJJJJJJJk",
  "kJJJJJJJJk",
  "kJJJJJJJJk",
  ".kjjjjjjk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kkkkkkkk.",
];

export const HEART_SPRITE = [
  ".kk.kk.",
  "kwRkRRk",
  "kRRRRRk",
  ".kRRRk.",
  "..kRk..",
  "...k...",
];

const sharedSpriteCache = new Map<string, HTMLCanvasElement>();

export function getSprite(
  key: string,
  rows: string[],
  pal: Palette
): HTMLCanvasElement {
  const cached = sharedSpriteCache.get(key);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  sharedSpriteCache.set(key, c);
  return c;
}

export const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
export const clamp01 = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randInt = (n: number) => Math.floor(Math.random() * n);

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pxLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string
) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = color;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

export function pxDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.round(r);
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

/**
 * Přepočítá clientX/clientY události na logické souřadnice canvasu,
 * i když má canvas `object-fit: contain`.
 */
export function clientToCanvas(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const cw = canvas.width || 160;
  const ch = canvas.height || 280;
  if (!rect.width || !rect.height) return { x: cw / 2, y: ch / 2 };

  const canvasRatio = cw / ch;
  const rectRatio = rect.width / rect.height;

  let renderW = rect.width;
  let renderH = rect.height;
  let offsetX = 0;
  let offsetY = 0;

  if (rectRatio > canvasRatio) {
    renderW = rect.height * canvasRatio;
    offsetX = (rect.width - renderW) / 2;
  } else {
    renderH = rect.width / canvasRatio;
    offsetY = (rect.height - renderH) / 2;
  }

  const x = ((clientX - rect.left - offsetX) / renderW) * cw;
  const y = ((clientY - rect.top - offsetY) / renderH) * ch;
  return { x, y };
}
