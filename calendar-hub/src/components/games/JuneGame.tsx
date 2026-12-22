"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  BOY_BACK,
  BOY_FRONT,
  BOY_PAL,
  GIRL_FRONT,
  GIRL_PAL,
  HEART_PAL,
  HEART_SPRITE,
  clamp,
  getSprite,
  pxDisc,
  pxLine,
  rand,
} from "@/components/games/shared/pixelArt";
import {
  DevSkipButton,
  GameEndOverlay,
  GameIntroCard,
  GameTopBar,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   ČERVEN – Honba za signálem v německém kempu (pixel art)
   - Hraješ za Lukyho (klučičí sprite), jak v německém kempu pobíhá mezi
     karavany, stany a stromy a snaží se ulovit signál na společný hovor.
   - Virtuální joystick vlevo dole + PiP okénko videohovoru vpravo dole
     s oběma postavičkami a animovanými bublinami hovoru.
   - Místa se signálem se v kempu postupně přesouvají!
   - Výhra: Udržet / nasbírat 5:00 (300 s) aktivního spojení ->
            "udržela jsi naše spojení"
   - Prohra: Ztratit signál na víc než 30 s v kuse.
   ===================================================================== */

const W = 160;
const WORLD_W = 280;
const WORLD_H = 340;
const TARGET_CONNECTED_SEC = 150; // 2:30
const FINAL_MINUTE_SEC = 60; // posledních 1:00 -> striktně 1 aktivní zóna signálu
const MAX_LOST_SEC = 30;
const JOY_RADIUS = 34;

type Phase = "intro" | "playing" | "lost" | "won";

interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "caravan" | "tent" | "tree" | "table";
  color: string;
}

interface SignalZone {
  x: number;
  y: number;
  tx: number;
  ty: number;
  radius: number;
  shiftT: number;
  age: number;
  maxLife: number;
}

const CAMPSITE_OBSTACLES: ObstacleRect[] = [
  { x: 26, y: 42, w: 38, h: 20, kind: "caravan", color: "#e8e4d8" },
  { x: 112, y: 38, w: 40, h: 20, kind: "caravan", color: "#dce8ef" },
  { x: 204, y: 48, w: 42, h: 21, kind: "caravan", color: "#efe4d3" },
  { x: 34, y: 122, w: 24, h: 18, kind: "tent", color: "#e06d44" },
  { x: 196, y: 118, w: 26, h: 18, kind: "tent", color: "#4aa366" },
  { x: 82, y: 168, w: 24, h: 18, kind: "tent", color: "#4a89c7" },
  { x: 212, y: 204, w: 38, h: 20, kind: "caravan", color: "#e8e4d8" },
  { x: 32, y: 232, w: 40, h: 20, kind: "caravan", color: "#e2dfd5" },
  { x: 132, y: 264, w: 26, h: 18, kind: "tent", color: "#d49b35" },
  { x: 146, y: 132, w: 18, h: 12, kind: "table", color: "#8a5a36" },
  // Stromy po okrajích i v kempu
  { x: 14, y: 88, w: 14, h: 14, kind: "tree", color: "#2e6934" },
  { x: 88, y: 92, w: 14, h: 14, kind: "tree", color: "#36783c" },
  { x: 168, y: 78, w: 14, h: 14, kind: "tree", color: "#2e6934" },
  { x: 248, y: 142, w: 14, h: 14, kind: "tree", color: "#36783c" },
  { x: 64, y: 208, w: 14, h: 14, kind: "tree", color: "#2e6934" },
  { x: 174, y: 236, w: 14, h: 14, kind: "tree", color: "#36783c" },
  { x: 236, y: 286, w: 14, h: 14, kind: "tree", color: "#2e6934" },
  { x: 46, y: 294, w: 14, h: 14, kind: "tree", color: "#36783c" },
];

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

function isSpotBlocked(nx: number, ny: number): boolean {
  const pad = 8;
  for (const ob of CAMPSITE_OBSTACLES) {
    if (
      nx + pad > ob.x &&
      nx - pad < ob.x + ob.w &&
      ny + pad > ob.y &&
      ny - pad < ob.y + ob.h
    ) {
      return true;
    }
  }
  return false;
}

