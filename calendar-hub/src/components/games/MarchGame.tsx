"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  BOY_FRONT,
  BOY_PAL,
  GIRL_FRONT,
  GIRL_PAL,
  HEART_PAL,
  HEART_SPRITE,
  clamp,
  clamp01,
  clientToCanvas,
  getSprite,
  pxDisc,
  rand,
} from "@/components/games/shared/pixelArt";
import {
  DevSkipButton,
  GameEndOverlay,
  GameIntroCard,
  GameTopBar,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   BŘEZEN – Zabalit brko (pixel art)
   1. Žluté varování na úvodní obrazovce (osobní obsah – nehrát před rodiči).
   2. 4 dotykové kroky:
      - Nadrtit bylinku v drtičce (kroužení prstem / držení tlačítka)
      - Vložit filtr a rovnoměrně rozprostřít bylinku do 5 zón papírku
      - Ubalit palci (tahání nahoru po papírku)
      - Olíznout a zalepit lepicí proužek zleva doprava
   3. Závěrečná cutscéna: naše 2 postavičky z ledna/února sedí spolu na louce,
      povídají si a smějí se (animované pixel bubliny smíchu, tráva, západ slunce).
   4. Výhra: "pohodovej večer".
   ===================================================================== */

const W = 160;

type Phase =
  | "intro"
  | "grind"
  | "spread"
  | "roll"
  | "seal"
  | "cutscene"
  | "won";

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  life: number;
}

interface MarchState {
  H: number;
  t: number;
  phase: Phase;
  grindProgress: number; // 0..1
  grinderAngle: number;
  lastAngle: number | null;
  holdingSpin: boolean;
  filterPlaced: boolean;
  zones: number[]; // 5 zón papírku (0..1)
  rollProgress: number; // 0..1
  sealProgress: number; // 0..1
  cutT: number;
  flakes: Flake[];
}

