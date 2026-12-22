"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { MonthData } from "@/data/months";
import {
  unlockAchievement,
  useUnlockedAchievements,
} from "@/lib/achievements";
import { useDevUnlocked } from "@/lib/devMode";
import {
  DevSkipButton,
  GameDifficultyBadge,
  saveEndlessBestScore,
  useEndlessBestScore,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   LEDEN – Naše bruslení (pixel art)
   Držíme se za ruce na ledě (oba v černé bundě a džínách, hnědé vlasy bez
   čepic, ona hnědé oči, on modré). Když před námi někdo jede, zvedneme
   ruce do brány. Malé dítě pod rukama → +1 srdíčko. Náraz nebo rozpojení
   rukou → konec hry ("Bez tebe nejedu!").
   31 srdíček → večerní scéna mimo led u autobusové zastávky s pusou a
   otázkou "Nechceme to spolu zkusit?".
   ===================================================================== */

const W = 144;
const GOAL = 31;
const GAP = 16;
const MIN_X = 7;
const MAX_X = W - 7;
const TILE_H = 320;
const KISS_START = 2.0;

type Phase = "intro" | "playing" | "gameover" | "cutscene" | "done";
type Palette = Record<string, string>;

/* ---------- Sprity (každý znak = 1 pixel, "." = průhledné) ---------- */

const GIRL_BACK = [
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
  ".kBBkkBBk.",
  "..ll..ll..",
];

const BOY_BACK = [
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
  "kJJJJJJJJk",
  ".kjjjjjjk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kBBkkBBk.",
  "..ll..ll..",
];

const GIRL_FRONT = [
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
  ".kBBkkBBk.",
  "..ll..ll..",
];

const BOY_FRONT = [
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
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kBBkkBBk.",
  "..ll..ll..",
];

const ADULT_FRONT = [
  "....ww....",
  "...kTTk...",
  "..kTTTTk..",
  ".kTTTTTTk.",
  ".kttttttk.",
  ".kAssssAk.",
  ".kskssksk.",
  ".kssmmssk.",
  "..kssssk..",
  "kJJrrrrJJk",
  "kJJJJrJJJk",
  "kJjJJrJJjk",
  "kJjJJJJJjk",
  "kJjJJJJJjk",
  "ksjjjjjjsk",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kLLkkLLk.",
  ".kBBkkBBk.",
  ".kBBkkBBk.",
  "..ll..ll..",
];

const KID_FRONT = [
  "...ww...",
  "..kTTk..",
  ".kTTTTk.",
  "kTTTTTTk",
  "kttttttk",
  "kskssksk",
  "kssmmssk",
  ".kJrrJk.",
  "kJJJJJJk",
  "sJJJJJJs",
  ".kjjjjk.",
  ".kLkkLk.",
  ".kBkkBk.",
  "..l..l..",
];

// Profil mimo led (u autobusové zastávky – v normálních botách bez nožů bruslí)
const GIRL_SIDE_BUS = [
  "..........",
  ".kkkkkk...",
  "kaAAAAak..",
  "kAAAAAAAk.",
  "kAAAAsssk.",
  "kAAAssssk.",
  "kAAsssesk.",
  "kAAssssssk",
  "kAAsssmsk.",
  "kAAAAsssk.",
  "kAAAkJJk..",
  "kAAkJJJJJk",
  ".kkJJJJJsk",
  ".kJJJJJJk.",
  ".kjjjjjjk.",
  "..kLLLk...",
  "..kLLLk...",
  "..kLLLk...",
  "..kBBBBk..",
  "..kkkkkk..",
];

const BOY_SIDE_BUS = [
  "..........",
  ".kkkkkk...",
  "kaAAAAak..",
  "kaAAAAAAk.",
  "kAAAAsssk.",
  "kAAAssssk.",
  "kAAsssesk.",
  "kAAssssssk",
  ".kAsssmsk.",
  "..kssssk..",
  "..kssssk..",
  ".kJrrrrJk.",
  "kJJJJrJJJk",
  "kJJJJrJJsk",
  "kJJJJJJJk.",
  ".kjjjjjjk.",
  "..kLLLk...",
  "..kLLLk...",
  "..kLLLk...",
  "..kLLLk...",
  "..kBBBBk..",
  "..dddddd..",
];

const HEART = [
  ".kk.kk.",
  "kwRkRRk",
  "kRRRRRk",
  ".kRRRk.",
  "..kRk..",
  "...k...",
];

const BROKEN_HEART = [
  ".kk.kk.",
  "kRRkRRk",
  "kRkRRRk",
  ".kRkRk.",
  "..kRk..",
  "...k...",
];

/* ---------- Palety ---------- */

const BASE_PAL: Palette = {
  k: "#0f0c16",
  s: "#f6cfae",
  m: "#c2546e",
  l: "#b9cfe0",
};

// Holka: dlouhé hnědé vlasy, hnědé oči, černá bunda, modré džíny
const GIRL_PAL: Palette = {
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

// Kluk: krátké hnědé vlasy, modré oči, černá bunda, modré džíny
const BOY_PAL: Palette = {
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

const HEART_PAL: Palette = { k: "#5a1030", R: "#ff4d7d", w: "#ffd1dc" };
const BROKEN_PAL: Palette = { k: "#2b2b3a", R: "#8d8da0", w: "#c8c8d6" };

const HATS = ["#e84a5f", "#ffb347", "#5ec8a0", "#7a6cf0", "#f4f4f4", "#3cb4e6", "#ff7eb6", "#f2d544"];
const JACKETS: [string, string][] = [
  ["#e84a5f", "#b8344a"],
  ["#ffb347", "#d98a2b"],
  ["#5ec8a0", "#3f9c79"],
  ["#7a6cf0", "#5747c8"],
  ["#3cb4e6", "#2a8bb8"],
  ["#f2d544", "#c9ad2c"],
  ["#9b5de5", "#7440b8"],
];
const HAIRS = ["#3a2516", "#8a5230", "#e2c16b", "#1b1b24", "#b5502b"];
const PANTS = ["#2a2a3a", "#3a3358", "#4b5563", "#1e3a5f"];
const BOOTS = ["#1b1b24", "#ffffff"];
const AD_COLORS = ["#ff6b6b", "#4d96ff", "#ffd93d", "#6bcb77", "#c77dff"];

/* ---------- Pomocné funkce ---------- */

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const randInt = (n: number) => Math.floor(Math.random() * n);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);

function darken(hex: string, f = 0.78) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

const spriteCache = new Map<string, HTMLCanvasElement>();

function getSprite(key: string, rows: string[], pal: Palette): HTMLCanvasElement {
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext("2d")!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  spriteCache.set(key, c);
  return c;
}

function pxLine(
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

function pxDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

/* ---------- Kluziště ---------- */

function buildIceTile(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = TILE_H;
  const g = c.getContext("2d")!;

  g.fillStyle = "#e6f5fc";
  g.fillRect(0, 0, W, TILE_H);

  g.fillStyle = "#f4fbff";
  for (let i = 0; i < 16; i++) {
    g.fillRect(
      Math.round(rand(MIN_X, MAX_X - 16)),
      Math.round(rand(2, TILE_H - 2)),
      Math.round(rand(6, 16)),
      1
    );
  }

  g.fillStyle = "#a9c6f2";
  g.fillRect(MIN_X, 60, MAX_X - MIN_X, 2);
  g.fillRect(MIN_X, 260, MAX_X - MIN_X, 2);
  g.fillStyle = "#f5aaaa";
  g.fillRect(MIN_X, 160, MAX_X - MIN_X, 2);

  g.fillStyle = "#a9c6f2";
  for (let a = 0; a < Math.PI * 2; a += 0.04) {
    g.fillRect(Math.round(W / 2 + Math.cos(a) * 16), Math.round(161 + Math.sin(a) * 16), 1, 1);
  }

  g.fillStyle = "#f08a8a";
  [
    [34, 108],
    [W - 37, 108],
    [34, 212],
    [W - 37, 212],
  ].forEach(([x, y]) => g.fillRect(x, y, 3, 3));

  g.fillStyle = "#cde5f2";
  for (let i = 0; i < 70; i++) {
    const x = rand(MIN_X + 2, MAX_X - 14);
    const y = rand(6, TILE_H - 10);
    const len = Math.round(rand(4, 12));
    const slope = rand(-0.5, 0.5);
    for (let j = 0; j < len; j++) g.fillRect(Math.round(x + j), Math.round(y + j * slope), 1, 1);
  }

  g.fillStyle = "#f8fbff";
  g.fillRect(0, 0, 6, TILE_H);
  g.fillRect(W - 6, 0, 6, TILE_H);
  for (let i = 0; i < TILE_H / 32; i++) {
    g.fillStyle = AD_COLORS[i % AD_COLORS.length];
    g.fillRect(1, i * 32 + 4, 4, 24);
    g.fillStyle = AD_COLORS[(i + 2) % AD_COLORS.length];
    g.fillRect(W - 5, i * 32 + 4, 4, 24);
  }
  g.fillStyle = "#7f9bb3";
  g.fillRect(6, 0, 1, TILE_H);
  g.fillRect(W - 7, 0, 1, TILE_H);

  return c;
}

/* ---------- Herní stav ---------- */

interface Npc {
  kind: "kid" | "adult";
  baseX: number;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  vx: number;
  sprite: HTMLCanvasElement;
  checked: boolean;
}

interface Particle {
  kind: "heart" | "broken" | "snow";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  scale: number;
}

interface Game {
  H: number;
  PY: number;
  t: number;
  scroll: number;
  speed: number;
  cx: number;
  targetCx: number;
  npcs: Npc[];
  particles: Particle[];
  spawnT: number;
  armT: number;
  breakT: number;
  hearts: number;
  endless: boolean;
  elapsed: number;
  phase: Phase;
  cutT: number;
  burstT: number;
  kissed: boolean;
  stars: { x: number; y: number; p: number }[];
  keys: { left: boolean; right: boolean };
}

const CX_MIN = MIN_X + 1 + 10 + GAP / 2;
const CX_MAX = MAX_X - 1 - 10 - GAP / 2;

function createGame(): Game {
  return {
    H: 300,
    PY: 246,
    t: 0,
    scroll: 0,
    speed: 16,
    cx: W / 2,
    targetCx: W / 2,
    npcs: [],
    particles: [],
    spawnT: 0.6,
    armT: 0,
    breakT: 0,
    hearts: 0,
    endless: false,
    elapsed: 0,
    phase: "intro",
    cutT: 0,
    burstT: 0,
    kissed: false,
    stars: Array.from({ length: 42 }, () => ({
      x: randInt(W),
      y: randInt(135),
      p: rand(0, Math.PI * 2),
    })),
    keys: { left: false, right: false },
  };
}

function makeNpc(G: Game): Npc {
  const kind: Npc["kind"] = Math.random() < 0.55 ? "kid" : "adult";
  const rows = kind === "kid" ? KID_FRONT : ADULT_FRONT;
  const hi = randInt(HATS.length);
  const ji = randInt(JACKETS.length);
  const ai = randInt(HAIRS.length);
  const pi = randInt(PANTS.length);
  const bi = randInt(BOOTS.length);
  const wi = Math.random() < 0.6 ? -1 : randInt(HATS.length);
  const key = `${kind}-${hi}-${ji}-${ai}-${pi}-${bi}-${wi}`;
  const pal: Palette = {
    ...BASE_PAL,
    T: HATS[hi],
    t: darken(HATS[hi]),
    w: wi < 0 ? "#ffffff" : HATS[wi],
    r: HATS[(hi + 3) % HATS.length],
    A: HAIRS[ai],
    J: JACKETS[ji][0],
    j: JACKETS[ji][1],
    L: PANTS[pi],
    B: BOOTS[bi],
  };
  const sprite = getSprite(key, rows, pal);
  const w = sprite.width;
  const h = sprite.height;
  const swayAmp = kind === "kid" ? rand(0, 3) : rand(0, 5);

  let baseX = rand(MIN_X + 1 + swayAmp, MAX_X - 1 - w - swayAmp);
  for (let tries = 0; tries < 6; tries++) {
    const clash = G.npcs.some((n) => n.y < 40 && Math.abs(n.baseX - baseX) < 14);
    if (!clash) break;
    baseX = rand(MIN_X + 1 + swayAmp, MAX_X - 1 - w - swayAmp);
  }

  return {
    kind,
    baseX,
    x: baseX,
    y: -2,
    w,
    h,
    speed: kind === "kid" ? rand(4, 14) : rand(10, 26),
    swayAmp,
    swayFreq: rand(0.8, 1.6),
    phase: rand(0, Math.PI * 2),
    vx: 0,
    sprite,
    checked: false,
  };
}

/* ===================================================================== */

export default function SkatingGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const dragRef = useRef<{ id: number; startX: number; startCx: number } | null>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [hearts, setHearts] = useState(0);
  const [isEndless, setIsEndless] = useState(false);

  const endlessBest = useEndlessBestScore(month.slug);
  const unlocked = useUnlockedAchievements();
  const devUnlocked = useDevUnlocked();
  const canPlayEndless = unlocked.includes(month.slug) || devUnlocked;

  // Pixel-art portrét nás dvou zepředu na úvodní kartičce (černé bundy, džíny, hnědé/modré oči)
  useEffect(() => {
    const c = badgeRef.current;
    if (!c || phase !== "intro") return;
    c.width = 28;
    c.height = 24;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    const gf = getSprite("girl-front-v3", GIRL_FRONT, GIRL_PAL);
    const bf = getSprite("boy-front-v3", BOY_FRONT, BOY_PAL);
    const ht = getSprite("heart", HEART, HEART_PAL);
    g.drawImage(gf, 1, 3);
    g.drawImage(bf, 17, 1);
    pxLine(g, 10, 13, 14, 15, GIRL_PAL.J);
    pxLine(g, 17, 12, 14, 15, BOY_PAL.J);
    g.fillStyle = BASE_PAL.s;
    g.fillRect(13, 15, 2, 2);
    g.drawImage(ht, 11, 0);
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const G = createGame();
    gameRef.current = G;
    const iceTile = buildIceTile();
    const girlBack = getSprite("girl-back-v3", GIRL_BACK, GIRL_PAL);
    const boyBack = getSprite("boy-back-v3", BOY_BACK, BOY_PAL);
    const girlSideBus = getSprite("girl-side-bus-v3", GIRL_SIDE_BUS, GIRL_PAL);
    const boySideBus = getSprite("boy-side-bus-v3", BOY_SIDE_BUS, BOY_PAL);
    const heart = getSprite("heart", HEART, HEART_PAL);
    const brokenHeart = getSprite("heart-broken", BROKEN_HEART, BROKEN_PAL);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width === 0) return;
      const H = Math.max(220, Math.min(420, Math.round((W * rect.height) / rect.width)));
      canvas.width = W;
      canvas.height = H;
      G.H = H;
      G.PY = Math.round(H * 0.8);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onKey = (e: KeyboardEvent) => {
      const down = e.type === "keydown";
      if (e.key === "ArrowLeft" || e.key === "a") G.keys.left = down;
      if (e.key === "ArrowRight" || e.key === "d") G.keys.right = down;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);

    const vibrate = (ms: number) => {
      try {
        if ("vibrate" in navigator) navigator.vibrate(ms);
      } catch {
        // Ignorovat blokované vibrace
      }
    };

    const spawnHeart = (x: number, y: number, kind: "heart" | "broken" = "heart", scale = 1) => {
      G.particles.push({
        kind,
        x,
        y,
        vx: rand(-6, 6),
        vy: rand(-28, -18),
        life: 1,
        max: 1,
        scale,
      });
    };

    const couplePos = () => {
      const girlX = Math.round(G.cx - GAP / 2 - 10);
      const boyX = Math.round(G.cx + GAP / 2);
      return { girlX, boyX };
    };

    const resolveCrossing = (n: Npc) => {
      if (G.breakT > 0) return;
      const { girlX, boyX } = couplePos();
      const nl = n.x + 1;
      const nr = n.x + n.w - 1;
      const hitGirl = nr > girlX + 1 && nl < girlX + 9;
      const hitBoy = nr > boyX + 1 && nl < boyX + 9;
      const inGap = nl >= girlX + 9 && nr <= boyX + 1;

      if (hitGirl || hitBoy || (inGap && n.kind === "adult")) {
        G.breakT = 1;
        G.phase = "gameover";
        dragRef.current = null;
        n.vx = n.x + n.w / 2 < G.cx ? -30 : 30;
        spawnHeart(G.cx - 3, G.PY - 30, "broken");
        vibrate(80);
        if (G.endless) {
          saveEndlessBestScore(month.slug, G.hearts);
        }
        setPhase("gameover");
        return;
      }

      if (inGap && n.kind === "kid") {
        G.hearts += 1;
        setHearts(G.hearts);
        spawnHeart(G.cx - 3, G.PY - 30);
        vibrate(15);
        if (G.endless) {
          saveEndlessBestScore(month.slug, G.hearts);
        } else if (G.hearts >= GOAL) {
          G.phase = "cutscene";
          G.cutT = 0;
          setPhase("cutscene");
          unlockAchievement(month.slug);
        }
      }
    };

    /* ----- UPDATE ----- */
    const update = (dt: number) => {
      G.t += dt;

      if (G.phase === "playing") {
        const dir = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
        if (dir) G.targetCx = Math.max(CX_MIN, Math.min(CX_MAX, G.targetCx + dir * 100 * dt));
      }
      G.cx += (G.targetCx - G.cx) * Math.min(1, dt * 18);

      if (G.phase === "intro") {
        G.scroll += 16 * dt;
        G.armT += (0 - G.armT) * Math.min(1, dt * 10);
      }

      if (G.phase === "playing") {
        G.elapsed += dt;
        if (G.endless) {
          G.speed = 40 + G.elapsed * 1.15 + G.hearts * 0.85;
        } else {
          G.speed = 38 + G.hearts * 0.9;
        }
        G.scroll += G.speed * dt;

        G.spawnT -= dt;
        if (G.spawnT <= 0) {
          const npc = makeNpc(G);
          if (G.endless) {
            npc.speed *= 1 + Math.min(1.3, G.elapsed * 0.008);
          }
          G.npcs.push(npc);
          if (G.endless) {
            const ramp = Math.min(0.72, G.elapsed * 0.0075 + G.hearts * 0.008);
            G.spawnT = rand(0.76, 1.24) * (1 - ramp);
          } else {
            G.spawnT = rand(0.8, 1.3) * (1 - (G.hearts / GOAL) * 0.35);
          }
        }
        G.breakT = Math.max(0, G.breakT - dt);
      }

      if (G.phase === "gameover") {
        G.speed = Math.max(0, G.speed - 75 * dt);
        G.scroll += G.speed * dt;
        G.armT += (0 - G.armT) * Math.min(1, dt * 12);
        for (const n of G.npcs) {
          n.y += (G.speed + n.speed * 0.4) * dt;
          n.baseX += n.vx * dt;
          n.baseX = Math.max(MIN_X + 1, Math.min(MAX_X - 1 - n.w, n.baseX));
          n.x = Math.round(n.baseX + Math.sin(G.t * n.swayFreq + n.phase) * n.swayAmp);
        }
        G.npcs = G.npcs.filter((n) => n.y - n.h < G.H + 10);
      }

      if (G.phase === "playing" || ((G.phase === "cutscene" || G.phase === "done") && G.cutT < KISS_START)) {
        const { girlX, boyX } = couplePos();
        let anyAhead = false;
        for (const n of G.npcs) {
          n.y += (G.speed + n.speed) * dt;
          n.baseX += n.vx * dt;
          n.baseX = Math.max(MIN_X + 1, Math.min(MAX_X - 1 - n.w, n.baseX));
          n.x = Math.round(n.baseX + Math.sin(G.t * n.swayFreq + n.phase) * n.swayAmp);

          if (G.phase === "playing" && !n.checked && n.y >= G.PY) {
            n.checked = true;
            resolveCrossing(n);
          }

          if (n.y > G.PY - 50 && n.y <= G.PY + 1 && n.x + n.w > girlX && n.x < boyX + 10) {
            anyAhead = true;
          }
        }
        G.npcs = G.npcs.filter((n) => n.y - n.h < G.H + 10);

        let armTarget = anyAhead && G.breakT <= 0 ? 1 : 0;
        if (G.phase !== "playing") armTarget = 1;
        G.armT += (armTarget - G.armT) * Math.min(1, dt * 12);
      }

      // Závěrečná cutscéna (z ledu přesun k večerní autobusové zastávce)
      if (G.phase === "cutscene" || G.phase === "done") {
        const prevT = G.cutT;
        G.cutT += dt;

        if (G.cutT < KISS_START) {
          G.speed = Math.max(0, G.speed - 30 * dt);
          G.scroll += G.speed * dt;
          G.targetCx = W / 2;
          G.burstT -= dt;
          if (G.burstT <= 0) {
            G.burstT = 0.15;
            spawnHeart(G.cx + rand(-14, 8), G.PY - rand(18, 30));
          }
        } else {
          if (prevT < KISS_START) {
            G.particles = [];
            G.npcs = [];
          }
          const k = G.cutT - KISS_START;

          // Lehké sněžení u zastávky
          if (Math.random() < dt * 26) {
            G.particles.push({
              kind: "snow",
              x: rand(0, W),
              y: -2,
              vx: rand(-4, 4),
              vy: rand(10, 19),
              life: 99,
              max: 99,
              scale: Math.random() < 0.25 ? 2 : 1,
            });
          }

          if (k >= 2.3 && !G.kissed) {
            G.kissed = true;
            vibrate(40);
            const mouthY = Math.round(G.H * 0.65) - 14 * 3;
            for (let i = 0; i < 16; i++) {
              G.particles.push({
                kind: "heart",
                x: W / 2 - 3,
                y: mouthY,
                vx: rand(-40, 40),
                vy: rand(-55, -15),
                life: rand(1.4, 2.4),
                max: 2.4,
                scale: Math.random() < 0.3 ? 2 : 1,
              });
            }
          }

          if (G.kissed) {
            G.burstT -= dt;
            if (G.burstT <= 0) {
              G.burstT = 0.35;
              G.particles.push({
                kind: "heart",
                x: W / 2 + rand(-30, 26),
                y: Math.round(G.H * 0.65) - rand(10, 60),
                vx: rand(-5, 5),
                vy: rand(-20, -10),
                life: 2.2,
                max: 2.2,
                scale: 1,
              });
            }
          }

          if (k >= 2.9 && G.phase === "cutscene") {
            G.phase = "done";
            setPhase("done");
          }
        }
      }

      for (const p of G.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.kind === "snow") p.vx = Math.sin(G.t * 1.5 + p.y * 0.05) * 6;
        else p.vx *= 0.98;
      }
      G.particles = G.particles.filter((p) => p.life > 0 && p.y < G.H + 4);
    };

    /* ----- KRESLENÍ ----- */
    const drawParticles = () => {
      for (const p of G.particles) {
        if (p.kind === "snow") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.scale, p.scale);
          continue;
        }
        ctx.globalAlpha = clamp01((p.life / p.max) * 1.6);
        const img = p.kind === "broken" ? brokenHeart : heart;
        ctx.drawImage(img, Math.round(p.x), Math.round(p.y), img.width * p.scale, img.height * p.scale);
        ctx.globalAlpha = 1;
      }
    };

    const drawShadow = (x: number, y: number, w: number) => {
      ctx.fillStyle = "rgba(80,130,170,0.25)";
      ctx.fillRect(x + 1, y, w - 2, 2);
    };

    const drawCouple = () => {
      const PY = G.PY;
      const sep = G.breakT > 0 ? Math.round(3 * Math.min(1, G.breakT * 3)) : 0;
      const { girlX: gx0, boyX: bx0 } = couplePos();
      const girlX = Math.max(MIN_X, gx0 - sep);
      const boyX = Math.min(MAX_X - 10, bx0 + sep);
      const stride = G.phase === "gameover" && G.speed < 2 ? 0 : Math.floor(G.t * 3) % 2;
      const gTop = PY - girlBack.height + 1 - stride;
      const bTop = PY - boyBack.height + 1 - (1 - stride);

      drawShadow(girlX, PY, 10);
      drawShadow(boyX, PY, 10);

      ctx.drawImage(girlBack, girlX, gTop);
      ctx.drawImage(boyBack, boyX, bTop);

      if (G.breakT <= 0) {
        const gsx = girlX + 9;
        const gsy = gTop + 9;
        const bsx = boyX;
        const bsy = bTop + 9;
        const mx = (gsx + bsx) / 2;
        const lowY = PY - 6;
        const highY = PY - boyBack.height - 3;
        const hy = Math.round(lowY + (highY - lowY) * G.armT);
        pxLine(ctx, gsx, gsy, mx, hy, "#0f0c16");
        pxLine(ctx, gsx, gsy + 1, mx, hy + 1, GIRL_PAL.J);
        pxLine(ctx, bsx, bsy, mx, hy, "#0f0c16");
        pxLine(ctx, bsx, bsy + 1, mx, hy + 1, BOY_PAL.J);
        ctx.fillStyle = BASE_PAL.s;
        ctx.fillRect(Math.round(mx) - 1, hy - 1, 3, 3);
      }
    };

    const drawRinkScene = () => {
      const H = G.H;
      const off = G.scroll % TILE_H;
      for (let y = off - TILE_H; y < H; y += TILE_H) ctx.drawImage(iceTile, 0, Math.round(y));

      const items: { y: number; draw: () => void }[] = G.npcs.map((n) => ({
        y: n.y,
        draw: () => {
          const top = Math.round(n.y) - n.h + 1;
          drawShadow(n.x, Math.round(n.y), n.w);
          ctx.drawImage(n.sprite, n.x, top);
        },
      }));
      items.push({ y: G.PY + 0.5, draw: drawCouple });
      items.sort((a, b) => a.y - b.y);
      items.forEach((it) => it.draw());

      drawParticles();
    };

    /* ----- ZÁVĚREČNÁ SCÉNA MIMO LED: VEČERNÍ AUTOBUSOVÁ ZASTÁVKA ----- */
    const drawBusStopScene = () => {
      const H = G.H;
      const S = 3;
      const k = G.cutT - KISS_START;
      const FY = Math.round(H * 0.65); // chodník, po kterém jdeme k sobě
      const sidewalkTop = FY - 18;
      const curbY = FY + 8;

      /* 1. Noční obloha + hvězdy + měsíc */
      const bands = ["#0e0d22", "#151332", "#1e1b42", "#272352"];
      const bh = Math.ceil(sidewalkTop / bands.length);
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * bh, W, bh + 1);
      });
      for (const s of G.stars) {
        if (s.y < 26 || s.y > sidewalkTop - 28) continue;
        ctx.fillStyle = Math.sin(G.t * 2 + s.p) > 0.2 ? "#ffffff" : "#7d7db8";
        ctx.fillRect(s.x, s.y, 1, 1);
      }
      pxDisc(ctx, W - 24, 48, 7, "#fff4d0");
      ctx.fillStyle = "#eadfb8";
      ctx.fillRect(W - 27, 46, 2, 2);
      ctx.fillRect(W - 22, 51, 2, 1);

      /* Siluety vzdálených domů a stromů za ulicí */
      ctx.fillStyle = "#14122b";
      ctx.fillRect(0, sidewalkTop - 22, 26, 22);
      ctx.fillRect(24, sidewalkTop - 15, 18, 15);
      ctx.fillRect(108, sidewalkTop - 19, 20, 19);
      ctx.fillRect(126, sidewalkTop - 26, 18, 26);
      // Svítící okénka v dálce
      ctx.fillStyle = "#ffd384";
      ctx.fillRect(5, sidewalkTop - 17, 2, 3);
      ctx.fillRect(11, sidewalkTop - 12, 2, 3);
      ctx.fillRect(132, sidewalkTop - 20, 2, 3);
      ctx.fillRect(138, sidewalkTop - 14, 2, 3);

      /* 2. Chodník a silnice (mimo led!) */
      // Zadní obrubník se sněhem
      ctx.fillStyle = "#dfe9f5";
      ctx.fillRect(0, sidewalkTop - 1, W, 2);

      // Dlažba chodníku
      ctx.fillStyle = "#484a5e";
      ctx.fillRect(0, sidewalkTop + 1, W, curbY - sidewalkTop);
      ctx.fillStyle = "#3c3e50";
      for (let py = sidewalkTop + 5; py < curbY; py += 5) {
        ctx.fillRect(0, py, W, 1);
        const shift = ((py - sidewalkTop) / 5) % 2 === 0 ? 0 : 6;
        for (let px = shift; px < W; px += 12) {
          ctx.fillRect(px, py - 4, 1, 4);
        }
      }

      // Obrubník chodníku + trocha sněhu u kraje
      ctx.fillStyle = "#7c8097";
      ctx.fillRect(0, curbY, W, 2);
      ctx.fillStyle = "#56596c";
      ctx.fillRect(0, curbY + 2, W, 2);
      ctx.fillStyle = "#e6effa";
      ctx.fillRect(4, curbY, 18, 1);
      ctx.fillRect(112, curbY, 24, 1);

      // Tmavá asfaltová silnice s přerušovanou čárou
      ctx.fillStyle = "#1f202a";
      ctx.fillRect(0, curbY + 4, W, H - (curbY + 4));
      ctx.fillStyle = "#292b38";
      ctx.fillRect(0, curbY + 4, W, 2);
      ctx.fillStyle = "#9297ad";
      for (let lx = 8; lx < W; lx += 28) {
        ctx.fillRect(lx, curbY + 22, 14, 2);
      }

      /* 3. Přístřešek autobusové zastávky */
      const shX = 33;
      const shW = 74;
      const shBot = sidewalkTop + 4;
      const shH = 58;
      const roofY = shBot - shH;

      // Teplé světlo uvnitř zastávky
      ctx.fillStyle = "rgba(255, 220, 152, 0.11)";
      ctx.fillRect(shX + 2, roofY + 4, shW - 4, shH - 4);

      // Skleněné výplně přístřešku
      ctx.fillStyle = "rgba(155, 200, 238, 0.17)";
      ctx.fillRect(shX + 3, roofY + 4, shW - 6, shH - 7);
      // Šikmé odlesky na skle
      ctx.fillStyle = "rgba(230, 245, 255, 0.22)";
      pxLine(ctx, shX + 9, roofY + 18, shX + 19, roofY + 8, "rgba(230,245,255,0.22)");
      pxLine(ctx, shX + 34, roofY + 24, shX + 47, roofY + 11, "rgba(230,245,255,0.22)");

      // Dřevěná lavička uvnitř zastávky
      const benchX = shX + 7;
      const benchW = 40;
      const benchY = shBot - 15;
      ctx.fillStyle = "#20222e";
      ctx.fillRect(benchX + 3, benchY + 6, 2, 9);
      ctx.fillRect(benchX + benchW - 5, benchY + 6, 2, 9);
      // Opěradlo a sedák z teplého dřeva
      ctx.fillStyle = "#7c4c29";
      ctx.fillRect(benchX, benchY, benchW, 3);
      ctx.fillStyle = "#996036";
      ctx.fillRect(benchX, benchY + 5, benchW, 3);
      ctx.fillStyle = "#5c361c";
      ctx.fillRect(benchX, benchY + 7, benchW, 1);

      // Jízdní řád v pravém poli zastávky
      const ttX = shX + 53;
      const ttY = roofY + 13;
      ctx.fillStyle = "#222533";
      ctx.fillRect(ttX - 1, ttY - 1, 14, 19);
      ctx.fillStyle = "#f5f1e6";
      ctx.fillRect(ttX, ttY, 12, 17);
      ctx.fillStyle = "#eab338";
      ctx.fillRect(ttX, ttY, 12, 3);
      ctx.fillStyle = "#6c7187";
      for (let r = 0; r < 4; r++) {
        ctx.fillRect(ttX + 2, ttY + 5 + r * 3, 8, 1);
      }

      // Kovová konstrukce a sloupky zastávky
      ctx.fillStyle = "#242736";
      ctx.fillRect(shX, roofY + 2, 3, shH);
      ctx.fillRect(shX + 25, roofY + 3, 2, shH - 2);
      ctx.fillRect(shX + 49, roofY + 3, 2, shH - 2);
      ctx.fillRect(shX + shW - 3, roofY + 2, 3, shH);
      ctx.fillRect(shX, roofY + 3, shW, 2);

      // Zářivka pod střechou zastávky
      ctx.fillStyle = "#fff1be";
      ctx.fillRect(shX + 14, roofY + 5, shW - 28, 2);

      // Střecha přístřešku s čepicí sněhu
      ctx.fillStyle = "#1c1e2b";
      ctx.fillRect(shX - 4, roofY, shW + 8, 4);
      ctx.fillStyle = "#363a4f";
      ctx.fillRect(shX - 3, roofY + 1, shW + 6, 2);
      ctx.fillStyle = "#eef5fc";
      ctx.fillRect(shX - 3, roofY - 2, shW + 6, 2);
      ctx.fillStyle = "#fffafa";
      ctx.fillRect(shX, roofY - 3, shW - 6, 1);

      /* 4. Český modrý označník autobusové zastávky vpravo */
      const postX = 123;
      const postBot = sidewalkTop + 6;
      const signY = postBot - 68;
      // Sloupek + malý odpadkový koš
      ctx.fillStyle = "#6e738a";
      ctx.fillRect(postX, signY + 15, 2, postBot - (signY + 15));
      ctx.fillStyle = "#343748";
      ctx.fillRect(postX - 4, postBot - 18, 5, 10);
      ctx.fillStyle = "#4d5168";
      ctx.fillRect(postX - 4, postBot - 19, 5, 2);

      // Modrá cedule se symbolem autobusu
      const sx = postX - 7;
      ctx.fillStyle = "#161824";
      ctx.fillRect(sx - 1, signY - 1, 17, 17);
      ctx.fillStyle = "#f5f8fc";
      ctx.fillRect(sx, signY, 15, 15);
      ctx.fillStyle = "#1f6feb";
      ctx.fillRect(sx + 1, signY + 1, 13, 13);
      // Malý bílý pixel autobus na ceduli
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx + 3, signY + 4, 9, 6);
      ctx.fillStyle = "#1f6feb";
      ctx.fillRect(sx + 4, signY + 5, 3, 2);
      ctx.fillRect(sx + 8, signY + 5, 3, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx + 4, signY + 10, 2, 1);
      ctx.fillRect(sx + 9, signY + 10, 2, 1);

      /* 5. Pouliční lampa vlevo s teplým kuželem světla */
      const lampX = 14;
      const lampBot = sidewalkTop + 6;
      const lampTop = lampBot - 78;
      ctx.fillStyle = "#232534";
      ctx.fillRect(lampX, lampTop, 2, lampBot - lampTop);
      ctx.fillRect(lampX - 1, lampBot - 4, 4, 4);
      ctx.fillRect(lampX, lampTop, 11, 2);
      // Svítící lucerna
      ctx.fillStyle = "#ffb94d";
      ctx.fillRect(lampX + 8, lampTop + 2, 6, 3);
      ctx.fillStyle = "#fff6cc";
      ctx.fillRect(lampX + 9, lampTop + 3, 4, 2);

      // Teplý kužel světla z lampy na chodník
      for (let ly = lampTop + 5; ly < FY + 4; ly += 2) {
        const p = (ly - (lampTop + 5)) / (FY + 4 - (lampTop + 5));
        const half = Math.round(3 + p * 26);
        ctx.fillStyle = "rgba(255, 214, 132, 0.085)";
        ctx.fillRect(lampX + 11 - half, ly, half * 2, 2);
      }

      // Teplý odlesk světla na chodníku pod námi
      ctx.fillStyle = "rgba(255, 216, 140, 0.10)";
      ctx.fillRect(26, FY - 4, 92, 8);

      /* 6. My dva u zastávky – dojdeme k sobě, stoupnu si na špičky a dám mu pusu */
      const walkProgress = clamp01(k / 1.8);
      const offset = Math.round((1 - easeOut(walkProgress)) * 26);
      const stepBob = walkProgress < 1 ? (Math.floor(G.t * 7) % 2) * 2 : 0;
      const lift = Math.round(clamp01((k - 1.9) / 0.35) * 2) * S;
      const girlX = Math.round(W / 2 - 9.5 * S) - offset;
      const boyX = girlX + offset + 9 * S + offset;
      const girlTop = FY - girlSideBus.height * S - lift - stepBob;
      const boyTop = FY - boySideBus.height * S - (walkProgress < 1 ? 2 - stepBob : 0);

      // Stíny na chodníku
      ctx.fillStyle = "rgba(12, 12, 20, 0.42)";
      ctx.fillRect(girlX + 4, FY - 1, 8 * S - 4, 3);
      ctx.fillRect(boyX + 4, FY - 1, 8 * S - 4, 3);

      ctx.drawImage(girlSideBus, girlX, girlTop, girlSideBus.width * S, girlSideBus.height * S);
      ctx.save();
      ctx.translate(boyX + boySideBus.width * S, boyTop);
      ctx.scale(-1, 1);
      ctx.drawImage(boySideBus, 0, 0, boySideBus.width * S, boySideBus.height * S);
      ctx.restore();

      if (G.kissed) {
        const bob = Math.round(Math.sin(G.t * 3) * 2);
        ctx.drawImage(heart, Math.round(W / 2 - 10), boyTop - 24 + bob, heart.width * 3, heart.height * 3);
      }

      drawParticles();
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      const H = G.H;
      const inBusScene =
        (G.phase === "cutscene" || G.phase === "done") && G.cutT >= KISS_START;

      if (inBusScene) drawBusStopScene();
      else drawRinkScene();

      let white = 0;
      if (G.phase === "cutscene" || G.phase === "done") {
        white = inBusScene
          ? 1 - clamp01((G.cutT - KISS_START) / 0.6)
          : clamp01((G.cutT - 1.2) / 0.8);
      }
      if (white > 0) {
        ctx.fillStyle = `rgba(255, 246, 228, ${white})`;
        ctx.fillRect(0, 0, W, H);
      }
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      render();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [month.slug]);

  /* ----- Ovládání prstem ----- */
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const G = gameRef.current;
    if (!G || G.phase !== "playing") return;
    if ((e.target as HTMLElement).closest("a,button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: e.pointerId, startX: e.clientX, startCx: G.targetCx };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const G = gameRef.current;
    const d = dragRef.current;
    const canvas = canvasRef.current;
    if (!G || !d || !canvas || d.id !== e.pointerId || G.phase !== "playing") return;
    const scale = W / canvas.getBoundingClientRect().width;
    let next = d.startCx + (e.clientX - d.startX) * scale * 1.15;
    if (next < CX_MIN || next > CX_MAX) {
      next = Math.max(CX_MIN, Math.min(CX_MAX, next));
      d.startX = e.clientX;
      d.startCx = next;
    }
    G.targetCx = next;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id === e.pointerId) dragRef.current = null;
  };

  const startGame = (endlessMode = false) => {
    const G = gameRef.current;
    if (!G) return;
    dragRef.current = null;
    G.keys.left = false;
    G.keys.right = false;
    G.npcs = [];
    G.particles = [];
    G.hearts = 0;
    G.endless = endlessMode;
    G.elapsed = 0;
    G.breakT = 0;
    G.armT = 0;
    G.cutT = 0;
    G.burstT = 0;
    G.kissed = false;
    G.spawnT = 0.8;
    G.speed = endlessMode ? 40 : 38;
    G.cx = W / 2;
    G.targetCx = W / 2;
    G.phase = "playing";
    setIsEndless(endlessMode);
    setHearts(0);
    setPhase("playing");
  };

  const handleDevSkip = () => {
    const G = gameRef.current;
    if (!G) return;
    if (G.phase === "intro" || G.phase === "gameover") {
      startGame(false);
      return;
    }
    if (G.phase === "playing") {
      dragRef.current = null;
      G.endless = false;
      setIsEndless(false);
      G.hearts = GOAL;
      G.cutT = 0;
      G.phase = "cutscene";
      setHearts(GOAL);
      setPhase("cutscene");
      unlockAchievement(month.slug);
      return;
    }
    if (G.phase === "cutscene") {
      if (G.cutT < KISS_START) {
        G.cutT = KISS_START + 0.05;
        G.particles = [];
        G.npcs = [];
      } else {
        G.kissed = true;
        G.cutT = KISS_START + 3.0;
        G.phase = "done";
        setPhase("done");
        unlockAchievement(month.slug);
      }
    }
  };

  const progress = Math.min(1, hearts / GOAL);

  return (
    <main className="wood-desk-bg fixed inset-0 flex justify-center overflow-hidden select-none">
      <div
        ref={wrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative h-full w-full max-w-[480px]"
        style={{ touchAction: "none" }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: "pixelated", objectFit: "contain" }}
        />

        {/* Sjednocená pixel-art horní lišta */}
        <div className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(0.55rem,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/${month.slug}/`}
              aria-label="Zpět ke kalendáři"
              className="pixel-btn-minimal font-pixel-title pointer-events-auto inline-flex h-8 w-9 items-center justify-center text-sm"
            >
              ←
            </Link>
            <span className="font-pixel-title border-2 border-[#211109] bg-[#5e3b24]/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#fff4d9] shadow-[2px_2px_0_#140a05]">
              {month.name} ⛸️
            </span>
            <span className="font-pixel-title min-w-[4.7rem] border-2 border-[#211109] bg-[#f7edd8] px-2 py-1 text-center text-[11px] font-bold tabular-nums text-[#2b190e] shadow-[2px_2px_0_#140a05]">
              {isEndless ? `♥ ${hearts}` : `♥ ${hearts}/${GOAL}`}
            </span>
          </div>

          {!isEndless && (
            <div className="mt-2 h-2.5 w-full border-2 border-[#211109] bg-[#362116] p-[1px] shadow-[2px_2px_0_#140a05]">
              <div
                className="h-full bg-[#d45555] transition-[width] duration-200"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          )}
        </div>

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "done"} />

        {/* Úvod – v ich-formě a pixel-art stylu kartičky */}
        {phase === "intro" && (
          <div className="absolute inset-0 flex items-end justify-center bg-[#140a05]/45 p-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))]">
            <div className="animate-sheet-up pixel-paper w-full p-4">
              <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#d6bf98] pb-2.5">
                <div>
                  <p className="font-pixel-title text-[10px] uppercase tracking-widest text-[#8e3333]">
                    Leden • Naše hra
                  </p>
                  <h1 className="mt-0.5 text-xl font-bold text-[#2b190e]">
                    Lednové bruslení ⛸️
                  </h1>
                  <GameDifficultyBadge monthSlug={month.slug} />
                </div>
                <canvas
                  ref={badgeRef}
                  aria-hidden="true"
                  className="h-[54px] w-[63px] shrink-0"
                  style={{ imageRendering: "pixelated" }}
                />
              </div>

              <ul className="mt-3 space-y-1.5 text-sm leading-snug text-[#3d2516]">
                <li>👆 Prstem nás vedeš do stran.</li>
                <li>🙌 Před lidmi zvedneme ruce do brány</li>
                <li>
                  🧒 Nad děti zvedneme ruce a předjedeme je →{" "}
                  <b className="whitespace-nowrap text-[#b53838]">+1 ❤️</b>
                </li>
                <li>
                  🧍 Do dospělých nesmíme narazit.
                </li>
                <li>
                  💕 Musíme spolu nasbírat <b className="text-[#2b190e]">31 srdíček</b>.
                </li>
              </ul>

              {canPlayEndless ? (
                <div className="mt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => startGame(false)}
                      className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[48px] items-center justify-center px-2.5 text-xs font-bold uppercase tracking-wider"
                    >
                      Jedeme!
                    </button>
                    <button
                      type="button"
                      onClick={() => startGame(true)}
                      className="pixel-btn-paper font-pixel-title touch-manipulation flex min-h-[48px] items-center justify-center px-2.5 text-xs font-bold uppercase tracking-wider text-[#2b190e]"
                    >
                      Nekonečná hra
                    </button>
                  </div>
                  <p className="font-pixel-title mt-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#8e3333]">
                    Rekord: {endlessBest}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startGame(false)}
                  className="pixel-btn-play font-pixel-title mt-4 flex w-full min-h-[48px] items-center justify-center text-sm font-bold uppercase tracking-widest"
                >
                  Jedeme!
                </button>
              )}
            </div>
          </div>
        )}

        {/* Game Over – ich-forma ("Rozpojily se nám ruce") */}
        {phase === "gameover" && (
          <div className="animate-fade-in absolute inset-0 flex items-center justify-center bg-[#140a05]/55 p-4">
            <div className="animate-sheet-up pixel-paper w-full p-5 text-center">
              {isEndless && (
                <span className="font-pixel-title mb-2.5 inline-block border-2 border-[#24130b] bg-[#efe0c0] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#8e3333]">
                  Skóre: ♥ {hearts} • Rekord: {endlessBest}
                </span>
              )}
              <p className="text-2xl font-bold text-[#2b190e]">
                Bez tebe nejedu! 💔
              </p>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => startGame(isEndless)}
                  className="pixel-btn-play font-pixel-title flex-1 whitespace-nowrap px-3 py-3 text-xs font-bold uppercase tracking-wider"
                >
                  Zkusíme znovu
                </button>
                <Link
                  href={`/${month.slug}/`}
                  className="pixel-btn-paper font-pixel-title flex flex-1 items-center justify-center whitespace-nowrap px-3 py-3 text-xs font-bold uppercase tracking-wider"
                >
                  Ke kalendáři
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Výhra u autobusové zastávky – ich-forma */}
        {phase === "done" && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center p-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))]">
            <div className="animate-sheet-up pixel-paper w-full p-4 text-center">
              <p className="text-xl font-bold leading-snug text-[#2b190e]">
                Nechceme to spolu zkusit? ❤️
              </p>
              <div className="mt-3.5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => startGame(false)}
                  className="pixel-btn-paper font-pixel-title flex-1 px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
                >
                  Znovu
                </button>
                <Link
                  href={`/${month.slug}/`}
                  className="pixel-btn-play font-pixel-title flex flex-1 items-center justify-center px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
                >
                  Ke kalendáři
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