function pickValidSignalSpot(avoidX?: number, avoidY?: number): {
  x: number;
  y: number;
} {
  let best = { x: rand(36, WORLD_W - 36), y: rand(46, WORLD_H - 36) };
  for (let i = 0; i < 18; i++) {
    const cx = rand(34, WORLD_W - 34);
    const cy = rand(44, WORLD_H - 34);
    if (isSpotBlocked(cx, cy)) continue;
    best = { x: cx, y: cy };
    if (
      avoidX === undefined ||
      avoidY === undefined ||
      Math.hypot(cx - avoidX, cy - avoidY) >= 72
    ) {
      return best;
    }
  }
  return best;
}

function createRandomSignalZone(
  progress: number,
  avoidX?: number,
  avoidY?: number
): SignalZone {
  const start = pickValidSignalSpot(avoidX, avoidY);
  const target = pickValidSignalSpot(start.x, start.y);
  return {
    x: start.x,
    y: start.y,
    tx: target.x,
    ty: target.y,
    radius: Math.round(rand(50, 60) - progress * 5),
    shiftT: rand(4.5, 8.5),
    age: 0,
    maxLife: rand(12, 18) - progress * 3,
  };
}

interface JuneState {
  H: number;
  t: number;
  phase: Phase;
  px: number;
  py: number;
  facingBack: boolean;
  moving: boolean;
  joyX: number; // -1..1
  joyY: number; // -1..1
  keys: { up: boolean; down: boolean; left: boolean; right: boolean };
  zones: SignalZone[];
  secondZoneSpawnT: number;
  bars: number; // 0..4
  connectedSec: number;
  lostSec: number;
}