export default function MarchGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<MarchState | null>(null);
  const dragRef = useRef<{
    id: number;
    lastX: number;
    lastY: number;
  } | null>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [stepPct, setStepPct] = useState(0);
  const [filterPlacedUI, setFilterPlacedUI] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S: MarchState = {
      H: 290,
      t: 0,
      phase: "intro",
      grindProgress: 0,
      grinderAngle: 0,
      lastAngle: null,
      holdingSpin: false,
      filterPlaced: false,
      zones: [0, 0, 0, 0, 0],
      rollProgress: 0,
      sealProgress: 0,
      cutT: 0,
      flakes: [],
    };
    stateRef.current = S;

    const girlFront = getSprite("march-girl-front", GIRL_FRONT, GIRL_PAL);
    const boyFront = getSprite("march-boy-front", BOY_FRONT, BOY_PAL);
    const heart = getSprite("march-heart", HEART_SPRITE, HEART_PAL);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        240,
        Math.min(400, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      S.H = H;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const spawnFlakes = (x: number, y: number, count = 4) => {
      for (let i = 0; i < count; i++) {
        S.flakes.push({
          x: x + rand(-5, 5),
          y: y + rand(-4, 4),
          vx: rand(-18, 18),
          vy: rand(-22, 8),
          col: i % 2 === 0 ? "#68b058" : "#448239",
          life: rand(0.35, 0.7),
        });
      }
    };

    let uiSync = 0;
    const syncProgress = (val: number, force = false) => {
      if (force || uiSync > 0.06) {
        uiSync = 0;
        setStepPct(Math.round(clamp01(val) * 100));
      }
    };

    const advanceTo = (next: Phase) => {
      S.phase = next;
      setPhase(next);
      setStepPct(0);
      playSfx("good");
      triggerHaptic(25);
    };

    const update = (dt: number) => {
      S.t += dt;
      uiSync += dt;

      if (S.phase === "grind" && S.holdingSpin) {
        S.grinderAngle += dt * 5.2;
        S.grindProgress = clamp01(S.grindProgress + dt * 0.42);
        if (Math.random() < dt * 16) {
          spawnFlakes(W / 2, Math.round(S.H * 0.46), 2);
        }
        syncProgress(S.grindProgress);
        if (S.grindProgress >= 1) {
          S.holdingSpin = false;
          advanceTo("spread");
        }
      }

      if (S.phase === "cutscene" || S.phase === "won") {
        S.cutT += dt;
        if (S.phase === "cutscene" && S.cutT >= 3.8) {
          S.phase = "won";
          setPhase("won");
        }
      }

      for (const f of S.flakes) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 45 * dt;
        f.life -= dt;
      }
      S.flakes = S.flakes.filter((f) => f.life > 0);
    };

    /* ----- KRESLENÍ PRACOVNÍHO DŘEVĚNÉHO PODNOSU ----- */
    const drawTrayBg = () => {
      const H = S.H;
      ctx.fillStyle = "#2b1a10";
      ctx.fillRect(0, 0, W, H);
      for (let y = 8; y < H; y += 12) {
        ctx.fillStyle = "#23140c";
        ctx.fillRect(0, y, W, 1);
      }

      // Dřevěný tácek (rolling tray) uprostřed
      const tx = 12;
      const ty = 46;
      const tw = W - 24;
      const th = H - 118;
      ctx.fillStyle = "#180c06";
      ctx.fillRect(tx - 2, ty - 2, tw + 4, th + 4);
      ctx.fillStyle = "#7a4c2a";
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = "#9c663d";
      ctx.fillRect(tx + 3, ty + 3, tw - 6, th - 6);
      ctx.fillStyle = "#8a5732";
      for (let gy = ty + 12; gy < ty + th - 6; gy += 14) {
        ctx.fillRect(tx + 6, gy, tw - 12, 1);
      }
    };

    /* ----- KROK 1: DRTIČKA ----- */
    const drawGrindScene = () => {
      drawTrayBg();
      const cx = W / 2;
      const cy = Math.round(S.H * 0.45);
      const r = 34;

      // Stín a kovové tělo drtičky
      pxDisc(ctx, cx + 2, cy + 3, r, "rgba(20,10,5,0.45)");
      pxDisc(ctx, cx, cy, r + 2, "#1a110b");
      pxDisc(ctx, cx, cy, r, "#47525e");
      pxDisc(ctx, cx, cy, r - 4, "#2f3740");

      // Zuby drtičky a drcená bylinka rotující podle úhlu
      for (let i = 0; i < 12; i++) {
        const ang = S.grinderAngle + (i * Math.PI * 2) / 12;
        const dist = i % 2 === 0 ? 19 : 10;
        const zx = Math.round(cx + Math.cos(ang) * dist);
        const zy = Math.round(cy + Math.sin(ang) * dist);
        ctx.fillStyle = "#8e9aa8";
        ctx.fillRect(zx - 1, zy - 1, 3, 3);
      }

      // Kousky bylinky (od větších kousků po jemně nadrcenou směs)
      const pieces = 10 + Math.round(S.grindProgress * 18);
      const sz = S.grindProgress > 0.65 ? 2 : 3;
      for (let i = 0; i < pieces; i++) {
        const ang = -S.grinderAngle * 0.7 + i * 1.9;
        const rad = 5 + ((i * 7) % (r - 10));
        const hx = Math.round(cx + Math.cos(ang) * rad);
        const hy = Math.round(cy + Math.sin(ang) * rad);
        ctx.fillStyle = i % 3 === 0 ? "#7bc466" : "#4b8c3b";
        ctx.fillRect(hx - 1, hy - 1, sz, sz);
      }

      // Šipka kroužení kolem drtičky
      const hintAng = S.t * 2.5;
      const hx = Math.round(cx + Math.cos(hintAng) * (r + 8));
      const hy = Math.round(cy + Math.sin(hintAng) * (r + 8));
      ctx.fillStyle = "#ffe28a";
      ctx.fillRect(hx - 1, hy - 1, 3, 3);
    };

    /* ----- KROK 2, 3, 4: PAPÍREK, FILTR, BALENÍ A ZALEPENÍ ----- */
    const drawPaperScene = () => {
      drawTrayBg();
      const px = 22;
      const pw = W - 44; // 116px
      const cy = Math.round(S.H * 0.46);

      if (S.phase === "spread") {
        const ph = 42;
        const py = cy - Math.round(ph / 2);

        // Papírek
        ctx.fillStyle = "#1f120a";
        ctx.fillRect(px - 1, py - 1, pw + 2, ph + 2);
        ctx.fillStyle = "#f7f3ea";
        ctx.fillRect(px, py, pw, ph);
        // Lepicí proužek nahoře
        ctx.fillStyle = "#e8d7b0";
        ctx.fillRect(px, py, pw, 4);
        // Přehyb uprostřed papírku
        ctx.fillStyle = "#ded8ca";
        ctx.fillRect(px + 2, py + Math.round(ph / 2), pw - 4, 1);

        // Místo pro filtr vpravo
        const fx = px + pw - 18;
        const fy = py + 11;
        if (S.filterPlaced) {
          ctx.fillStyle = "#1f120a";
          ctx.fillRect(fx - 1, fy - 1, 17, 20);
          ctx.fillStyle = "#d9b37c";
          ctx.fillRect(fx, fy, 15, 18);
          ctx.fillStyle = "#b38b54";
          ctx.fillRect(fx + 3, fy + 2, 1, 14);
          ctx.fillRect(fx + 7, fy + 2, 1, 14);
          ctx.fillRect(fx + 11, fy + 2, 1, 14);
        } else {
          // Blikající obrys kam patří filtr + kartonový filtr čekající dole na tácku
          const blink = Math.sin(S.t * 5) > 0;
          ctx.fillStyle = blink ? "#d97a38" : "#b8ad99";
          ctx.fillRect(fx, fy, 15, 2);
          ctx.fillRect(fx, fy + 16, 15, 2);

          const waitX = W / 2 - 9;
          const waitY = py + ph + 14;
          ctx.fillStyle = "#1f120a";
          ctx.fillRect(waitX - 1, waitY - 1, 20, 16);
          ctx.fillStyle = "#dfc08e";
          ctx.fillRect(waitX, waitY, 18, 14);
          ctx.fillStyle = "#ab844f";
          ctx.fillRect(waitX + 4, waitY + 2, 2, 10);
          ctx.fillRect(waitX + 11, waitY + 2, 2, 10);
        }

        // 5 zón nadrcené bylinky v papírku
        const usableW = pw - 22;
        const zw = Math.floor(usableW / 5);
        for (let i = 0; i < 5; i++) {
          const fill = S.zones[i];
          const zx = px + 3 + i * zw;
          // Jemný indikátor zóny
          ctx.fillStyle = fill >= 0.85 ? "#d5ebd0" : "#ece6d8";
          ctx.fillRect(zx, py + 12, zw - 2, 18);

          const dots = Math.round(fill * 18);
          for (let d = 0; d < dots; d++) {
            const dx = zx + 1 + ((d * 5 + i * 3) % Math.max(2, zw - 5));
            const dy = py + 13 + ((d * 7 + i * 2) % 14);
            ctx.fillStyle = d % 2 === 0 ? "#4f9440" : "#78c263";
            ctx.fillRect(dx, dy, 2, 2);
          }
        }
      } else if (S.phase === "roll") {
        // Postupné uzavírání papírku do úhledného kužele
        const p = S.rollProgress;
        const curH = Math.round(38 - p * 22);
        const py = cy - Math.round(curH / 2);

        ctx.fillStyle = "#1f120a";
        ctx.fillRect(px - 1, py - 1, pw + 2, curH + 2);
        ctx.fillStyle = "#f7f3ea";
        ctx.fillRect(px, py, pw, curH);
        ctx.fillStyle = "#e8d7b0";
        ctx.fillRect(px, py, pw, 3);

        // Bylinka mizící uvnitř zabaleného válce
        if (p < 0.78) {
          ctx.fillStyle = "#569c45";
          ctx.fillRect(px + 3, py + 5, pw - 22, Math.max(2, curH - 12));
        }

        // Filtr vpravo
        ctx.fillStyle = "#d9b37c";
        ctx.fillRect(px + pw - 16, py + 2, 15, curH - 4);

        // Spodní přehnutá část papírku posouvající se nahoru
        const foldH = Math.max(4, Math.round(curH * (0.35 + p * 0.45)));
        ctx.fillStyle = "#ede7da";
        ctx.fillRect(px, py + curH - foldH, pw, foldH);
        ctx.fillStyle = "#cfc6b4";
        ctx.fillRect(px, py + curH - foldH, pw, 1);

        // Dva pixelové palce šoulající papírek
        const thumbOff = Math.round(Math.sin(p * Math.PI * 6) * 2);
        [px + 24, px + pw - 38].forEach((tx) => {
          const ty = py + curH - 2 + thumbOff;
          ctx.fillStyle = "#1f120a";
          ctx.fillRect(tx - 1, ty - 1, 16, 22);
          ctx.fillStyle = "#f4c8a8";
          ctx.fillRect(tx, ty, 14, 20);
          ctx.fillStyle = "#fcded0";
          ctx.fillRect(tx + 3, ty + 2, 8, 5);
        });
      } else if (S.phase === "seal") {
        // Téměř hotové brko s odkrytým lepicím proužkem nahoře
        const py = cy - 8;
        const jh = 15;
        ctx.fillStyle = "#1f120a";
        ctx.fillRect(px - 1, py - 5, pw + 2, jh + 6);

        // Lepicí proužek nahoře (zleva doprava se leskne a přilepí)
        const sealedW = Math.round(pw * S.sealProgress);
        ctx.fillStyle = "#e8d29c";
        ctx.fillRect(px, py - 4, pw, 5);
        if (sealedW > 0) {
          ctx.fillStyle = "#bfe6f7";
          ctx.fillRect(px, py - 2, sealedW, 3);
          ctx.fillStyle = "#f7f4ec";
          ctx.fillRect(px, py - 4, sealedW, 3);
        }

        // Tělo brka (mírný kónus směrem k filtru vpravo)
        ctx.fillStyle = "#faf6ee";
        ctx.fillRect(px, py, pw - 16, jh);
        ctx.fillStyle = "#e5decb";
        ctx.fillRect(px, py + jh - 3, pw - 16, 3);

        // Filtr vpravo
        ctx.fillStyle = "#d9b37c";
        ctx.fillRect(px + pw - 16, py + 1, 16, jh - 2);
        ctx.fillStyle = "#b58d55";
        ctx.fillRect(px + pw - 12, py + 2, 1, jh - 4);
        ctx.fillRect(px + pw - 7, py + 2, 1, jh - 4);

        // Indikátor místa tažení zleva doprava
        const sparkX = px + clamp(sealedW, 2, pw - 4);
        ctx.fillStyle = "#ffdf70";
        ctx.fillRect(sparkX - 2, py - 7, 4, 4);
      }
    };

    /* ----- ZÁVĚREČNÁ CUTSCÉNA: MY DVA SPOLU NA LOUCE ----- */
    const drawMeadowCutscene = () => {
      const H = S.H;
      const horizonY = Math.round(H * 0.56);

      // Červánková večerní obloha při západu slunce
      const skyBands = ["#261d42", "#3f2c59", "#6e4268", "#ab5d68", "#e38e6b", "#f5be7d"];
      const bandH = Math.ceil(horizonY / skyBands.length);
      skyBands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bandH, W, bandH + 1);
      });

      // Zapadající slunce nad kopci
      pxDisc(ctx, 36, horizonY - 10, 12, "#ffe394");
      pxDisc(ctx, 36, horizonY - 10, 8, "#fff5cc");

      // Vzdálené oblé kopce
      for (let x = 0; x < W; x++) {
        const h1 = Math.round(Math.sin(x * 0.035) * 7 + Math.cos(x * 0.02) * 4);
        ctx.fillStyle = "#2d4a3a";
        ctx.fillRect(x, horizonY - 10 + h1, 1, 16);
      }

      // Louka
      ctx.fillStyle = "#36633b";
      ctx.fillRect(0, horizonY, W, H - horizonY);
      ctx.fillStyle = "#294d2e";
      ctx.fillRect(0, horizonY + 26, W, H - (horizonY + 26));

      // Jemně se vlnící stébla trávy a kvítky na louce
      const sway = Math.round(Math.sin(S.t * 2.2));
      for (let i = 0; i < 36; i++) {
        const gx = (i * 19 + 7) % (W - 4);
        const gy = horizonY + 6 + ((i * 23) % Math.max(20, H - horizonY - 16));
        ctx.fillStyle = i % 2 === 0 ? "#4c874e" : "#63a35d";
        ctx.fillRect(gx, gy, 1, 3);
        ctx.fillRect(gx + sway, gy - 2, 1, 2);
        if (i % 6 === 0) {
          ctx.fillStyle = i % 12 === 0 ? "#ffe27a" : "#f7a8b8";
          ctx.fillRect(gx + sway, gy - 3, 2, 2);
        }
      }

      // Kostkovaná pikniková deka na trávě
      const bx = Math.round(W / 2 - 36);
      const by = horizonY + 22;
      ctx.fillStyle = "#8c3535";
      ctx.fillRect(bx, by, 72, 18);
      ctx.fillStyle = "#b54848";
      for (let rx = bx + 2; rx < bx + 70; rx += 8) {
        ctx.fillRect(rx, by + 2, 4, 6);
        ctx.fillRect(rx + 4, by + 9, 4, 6);
      }

      // Naše dvě postavičky z ledna/února sedící vedle sebe na dece (zvětšené 2×)
      const scale = 2;
      const laughGirl = Math.sin(S.t * 6.5) > 0.25 ? -1 : 0;
      const laughBoy = Math.cos(S.t * 5.8) > 0.25 ? -1 : 0;
      const seatY = by - 22;

      const gx = Math.round(W / 2 - 22);
      const lx = Math.round(W / 2 + 2);

      // Sedící horní polovina postaviček + natažené džíny na dece
      ctx.drawImage(
        girlFront,
        0,
        0,
        10,
        14,
        gx,
        seatY + laughGirl,
        20,
        28
      );
      ctx.fillStyle = "#3d74b0";
      ctx.fillRect(gx + 3, seatY + 26, 14, 5);
      ctx.fillStyle = "#f5f5fa";
      ctx.fillRect(gx + 2, seatY + 29, 5, 3);
      ctx.fillRect(gx + 13, seatY + 29, 5, 3);

      ctx.drawImage(
        boyFront,
        0,
        0,
        10,
        15,
        lx,
        seatY - 2 + laughBoy,
        20,
        30
      );
      ctx.fillStyle = "#35669e";
      ctx.fillRect(lx + 3, seatY + 26, 14, 5);
      ctx.fillStyle = "#20212b";
      ctx.fillRect(lx + 2, seatY + 29, 5, 3);
      ctx.fillRect(lx + 13, seatY + 29, 5, 3);

      // Malý žhnoucí koneček a jemný obláček dýmu stoupající k obloze
      const emberX = gx + 20;
      const emberY = seatY + 18;
      ctx.fillStyle = "#faf4e6";
      ctx.fillRect(emberX - 2, emberY, 4, 2);
      ctx.fillStyle = "#ff6b3d";
      ctx.fillRect(emberX + 2, emberY, 2, 2);

      for (let s = 0; s < 4; s++) {
        const p = ((S.t * 0.65 + s * 0.25) % 1);
        const sx = Math.round(emberX + 2 + Math.sin(S.t * 2 + s) * 4);
        const sy = Math.round(emberY - 3 - p * 22);
        ctx.fillStyle = `rgba(235, 232, 240, ${(0.55 * (1 - p)).toFixed(2)})`;
        ctx.fillRect(sx, sy, 2 + (s % 2), 2);
      }

      // Střídající se pixelové bubliny povídání a smíchu ("HA HA", srdíčko, úsměv)
      const cycle = Math.floor(S.t * 0.9) % 3;
      const drawBubble = (bx0: number, by0: number, mode: "haha" | "heart" | "chat") => {
        const bob = Math.round(Math.sin(S.t * 4) * 1.5);
        const y = by0 + bob;
        ctx.fillStyle = "#1a0f0a";
        ctx.fillRect(bx0 - 1, y - 1, 22, 13);
        ctx.fillRect(bx0 + 8, y + 12, 4, 3);
        ctx.fillStyle = "#fffaf0";
        ctx.fillRect(bx0, y, 20, 11);
        ctx.fillRect(bx0 + 9, y + 11, 2, 2);

        if (mode === "heart") {
          ctx.drawImage(heart, bx0 + 6, y + 2, heart.width, heart.height);
        } else if (mode === "haha") {
          // Pixel "HAHA"
          ctx.fillStyle = "#2b190e";
          // H
          ctx.fillRect(bx0 + 3, y + 3, 1, 5);
          ctx.fillRect(bx0 + 5, y + 3, 1, 5);
          ctx.fillRect(bx0 + 4, y + 5, 1, 1);
          // A
          ctx.fillRect(bx0 + 7, y + 4, 1, 4);
          ctx.fillRect(bx0 + 9, y + 4, 1, 4);
          ctx.fillRect(bx0 + 8, y + 3, 1, 1);
          ctx.fillRect(bx0 + 8, y + 6, 1, 1);
          // !
          ctx.fillRect(bx0 + 12, y + 3, 2, 3);
          ctx.fillRect(bx0 + 12, y + 7, 2, 1);
          ctx.fillStyle = "#d94e5a";
          ctx.fillRect(bx0 + 16, y + 4, 2, 3);
        } else {
          // Tečky povídání "... ♥"
          ctx.fillStyle = "#5c3e28";
          ctx.fillRect(bx0 + 4, y + 5, 2, 2);
          ctx.fillRect(bx0 + 9, y + 5, 2, 2);
          ctx.fillRect(bx0 + 14, y + 5, 2, 2);
        }
      };

      if (cycle === 0) {
        drawBubble(gx - 4, seatY - 18, "haha");
      } else if (cycle === 1) {
        drawBubble(lx + 2, seatY - 20, "chat");
      } else {
        drawBubble(gx - 2, seatY - 18, "heart");
        drawBubble(lx + 4, seatY - 20, "haha");
      }

      // Světlušky na večerní louce
      for (let f = 0; f < 8; f++) {
        const fx = Math.round((f * 23 + Math.sin(S.t + f) * 8 + W) % W);
        const fy = Math.round(horizonY - 18 + (f % 4) * 10 + Math.cos(S.t * 1.4 + f) * 4);
        if (Math.sin(S.t * 3 + f * 1.7) > 0) {
          ctx.fillStyle = "#ffe985";
          ctx.fillRect(fx, fy, 1, 1);
        }
      }
      void scale;
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      if (S.phase === "intro" || S.phase === "grind") {
        drawGrindScene();
      } else if (
        S.phase === "spread" ||
        S.phase === "roll" ||
        S.phase === "seal"
      ) {
        drawPaperScene();
      } else {
        drawMeadowCutscene();
      }

      for (const f of S.flakes) {
        ctx.fillStyle = f.col;
        ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2);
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
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const canvas = canvasRef.current;
    if (!S || !canvas) return;
    if ((e.target as HTMLElement).closest("a,button")) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = clientToCanvas(canvas, e.clientX, e.clientY);
    dragRef.current = { id: e.pointerId, lastX: pt.x, lastY: pt.y };

    if (S.phase === "grind") {
      const cx = W / 2;
      const cy = Math.round(S.H * 0.45);
      S.lastAngle = Math.atan2(pt.y - cy, pt.x - cx);
    } else if (S.phase === "spread" && !S.filterPlaced) {
      // Klepnutí na filtr nebo na pravý konec papírku rovnou vloží filtr
      S.filterPlaced = true;
      setFilterPlacedUI(true);
      playSfx("tap");
      triggerHaptic(15);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const d = dragRef.current;
    const canvas = canvasRef.current;
    if (!S || !d || !canvas || d.id !== e.pointerId) return;

    const pt = clientToCanvas(canvas, e.clientX, e.clientY);
    const dx = pt.x - d.lastX;
    const dy = pt.y - d.lastY;

    if (S.phase === "grind") {
      const cx = W / 2;
      const cy = Math.round(S.H * 0.45);
      const ang = Math.atan2(pt.y - cy, pt.x - cx);
      if (S.lastAngle !== null) {
        let diff = ang - S.lastAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const spin = Math.abs(diff);
        S.grinderAngle += diff;
        S.grindProgress = clamp01(S.grindProgress + spin * 0.085);
        setStepPct(Math.round(S.grindProgress * 100));
        if (S.grindProgress >= 1) {
          S.phase = "spread";
          setPhase("spread");
          setStepPct(0);
          playSfx("good");
          triggerHaptic(25);
        }
      }
      S.lastAngle = ang;
    } else if (S.phase === "spread" && S.filterPlaced) {
      const px = 22;
      const pw = W - 44;
      const usableW = pw - 22;
      const rel = (pt.x - (px + 3)) / usableW;
      const idx = Math.floor(rel * 5);
      if (idx >= 0 && idx < 5) {
        const moveAmt = Math.hypot(dx, dy);
        S.zones[idx] = clamp01(S.zones[idx] + 0.08 + moveAmt * 0.015);
        const avg = S.zones.reduce((a, b) => a + b, 0) / 5;
        setStepPct(Math.round(avg * 100));
        if (S.zones.every((z) => z >= 0.85)) {
          S.phase = "roll";
          setPhase("roll");
          setStepPct(0);
          playSfx("good");
          triggerHaptic(25);
        }
      }
    } else if (S.phase === "roll") {
      // Tahání prstem nahoru/dolů šoulá papírek
      const effort = dy < 0 ? Math.abs(dy) * 0.014 : Math.abs(dy) * 0.005;
      S.rollProgress = clamp01(S.rollProgress + effort + Math.abs(dx) * 0.003);
      setStepPct(Math.round(S.rollProgress * 100));
      if (S.rollProgress >= 1) {
        S.phase = "seal";
        setPhase("seal");
        setStepPct(0);
        playSfx("good");
        triggerHaptic(25);
      }
    } else if (S.phase === "seal") {
      // Přejetí zleva doprava po lepicím proužku
      if (dx > 0) {
        S.sealProgress = clamp01(S.sealProgress + dx * 0.014);
        setStepPct(Math.round(S.sealProgress * 100));
        if (S.sealProgress >= 1) {
          S.phase = "cutscene";
          S.cutT = 0;
          setPhase("cutscene");
          setStepPct(100);
          playSfx("good");
          triggerHaptic(35);
        }
      }
    }

    d.lastX = pt.x;
    d.lastY = pt.y;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    if (S) {
      S.lastAngle = null;
      S.holdingSpin = false;
    }
    if (dragRef.current?.id === e.pointerId) {
      dragRef.current = null;
    }
  };

  const startGame = () => {
    const S = stateRef.current;
    if (!S) return;
    S.grindProgress = 0;
    S.grinderAngle = 0;
    S.lastAngle = null;
    S.holdingSpin = false;
    S.filterPlaced = false;
    S.zones = [0, 0, 0, 0, 0];
    S.rollProgress = 0;
    S.sealProgress = 0;
    S.cutT = 0;
    S.flakes = [];
    S.phase = "grind";
    setFilterPlacedUI(false);
    setStepPct(0);
    setPhase("grind");
  };

  const handleDevSkip = () => {
    const S = stateRef.current;
    if (!S) return;
    if (S.phase === "intro") {
      startGame();
      return;
    }
    if (S.phase === "grind") {
      S.holdingSpin = false;
      S.grindProgress = 1;
      S.phase = "spread";
      setStepPct(0);
      setPhase("spread");
      return;
    }
    if (S.phase === "spread") {
      if (!S.filterPlaced) {
        S.filterPlaced = true;
        setFilterPlacedUI(true);
      } else {
        S.zones = [1, 1, 1, 1, 1];
        S.phase = "roll";
        setStepPct(0);
        setPhase("roll");
      }
      return;
    }
    if (S.phase === "roll") {
      S.rollProgress = 1;
      S.phase = "seal";
      setStepPct(0);
      setPhase("seal");
      return;
    }
    if (S.phase === "seal") {
      S.sealProgress = 1;
      S.cutT = 0;
      S.phase = "cutscene";
      setStepPct(100);
      setPhase("cutscene");
      return;
    }
    if (S.phase === "cutscene") {
      S.phase = "won";
      setPhase("won");
    }
  };

  const stepNum =
    phase === "grind"
      ? "1/4"
      : phase === "spread"
        ? "2/4"
        : phase === "roll"
          ? "3/4"
          : phase === "seal"
            ? "4/4"
            : "Hotovo";

  const overallProgress =
    phase === "grind"
      ? stepPct / 400
      : phase === "spread"
        ? 0.25 + stepPct / 400
        : phase === "roll"
          ? 0.5 + stepPct / 400
          : phase === "seal"
            ? 0.75 + stepPct / 400
            : phase === "cutscene" || phase === "won"
              ? 1
              : 0;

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

        <GameTopBar
          month={month}
          icon="🌿"
          stat={`Krok ${stepNum}`}
          progress={phase !== "intro" ? overallProgress : undefined}
          progressColor="#5aa84f"
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Zabalit brko 🌿"
            warningText="tahle hra má náš osobní obsah – raději ji nehraj před rodiči 😄"
            bullets={[
              "🌀 Kroužením nejdřív nadrtíš trávu v drtičce.",
              "📄 Dej filtr do papírku a trávu rozprostři",
              "🤲 Tahem nahoru to palcem hezky ubal",
              "👅 Přejeď prstem zleva doprava a brko pěkně zalep",
            ]}
            startLabel="Jdeme balit!"
            onStart={startGame}
          />
        )}

        {/* Spodní nápověda a pomocná dotyková tlačítka pro jednotlivé kroky */}
        {phase === "grind" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                Kruž prstem po drtičce (nebo podrž tlačítko), ať to máme jemně nadrcené ({stepPct} %)
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  if (stateRef.current) stateRef.current.holdingSpin = true;
                }}
                onPointerUp={() => {
                  if (stateRef.current) stateRef.current.holdingSpin = false;
                }}
                onPointerCancel={() => {
                  if (stateRef.current) stateRef.current.holdingSpin = false;
                }}
                className="pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[46px] items-center justify-center text-xs font-bold uppercase tracking-wider"
              >
                🌀 Drž a drť
              </button>
            </div>
          </div>
        )}

        {phase === "spread" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              {!filterPlacedUI ? (
                <>
                  <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                    Nejdřív dej filtr na pravý okraj papírku
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!stateRef.current) return;
                      stateRef.current.filterPlaced = true;
                      setFilterPlacedUI(true);
                      playSfx("tap");
                    }}
                    className="pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[44px] items-center justify-center text-xs font-bold uppercase tracking-wider"
                  >
                    🧻 Dát filtr do papírku
                  </button>
                </>
              ) : (
                <p className="py-1 text-xs font-semibold text-[#3d2516]">
                  👆 Teď přejížděj prstem po papírku ze strany na stranu ({stepPct} %)
                </p>
              )}
            </div>
          </div>
        )}

        {phase === "roll" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center text-xs font-semibold text-[#3d2516]">
              🤲 Táhni prstem nahoru přes papírek a pěkně to ubal ({stepPct} %)
            </div>
          </div>
        )}

        {phase === "seal" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center text-xs font-semibold text-[#3d2516]">
              👅 Přejeď prstem zleva doprava po proužku a zalep ho ({stepPct} %)
            </div>
          </div>
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            title="pohodovej večer 🌇"
            onRetry={startGame}
            bottomAnchored
          />
        )}
      </div>
    </main>
  );
}