export default function JuneGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pipCanvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<JuneState | null>(null);
  const joyPointerRef = useRef<{
    id: number;
    cx: number;
    cy: number;
  } | null>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [barsUI, setBarsUI] = useState(3);
  const [connectedUI, setConnectedUI] = useState(0);
  const [lostUI, setLostUI] = useState(0);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S: JuneState = {
      H: 290,
      t: 0,
      phase: "intro",
      px: 140,
      py: 175,
      facingBack: false,
      moving: false,
      joyX: 0,
      joyY: 0,
      keys: { up: false, down: false, left: false, right: false },
      zones: [
        {
          x: 140,
          y: 175,
          tx: 210,
          ty: 95,
          radius: 58,
          shiftT: 6,
          age: 0,
          maxLife: 15,
        },
        {
          x: 75,
          y: 260,
          tx: 95,
          ty: 120,
          radius: 54,
          shiftT: 8,
          age: 4,
          maxLife: 18,
        },
      ],
      secondZoneSpawnT: 6,
      bars: 3,
      connectedSec: 0,
      lostSec: 0,
    };
    stateRef.current = S;

    const boyFront = getSprite("june-boy-front", BOY_FRONT, BOY_PAL);
    const boyBack = getSprite("june-boy-back", BOY_BACK, BOY_PAL);
    const girlFront = getSprite("june-girl-front", GIRL_FRONT, GIRL_PAL);
    const heart = getSprite("june-heart", HEART_SPRITE, HEART_PAL);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        245,
        Math.min(400, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      S.H = H;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onKey = (e: KeyboardEvent) => {
      const down = e.type === "keydown";
      if (e.key === "ArrowUp" || e.key === "w") S.keys.up = down;
      if (e.key === "ArrowDown" || e.key === "s") S.keys.down = down;
      if (e.key === "ArrowLeft" || e.key === "a") S.keys.left = down;
      if (e.key === "ArrowRight" || e.key === "d") S.keys.right = down;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);

    const collides = (nx: number, ny: number): boolean => {
      const r = 5;
      for (const ob of CAMPSITE_OBSTACLES) {
        if (
          nx + r > ob.x &&
          nx - r < ob.x + ob.w &&
          ny + 2 > ob.y + 4 &&
          ny - 6 < ob.y + ob.h
        ) {
          return true;
        }
      }
      return false;
    };

    let syncAcc = 0;
    let warnBeepAcc = 0;

    const update = (dt: number) => {
      S.t += dt;
      if (S.phase !== "playing") return;

      // Pohyb postavičky (joystick + klávesnice)
      let vx = S.joyX + (S.keys.right ? 1 : 0) - (S.keys.left ? 1 : 0);
      let vy = S.joyY + (S.keys.down ? 1 : 0) - (S.keys.up ? 1 : 0);
      const mag = Math.hypot(vx, vy);
      if (mag > 1) {
        vx /= mag;
        vy /= mag;
      }

      S.moving = mag > 0.08;
      if (vy < -0.25) S.facingBack = true;
      else if (vy > 0.2) S.facingBack = false;

      const speed = 54;
      const tryX = clamp(S.px + vx * speed * dt, 14, WORLD_W - 14);
      const tryY = clamp(S.py + vy * speed * dt, 22, WORLD_H - 14);
      if (!collides(tryX, S.py)) S.px = tryX;
      if (!collides(S.px, tryY)) S.py = tryY;

      // Dynamická obtížnost: zóny se postupně hýbou rychleji, periodicky slábnou/mizí a objevují se jinde
      const progress = clamp(S.connectedSec / TARGET_CONNECTED_SEC, 0, 1);
      const remainingSec = TARGET_CONNECTED_SEC - S.connectedSec;
      const inFinalMinute = remainingSec <= FINAL_MINUTE_SEC;
      const driftSpeed = 16 + progress * 22;

      // V poslední minutě (<= 1:00 do výhry) smí být aktivní STRIKTNĚ 1 zóna signálu
      if (inFinalMinute && S.zones.length > 1) {
        S.zones.sort(
          (a, b) =>
            Math.hypot(a.x - S.px, a.y - S.py) -
            Math.hypot(b.x - S.px, b.y - S.py)
        );
        S.zones = [S.zones[0]];
      }

      let lastExpiredSpot: { x: number; y: number } | null = null;
      const survivingZones: SignalZone[] = [];

      for (const z of S.zones) {
        z.age += dt;
        if (z.age >= z.maxLife) {
          lastExpiredSpot = { x: z.x, y: z.y };
          continue;
        }

        const dx = z.tx - z.x;
        const dy = z.ty - z.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          z.x = clamp(z.x + (dx / d) * driftSpeed * dt, 24, WORLD_W - 24);
          z.y = clamp(z.y + (dy / d) * driftSpeed * dt, 32, WORLD_H - 24);
        }
        z.shiftT -= dt;
        if (z.shiftT <= 0 || d <= 2.5) {
          const nextTarget = pickValidSignalSpot(z.x, z.y);
          z.tx = nextTarget.x;
          z.ty = nextTarget.y;
          z.shiftT = rand(4, 8.5) * (1 - progress * 0.3);
        }
        survivingZones.push(z);
      }

      S.zones = survivingZones;

      if (inFinalMinute) {
        // Striktně 1 aktivní zóna: jakmile zmizí, okamžitě se spawne 1 nová jinde na mapě
        if (S.zones.length === 0) {
          S.zones = [
            createRandomSignalZone(
              progress,
              lastExpiredSpot?.x ?? S.px,
              lastExpiredSpot?.y ?? S.py
            ),
          ];
        }
      } else {
        // Normální fáze (> 1:00 do konce): minimálně 1 a maximálně 2 aktivní zóny
        if (S.zones.length === 0) {
          S.zones.push(
            createRandomSignalZone(
              progress,
              lastExpiredSpot?.x ?? S.px,
              lastExpiredSpot?.y ?? S.py
            )
          );
          S.secondZoneSpawnT = rand(4.5, 8.5);
        } else if (S.zones.length === 1) {
          S.secondZoneSpawnT -= dt;
          if (S.secondZoneSpawnT <= 0) {
            S.zones.push(
              createRandomSignalZone(progress, S.zones[0].x, S.zones[0].y)
            );
            S.secondZoneSpawnT = rand(5, 9.5);
          }
        }
      }

      // Výpočet síly signálu (0..4 čárky) podle vzdálenosti k nejbližšímu hotspotu
      let bestRatio = 99;
      for (const z of S.zones) {
        const d = Math.hypot(S.px - z.x, S.py - z.y);
        bestRatio = Math.min(bestRatio, d / z.radius);
      }

      if (bestRatio <= 0.38) S.bars = 4;
      else if (bestRatio <= 0.68) S.bars = 3;
      else if (bestRatio <= 1.0) S.bars = 2;
      else if (bestRatio <= 1.28) S.bars = 1;
      else S.bars = 0;

      // Spojeno je při >= 2 čárkách signálu
      if (S.bars >= 2) {
        S.connectedSec += dt;
        S.lostSec = Math.max(0, S.lostSec - dt * 2.2);
        warnBeepAcc = 0;
        if (S.connectedSec >= TARGET_CONNECTED_SEC) {
          S.connectedSec = TARGET_CONNECTED_SEC;
          S.phase = "won";
          setConnectedUI(TARGET_CONNECTED_SEC);
          setPhase("won");
          return;
        }
      } else {
        S.lostSec += dt;
        warnBeepAcc += dt;
        if (warnBeepAcc > 2.4) {
          warnBeepAcc = 0;
          playSfx("tap");
          triggerHaptic(20);
        }
        if (S.lostSec >= MAX_LOST_SEC) {
          S.lostSec = MAX_LOST_SEC;
          S.phase = "lost";
          setLostUI(MAX_LOST_SEC);
          setPhase("lost");
          return;
        }
      }

      syncAcc += dt;
      if (syncAcc >= 0.12) {
        syncAcc = 0;
        setBarsUI(S.bars);
        setConnectedUI(S.connectedSec);
        setLostUI(S.lostSec);
      }
    };

    const drawCampsiteWorld = () => {
      const H = S.H;
      const camX = Math.round(clamp(S.px - W / 2, 0, WORLD_W - W));
      const camY = Math.round(clamp(S.py - H / 2, 0, WORLD_H - H));

      ctx.save();
      ctx.translate(-camX, -camY);

      // Tráva kempu
      ctx.fillStyle = "#487c42";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Jemné trsy trávy
      for (let ty = 12; ty < WORLD_H; ty += 24) {
        for (let tx = 10; tx < WORLD_W; tx += 26) {
          ctx.fillStyle = (tx + ty) % 4 === 0 ? "#599452" : "#3b6936";
          ctx.fillRect(tx, ty, 2, 2);
          ctx.fillRect(tx + 9, ty + 11, 1, 2);
        }
      }

      // Štěrkové cestičky v kempu
      ctx.fillStyle = "#b59f7e";
      ctx.fillRect(0, 88, WORLD_W, 18);
      ctx.fillRect(118, 0, 20, WORLD_H);
      ctx.fillRect(40, 198, WORLD_W - 60, 16);
      ctx.fillStyle = "#9c8767";
      for (let gx = 8; gx < WORLD_W; gx += 14) {
        ctx.fillRect(gx, 94, 2, 1);
        ctx.fillRect(126, (gx * 3) % WORLD_H, 2, 1);
      }

      // Dřevěný plůtek kolem kempu + cedulka DE (Německo)
      ctx.fillStyle = "#6b4428";
      ctx.fillRect(2, 2, WORLD_W - 4, 3);
      ctx.fillRect(2, WORLD_H - 5, WORLD_W - 4, 3);
      ctx.fillRect(2, 2, 3, WORLD_H - 4);
      ctx.fillRect(WORLD_W - 5, 2, 3, WORLD_H - 4);

      // Malá německá vlaječka u vjezdu na cestu
      ctx.fillStyle = "#181818";
      ctx.fillRect(144, 10, 9, 2);
      ctx.fillStyle = "#cf3030";
      ctx.fillRect(144, 12, 9, 2);
      ctx.fillStyle = "#f2c630";
      ctx.fillRect(144, 14, 9, 2);
      ctx.fillStyle = "#5c3a21";
      ctx.fillRect(143, 10, 1, 12);

      // Jemné vlnění signálu v místech hotspotů (slábne a bliká těsně před zmizením zóny!)
      for (const z of S.zones) {
        const remLife = Math.max(0, z.maxLife - z.age);
        const fade = remLife < 2.6 ? clamp(remLife / 2.6, 0.15, 1) : 1;
        const fadingWarn = remLife < 2.6;
        const pulseR = Math.round(10 + ((S.t * 20) % Math.max(18, z.radius - 12)));
        pxDisc(
          ctx,
          Math.round(z.x),
          Math.round(z.y),
          Math.round(z.radius * 0.55),
          fadingWarn
            ? `rgba(255, 214, 102, ${(0.12 * fade).toFixed(2)})`
            : `rgba(155, 242, 168, ${(0.09 * fade).toFixed(2)})`
        );
        ctx.fillStyle = fadingWarn
          ? `rgba(255, 230, 128, ${(0.38 * fade).toFixed(2)})`
          : `rgba(190, 255, 198, ${(0.28 * fade).toFixed(2)})`;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          ctx.fillRect(
            Math.round(z.x + Math.cos(ang) * pulseR),
            Math.round(z.y + Math.sin(ang) * pulseR),
            1,
            1
          );
        }
      }

      // Překážky: karavany, stany, stromy a lavička
      for (const ob of CAMPSITE_OBSTACLES) {
        ctx.fillStyle = "rgba(18, 12, 8, 0.3)";
        ctx.fillRect(ob.x + 2, ob.y + ob.h - 1, ob.w, 3);

        if (ob.kind === "caravan") {
          ctx.fillStyle = "#1c1410";
          ctx.fillRect(ob.x - 1, ob.y - 1, ob.w + 2, ob.h + 2);
          ctx.fillStyle = ob.color;
          ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
          ctx.fillStyle = "#4b7ba8";
          ctx.fillRect(ob.x + 6, ob.y + 5, 10, 6);
          ctx.fillRect(ob.x + 22, ob.y + 5, 10, 6);
          ctx.fillStyle = "#c95b4b";
          ctx.fillRect(ob.x, ob.y + 13, ob.w, 2);
        } else if (ob.kind === "tent") {
          ctx.fillStyle = "#1c1410";
          ctx.fillRect(ob.x - 1, ob.y + 3, ob.w + 2, ob.h - 2);
          ctx.fillStyle = ob.color;
          ctx.fillRect(ob.x, ob.y + 4, ob.w, ob.h - 4);
          ctx.fillStyle = "#ffffff";
          pxLine(ctx, ob.x, ob.y + 4, ob.x + ob.w / 2, ob.y, ob.color);
          ctx.fillStyle = "#261a14";
          ctx.fillRect(ob.x + Math.round(ob.w / 2) - 3, ob.y + 9, 6, ob.h - 9);
        } else if (ob.kind === "table") {
          ctx.fillStyle = "#5c3920";
          ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
          ctx.fillStyle = "#8a5a36";
          ctx.fillRect(ob.x + 1, ob.y + 3, ob.w - 2, 6);
        } else {
          // Strom
          ctx.fillStyle = "#5c3a21";
          ctx.fillRect(ob.x + 5, ob.y + 9, 4, 6);
          pxDisc(ctx, ob.x + 7, ob.y + 6, 7, "#1e4722");
          pxDisc(ctx, ob.x + 7, ob.y + 5, 6, ob.color);
          ctx.fillStyle = "#58a35d";
          ctx.fillRect(ob.x + 4, ob.y + 2, 4, 3);
        }
      }

      // Luky s mobilem v ruce hledající signál
      const bob = S.moving ? Math.floor(S.t * 9) % 2 : 0;
      const spr = S.facingBack ? boyBack : boyFront;
      const bx = Math.round(S.px - spr.width / 2);
      const by = Math.round(S.py - spr.height - bob);

      ctx.fillStyle = "rgba(12, 12, 16, 0.35)";
      ctx.fillRect(bx + 1, Math.round(S.py) - 1, spr.width - 2, 2);
      ctx.drawImage(spr, bx, by);

      // Zvednutý svítící telefon v ruce
      const phoneCol = S.bars >= 2 ? "#7df794" : "#ff6161";
      ctx.fillStyle = "#14151c";
      ctx.fillRect(bx + spr.width, by + 5, 3, 5);
      ctx.fillStyle = phoneCol;
      ctx.fillRect(bx + spr.width + 1, by + 6, 1, 3);

      // Šipka kompasu k nejbližšímu signálu, když signál vypadne!
      if (S.bars < 2 && S.zones.length > 0) {
        let nearest = S.zones[0];
        let bestD = 9999;
        for (const z of S.zones) {
          const d = Math.hypot(z.x - S.px, z.y - S.py);
          if (d < bestD) {
            bestD = d;
            nearest = z;
          }
        }
        const ang = Math.atan2(nearest.y - S.py, nearest.x - S.px);
        const ax = Math.round(S.px + Math.cos(ang) * 16);
        const ay = Math.round(S.py - 10 + Math.sin(ang) * 16);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(ax - 1, ay - 1, 3, 3);
      }

      ctx.restore();
    };

    /* ----- VYKRESLENÍ PiP OKÉNKA HOVORU VPRAVO DOLE ----- */
    const drawPipCall = () => {
      const pip = pipCanvasRef.current;
      if (!pip) return;
      if (pip.width !== 64) {
        pip.width = 64;
        pip.height = 76;
      }
      const g = pip.getContext("2d");
      if (!g) return;
      g.imageSmoothingEnabled = false;

      if (S.bars >= 2) {
        // Spojený videohovor: Adélka v hlavním okně + Luky v malém rohu + bubliny!
        g.fillStyle = "#3b271c";
        g.fillRect(0, 0, 64, 76);
        g.fillStyle = "#543828";
        g.fillRect(0, 0, 64, 46);

        const talkBob = Math.sin(S.t * 6) > 0.2 ? -1 : 0;
        g.drawImage(girlFront, 17, 18 + talkBob, 30, 57);

        // Malý náhled Lukyho v pravém horním rohu PiP hovoru
        g.fillStyle = "#181a22";
        g.fillRect(42, 3, 19, 22);
        g.fillStyle = "#487c42";
        g.fillRect(43, 4, 17, 20);
        g.drawImage(boyFront, 0, 0, 10, 12, 44, 5, 15, 18);

        // Animovaná pixelová bublina dialogu během hovoru
        const bMode = Math.floor(S.t * 0.85) % 3;
        const bx = 4;
        const by = 5 + Math.round(Math.sin(S.t * 4));
        g.fillStyle = "#1a0f0a";
        g.fillRect(bx - 1, by - 1, 24, 13);
        g.fillStyle = "#fffaf0";
        g.fillRect(bx, by, 22, 11);
        g.fillRect(bx + 14, by + 11, 3, 2);

        if (bMode === 0) {
          g.drawImage(heart, bx + 7, by + 2, 7, 6);
        } else if (bMode === 1) {
          g.fillStyle = "#2b190e";
          g.fillRect(bx + 4, by + 5, 3, 2);
          g.fillRect(bx + 9, by + 4, 3, 3);
          g.fillRect(bx + 14, by + 5, 3, 2);
        } else {
          // Malé pixelové vlnky hlasu
          g.fillStyle = "#3ca355";
          g.fillRect(bx + 5, by + 6, 2, 3);
          g.fillRect(bx + 9, by + 3, 2, 6);
          g.fillRect(bx + 13, by + 4, 2, 5);
          g.fillRect(bx + 17, by + 6, 2, 3);
        }
      } else {
        // Výpadek signálu -> zrnění a blikající červený telefon
        g.fillStyle = "#1d1f29";
        g.fillRect(0, 0, 64, 76);
        for (let i = 0; i < 45; i++) {
          g.fillStyle = i % 2 === 0 ? "#383c4f" : "#5c627d";
          g.fillRect(
            Math.floor(rand(0, 62)),
            Math.floor(rand(0, 74)),
            2,
            2
          );
        }
        g.fillStyle = "#e04848";
        g.fillRect(22, 30, 20, 14);
        g.fillStyle = "#ffffff";
        g.fillRect(31, 33, 2, 5);
        g.fillRect(31, 40, 2, 2);
      }
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      ctx.imageSmoothingEnabled = false;
      drawCampsiteWorld();
      drawPipCall();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, []);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    if (!S || S.phase !== "playing") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyPointerRef.current = { id: e.pointerId, cx, cy };
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const updateJoyFromClient = (clientX: number, clientY: number) => {
    const S = stateRef.current;
    const jp = joyPointerRef.current;
    if (!S || !jp) return;
    let dx = clientX - jp.cx;
    let dy = clientY - jp.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_RADIUS) {
      dx = (dx / dist) * JOY_RADIUS;
      dy = (dy / dist) * JOY_RADIUS;
    }
    S.joyX = dx / JOY_RADIUS;
    S.joyY = dy / JOY_RADIUS;
    setKnobOffset({ x: dx, y: dy });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerRef.current?.id !== e.pointerId) return;
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerRef.current?.id !== e.pointerId) return;
    joyPointerRef.current = null;
    if (stateRef.current) {
      stateRef.current.joyX = 0;
      stateRef.current.joyY = 0;
    }
    setKnobOffset({ x: 0, y: 0 });
  };

  const startGame = () => {
    const S = stateRef.current;
    if (!S) return;
    S.px = 140;
    S.py = 175;
    S.joyX = 0;
    S.joyY = 0;
    S.connectedSec = 0;
    S.lostSec = 0;
    S.bars = 3;
    S.zones = [
      {
        x: 140,
        y: 175,
        tx: 210,
        ty: 95,
        radius: 58,
        shiftT: 6,
        age: 0,
        maxLife: 15,
      },
      createRandomSignalZone(0, 140, 175),
    ];
    S.secondZoneSpawnT = 6;
    S.phase = "playing";
    setKnobOffset({ x: 0, y: 0 });
    setBarsUI(3);
    setConnectedUI(0);
    setLostUI(0);
    setPhase("playing");
  };

  const handleDevSkip = () => {
    const S = stateRef.current;
    if (!S) return;
    if (S.phase === "intro" || S.phase === "lost") {
      startGame();
      return;
    }
    if (S.phase === "playing") {
      const finalMinuteThreshold = TARGET_CONNECTED_SEC - 60;
      if (S.connectedSec < finalMinuteThreshold) {
        S.connectedSec = finalMinuteThreshold + 2;
        S.lostSec = 0;
        setConnectedUI(S.connectedSec);
        setLostUI(0);
      } else {
        S.connectedSec = TARGET_CONNECTED_SEC;
        S.lostSec = 0;
        S.phase = "won";
        setConnectedUI(TARGET_CONNECTED_SEC);
        setLostUI(0);
        setPhase("won");
      }
    }
  };

  const isSignalLost = barsUI < 2;

  return (
    <main className="wood-desk-bg fixed inset-0 flex justify-center overflow-hidden select-none">
      <div
        ref={wrapRef}
        className="relative h-full w-full max-w-[480px]"
        style={{ touchAction: "none" }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: "pixelated", objectFit: "cover" }}
        />

        <GameTopBar
          month={month}
          icon="📶"
          stat={`${formatMMSS(connectedUI)} / 2:30`}
          progress={
            phase !== "intro" ? connectedUI / TARGET_CONNECTED_SEC : undefined
          }
          progressColor={isSignalLost ? "#d94848" : "#4ea858"}
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {/* Ukazatel čárek signálu nahoře + varování při výpadku */}
        {phase === "playing" && (
          <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex flex-col items-center gap-2 px-3 pt-[env(safe-area-inset-top)]">
            <div className="flex items-center gap-2.5 border-2 border-[#211109] bg-[#2a1910]/95 px-3 py-1.5 shadow-[2px_2px_0_#140a05]">
              <div className="flex items-end gap-1 h-4">
                {[1, 2, 3, 4].map((b) => (
                  <span
                    key={b}
                    style={{ height: `${b * 4}px` }}
                    className={`w-1.5 border border-[#120904] ${
                      barsUI >= b
                        ? barsUI >= 3
                          ? "bg-[#5be068]"
                          : barsUI === 2
                            ? "bg-[#f5c842]"
                            : "bg-[#e04f4f]"
                        : "bg-[#4f3829]"
                    }`}
                  />
                ))}
              </div>
              <span
                className={`font-pixel-title text-[10px] font-bold uppercase tracking-wider ${
                  isSignalLost ? "text-[#ff8585]" : "text-[#a8f5b0]"
                }`}
              >
                {barsUI >= 3
                  ? "Silný signál • Voláme"
                  : barsUI === 2
                    ? "Slabší signál • Voláme"
                    : "Signál vypadl!"}
              </span>
            </div>

            {isSignalLost && (
              <div className="animate-shake pixel-warning px-3 py-1.5 text-center text-xs font-bold">
                ⚠ Neslyším tě! Rychle se mnou popojdi za žlutou šipkou! (hovor
                spadne za {Math.max(0, Math.ceil(MAX_LOST_SEC - lostUI))} s)
              </div>
            )}
          </div>
        )}

        {/* Virtuální mobilní joystick vlevo dole */}
        {phase === "playing" && (
          <div
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            aria-label="Virtuální joystick pro pohyb po kempu"
            className="absolute bottom-[max(1.2rem,env(safe-area-inset-bottom))] left-4 z-30 flex h-28 w-28 items-center justify-center rounded-full border-4 border-[#211109] bg-[#3a2417]/80 shadow-[3px_3px_0_#140a05]"
          >
            <div
              style={{
                transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              }}
              className="h-12 w-12 rounded-full border-2 border-[#211109] bg-[#f7edd8] shadow-[inset_2px_2px_0_#fffaf0,2px_2px_0_#140a05]"
            />
          </div>
        )}

        {/* PiP okénko našeho hovoru vpravo dole */}
        {phase === "playing" && (
          <div className="pointer-events-none absolute right-3.5 bottom-[max(1.2rem,env(safe-area-inset-bottom))] z-30 border-2 border-[#211109] bg-[#211109] p-1 shadow-[4px_4px_0_#140a05]">
            <canvas
              ref={pipCanvasRef}
              className="h-[114px] w-[96px]"
              style={{ imageRendering: "pixelated" }}
            />
            <div
              className={`font-pixel-title mt-0.5 px-1 py-0.5 text-center text-[9px] font-bold uppercase ${
                isSignalLost
                  ? "bg-[#b83232] text-[#fffaf0]"
                  : "bg-[#388242] text-[#fffaf0]"
              }`}
            >
              {isSignalLost ? "Hledám síť…" : "● Hovor A+L"}
            </div>
          </div>
        )}

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Lov signálu v Německu 📶"
            introText={
              <p>
                Teď si můžeš zkusit, jak jsem chytal signál v Německu, abysme mohli spolu volat, co nejdýl. Asi si pamatuješ na kvalitu hovoru 😅
              </p>
            }
            bullets={[
              "🕹️ Joystickem se pohybuješ po kempu a hledáš signál.",
              "📡 Německý signál si dělá co chce a pořád cestuje – sleduj signál nahoře",
              "⚠️ Když nám signál vypadne na víc než 30 vteřin v kuse, hovor se zavěsí!",
              "📞 Vydrž na hovoru aspoň 2 a půl minuty ♥",
            ]}
            startLabel="Zavolat si!"
            onStart={startGame}
          />
        )}

        {phase === "lost" && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText={`Volali jsme spolu: ${formatMMSS(connectedUI)} / 2:30`}
            title="Ach jo, spadl nám hovor! 📵"
            subtitle="Ten německý signál v kempu byl fakt za trest – zavolej znovu, lásko!"
            onRetry={startGame}
          />
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText="2:30 našeho hovoru 📞💚"
            title="udržela jsi naše spojení"
            subtitle="Ani mizerný signál nám nezabránil být spolu ♥"
            onRetry={startGame}
          />
        )}
      </div>
    </main>
  );
}
