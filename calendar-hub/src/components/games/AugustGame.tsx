"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { useUnlockedAchievements } from "@/lib/achievements";
import { useDevUnlocked } from "@/lib/devMode";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  BOY_BACK,
  BOY_PAL,
  GIRL_BACK,
  GIRL_PAL,
  type Palette,
  clamp,
  clamp01,
  getSprite,
  pxDisc,
  pxLine,
  rand,
  randInt,
} from "@/components/games/shared/pixelArt";
import {
  DevSkipButton,
  GameEndOverlay,
  GameIntroCard,
  GameTopBar,
  saveEndlessBestScore,
  useEndlessBestScore,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   SRPEN – Voda: Sjíždění řeky v kajaku & sbírání dílů stanu (pixel art)
   - Stejně plynulé mobilní ovládání jako lednové bruslení (SkatingGame).
   - Oba sedíme za sebou v jednom kajaku (ona vpředu, on za ní, pádla v rytmu).
   - Vyhýbáme se kamenům, větvím a plovoucím kládám.
   - Sbíráme jasně svítící díly stanu (tyčky, kolíky, zelenou plachtu) -> cíl 50!
   - Po nasbírání 50 dílů krátká animace přiražení ke břehu.
   - Výhra: Pixel-art malého zeleného stanu + přesný text:
            "a můžeme se jít vyspat do temu stanu"
   ===================================================================== */

const W = 152;
const GOAL = 50;
const BANK_W = 14;
const MIN_X = BANK_W + 9;
const MAX_X = W - BANK_W - 9;

type Phase = "intro" | "playing" | "docking" | "gameover" | "won";

interface RiverEntity {
  kind: "rock" | "log" | "branch" | "tentKit";
  isCollectible: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  speed: number;
  taken: boolean;
}

// Jednotný, ostrý pixel-art sprite balíčku dílů stanu (srolovaná zelená plachta se zlatými popruhy, tyčkou a kolíky)
const TENT_KIT_ROWS = [
  "...kkkkkkkk...",
  "..kSSSSSSSSk..",
  ".kkkkkkkkkkkk.",
  "kGGGGyYYyGGGGk",
  "kGhhhyYYyhhhGk",
  "kGGGGyYYyGGGGk",
  "kYYYYyWWyYYYYk",
  "kGGGGyYYyGGGGk",
  "kGgggyYYygggGk",
  ".kkkkkkkkkkkk.",
  "..kYYk..kYYk..",
  "..kkkk..kkkk..",
];

const TENT_KIT_PAL: Palette = {
  k: "#171008",
  S: "#ffffff",
  G: "#3edb53",
  g: "#239934",
  h: "#a4ffad",
  Y: "#ffd230",
  y: "#fff39c",
  W: "#ffffff",
};

// Malý zelený Temu stan u řeky pro výherní obrazovku
function GreenTentWinCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 112;
    c.height = 84;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;

    // Podvečerní obloha u řeky
    g.fillStyle = "#29385c";
    g.fillRect(0, 0, 112, 46);
    g.fillStyle = "#48618c";
    g.fillRect(0, 26, 112, 20);
    // Hvězdičky
    g.fillStyle = "#fff4bd";
    g.fillRect(16, 10, 1, 1);
    g.fillRect(42, 7, 2, 2);
    g.fillRect(88, 12, 1, 1);
    g.fillRect(98, 20, 1, 1);

    // Řeka vlevo dole + travnatý břeh
    g.fillStyle = "#2b78ad";
    g.fillRect(0, 52, 34, 32);
    g.fillStyle = "#6bb5e3";
    g.fillRect(4, 60, 14, 1);
    g.fillRect(10, 72, 16, 1);

    g.fillStyle = "#3a703b";
    g.fillRect(26, 46, 86, 38);
    g.fillStyle = "#2c572d";
    g.fillRect(22, 62, 90, 22);

    // Malý zelený stan postavený na břehu!
    const tx = 42;
    const ty = 26;
    // Šňůrky a zlaté kolíky po stranách
    pxLine(g, tx + 4, ty + 32, tx - 5, ty + 36, "#d9d4c7");
    pxLine(g, tx + 48, ty + 32, tx + 57, ty + 36, "#d9d4c7");
    g.fillStyle = "#ffd24d";
    g.fillRect(tx - 6, ty + 35, 2, 3);
    g.fillRect(tx + 57, ty + 35, 2, 3);

    // Áčkový tvar malého zeleného stanu
    for (let row = 0; row < 30; row++) {
      const half = Math.round(4 + (row / 30) * 23);
      const cx = tx + 26;
      g.fillStyle = "#182b19";
      g.fillRect(cx - half - 1, ty + 6 + row, half * 2 + 2, 1);
      g.fillStyle = row % 5 === 0 ? "#3f8f46" : "#4dad55";
      g.fillRect(cx - half, ty + 6 + row, half * 2, 1);
      // Světlejší pravá strana stanu
      g.fillStyle = "#66c76e";
      g.fillRect(cx + 2, ty + 6 + row, Math.max(1, half - 3), 1);
    }

    // Tmavý vchod do stanu s teplým světýlkem uvnitř
    for (let r = 0; r < 18; r++) {
      const half = Math.round(1 + (r / 18) * 8);
      g.fillStyle = "#1c1714";
      g.fillRect(tx + 26 - half, ty + 18 + r, half * 2, 1);
      if (r > 6) {
        g.fillStyle = "#ffb84d";
        g.fillRect(tx + 26 - Math.max(1, half - 3), ty + 18 + r, Math.max(2, (half - 3) * 2), 1);
      }
    }

    // Vytáhnutý kajak u břehu vlevo
    g.fillStyle = "#e87838";
    g.fillRect(16, 54, 18, 5);
    g.fillStyle = "#ffd059";
    g.fillRect(18, 55, 14, 2);
  }, []);

  return (
    <canvas
      ref={ref}
      aria-label="Malý zelený stan postavený u řeky"
      className="h-[132px] w-[176px] border-2 border-[#211109] shadow-[4px_4px_0_#1a0d06]"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

export default function AugustGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ id: number; startClientX: number; startX: number } | null>(
    null
  );

  const [phase, setPhase] = useState<Phase>("intro");
  const [parts, setParts] = useState(0);
  const [isEndless, setIsEndless] = useState(false);

  const endlessBest = useEndlessBestScore(month.slug);
  const unlocked = useUnlockedAchievements();
  const devUnlocked = useDevUnlocked();
  const canPlayEndless = unlocked.includes(month.slug) || devUnlocked;

  const gameRef = useRef({
    H: 300,
    PY: 235,
    t: 0,
    elapsed: 0,
    endless: false,
    scroll: 0,
    speed: 48,
    kx: W / 2,
    targetKx: W / 2,
    parts: 0,
    phase: "intro" as Phase,
    dockT: 0,
    spawnObsT: 0.65,
    spawnPartT: 1.5,
    lastPartX: W / 2,
    entities: [] as RiverEntity[],
    keys: { left: false, right: false },
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const G = gameRef.current;
    const girlBack = getSprite("aug-girl-back", GIRL_BACK, GIRL_PAL);
    const boyBack = getSprite("aug-boy-back", BOY_BACK, BOY_PAL);
    const tentKitSprite = getSprite(
      "aug-tent-kit-unified",
      TENT_KIT_ROWS,
      TENT_KIT_PAL
    );

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        240,
        Math.min(410, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      G.H = H;
      G.PY = Math.round(H * 0.78);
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

    const spawnObstacle = () => {
      const kinds: ("rock" | "log" | "branch")[] = ["rock", "log", "branch"];
      const kind = kinds[randInt(kinds.length)];
      const w = kind === "log" ? 24 : kind === "branch" ? 19 : 15;
      const h = kind === "log" ? 9 : 12;
      const x = rand(BANK_W + 3, W - BANK_W - w - 3);
      if (
        G.entities.some(
          (e) => e.y < 38 && Math.abs(e.x + e.w / 2 - (x + w / 2)) < 24
        )
      ) {
        return;
      }
      G.entities.push({
        kind,
        isCollectible: false,
        x,
        y: -16,
        w,
        h,
        vx: kind === "log" ? rand(-13, 13) : kind === "branch" ? rand(-5, 5) : 0,
        speed: kind === "rock" ? 0 : rand(8, 20),
        taken: false,
      });
    };

    const spawnTentPart = () => {
      // Díly stanu spawnuje dál od sebe i na opačné straně řeky, aby musela poctivě kličkovat!
      let x = rand(BANK_W + 7, W - BANK_W - 21);
      for (let tries = 0; tries < 5; tries++) {
        if (Math.abs(x - G.lastPartX) >= 34) break;
        x = rand(BANK_W + 7, W - BANK_W - 21);
      }
      if (
        G.entities.some(
          (e) =>
            !e.isCollectible &&
            e.y < 34 &&
            Math.abs(e.x + e.w / 2 - (x + 7)) < 17
        )
      ) {
        return;
      }
      G.lastPartX = x;
      G.entities.push({
        kind: "tentKit",
        isCollectible: true,
        x,
        y: -16,
        w: 14,
        h: 12,
        vx: 0,
        speed: 4,
        taken: false,
      });
    };

    const update = (dt: number) => {
      G.t += dt;

      if (G.phase === "intro") {
        G.scroll += 22 * dt;
        return;
      }

      if (G.phase === "playing") {
        G.elapsed += dt;
        const dir = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
        if (dir) {
          G.targetKx = clamp(G.targetKx + dir * 105 * dt, MIN_X, MAX_X);
        }
        G.kx += (G.targetKx - G.kx) * Math.min(1, dt * 18);

        const prog = clamp01(G.parts / GOAL);
        G.speed = G.endless
          ? 64 + G.elapsed * 1.25 + G.parts * 0.65
          : 62 + prog * 34;
        G.scroll += G.speed * dt;

        G.spawnObsT -= dt;
        if (G.spawnObsT <= 0) {
          spawnObstacle();
          if (G.endless) {
            const ramp = Math.min(0.7, G.elapsed * 0.008 + G.parts * 0.005);
            G.spawnObsT = rand(0.52, 0.88) * (1 - ramp);
          } else {
            G.spawnObsT = rand(0.55, 0.92) * (1 - prog * 0.28);
          }
        }

        G.spawnPartT -= dt;
        if (G.spawnPartT <= 0) {
          spawnTentPart();
          G.spawnPartT = G.endless
            ? rand(1.25, 1.95) / (1 + Math.min(0.65, G.elapsed * 0.0045))
            : rand(1.45, 2.25);
        }

        const kayakTop = G.PY - 20;
        const kayakBot = G.PY + 14;

        for (const e of G.entities) {
          const driftBoost = G.endless
            ? 1 + Math.min(1.1, G.elapsed * 0.007)
            : 1;
          e.y += (G.speed + e.speed * driftBoost) * dt;
          e.x = clamp(
            e.x + e.vx * driftBoost * dt,
            BANK_W + 2,
            W - BANK_W - e.w - 2
          );

          if (e.taken) continue;

          if (e.isCollectible) {
            // Štědrý hitbox pro sbírání dílů stanu
            const hit =
              e.x + e.w + 3 > G.kx - 8 &&
              e.x - 3 < G.kx + 8 &&
              e.y + e.h + 2 > kayakTop - 2 &&
              e.y - 2 < kayakBot + 2;
            if (hit) {
              e.taken = true;
              G.parts += 1;
              setParts(G.parts);
              playSfx("tap");
              triggerHaptic(12);
              if (G.endless) {
                saveEndlessBestScore(month.slug, G.parts);
              } else if (G.parts >= GOAL) {
                G.entities = [];
                G.dockT = 0;
                G.phase = "docking";
                setPhase("docking");
                playSfx("good");
                return;
              }
            }
          } else {
            // Férový zúžený hitbox překážek
            const crash =
              e.x + e.w - 2 > G.kx - 5 &&
              e.x + 2 < G.kx + 5 &&
              e.y + e.h - 2 > kayakTop + 3 &&
              e.y + 2 < kayakBot - 3;
            if (crash) {
              G.phase = "gameover";
              if (G.endless) {
                saveEndlessBestScore(month.slug, G.parts);
              }
              setPhase("gameover");
              return;
            }
          }
        }

        G.entities = G.entities.filter((e) => !e.taken && e.y < G.H + 30);
      } else if (G.phase === "docking") {
        // Přirazení ke břehu vpravo
        G.dockT += dt;
        const p = clamp01(G.dockT / 2.2);
        G.speed = Math.max(0, 42 * (1 - p));
        G.scroll += G.speed * dt;
        G.kx += (W - BANK_W - 10 - G.kx) * Math.min(1, dt * 3.2);
        if (G.dockT >= 2.3) {
          G.phase = "won";
          setPhase("won");
        }
      }
    };

    const drawKayakWithCouple = () => {
      const x = Math.round(G.kx);
      const y = G.PY;
      const paddleSide = Math.floor(G.t * 4.5) % 2 === 0 ? -1 : 1;

      // Bílá pěna za kajakem
      ctx.fillStyle = "rgba(235, 250, 255, 0.7)";
      ctx.fillRect(x - 3, y + 15, 2, 4 + (Math.floor(G.t * 10) % 3));
      ctx.fillRect(x + 2, y + 15, 2, 3 + (Math.floor(G.t * 8) % 3));

      // Trup oranžovo-žlutého kajaku (špičatý nahoře i dole)
      ctx.fillStyle = "#1c120b";
      ctx.fillRect(x - 2, y - 24, 5, 4);
      ctx.fillRect(x - 5, y - 20, 11, 32);
      ctx.fillRect(x - 3, y + 12, 7, 4);

      ctx.fillStyle = "#e86f2c";
      ctx.fillRect(x - 1, y - 23, 3, 4);
      ctx.fillRect(x - 4, y - 19, 9, 30);
      ctx.fillStyle = "#ffd15c";
      ctx.fillRect(x - 2, y - 18, 5, 28);

      // Tmavý kokpit kajaku
      ctx.fillStyle = "#2b1d16";
      ctx.fillRect(x - 3, y - 14, 7, 22);

      // Pádla zabírající ve vodě
      pxLine(
        ctx,
        x - 9,
        y - 10 + paddleSide * 2,
        x + 9,
        y - 10 - paddleSide * 2,
        "#d9b277"
      );
      pxLine(
        ctx,
        x - 9,
        y + 2 - paddleSide * 2,
        x + 9,
        y + 2 + paddleSide * 2,
        "#d9b277"
      );
      ctx.fillStyle = "#cf3a3a";
      ctx.fillRect(x + paddleSide * 9 - 1, y - 11 - paddleSide * 2, 3, 3);
      ctx.fillRect(x - paddleSide * 9 - 1, y + 1 + paddleSide * 2, 3, 3);

      // 1) Adélka sedící vpředu v kajaku (horní polovina spritu)
      ctx.drawImage(girlBack, 0, 0, 10, 13, x - 5, y - 20, 10, 13);
      // 2) Luky sedící hned za ní v kajaku (horní polovina spritu)
      ctx.drawImage(boyBack, 0, 0, 10, 14, x - 5, y - 7, 10, 14);
    };

    const drawEntity = (e: RiverEntity) => {
      const x = Math.round(e.x);
      const y = Math.round(e.y);

      if (!e.isCollectible) {
        if (e.kind === "rock") {
          // Šedý balvan v řece s bílou pěnou okolo
          ctx.fillStyle = "#dff4fc";
          ctx.fillRect(x - 1, y + 7, e.w + 2, 5);
          ctx.fillStyle = "#2b3038";
          ctx.fillRect(x, y + 1, e.w, e.h - 1);
          ctx.fillStyle = "#6e7685";
          ctx.fillRect(x + 1, y, e.w - 2, e.h - 2);
          ctx.fillStyle = "#9aa3b2";
          ctx.fillRect(x + 3, y + 1, 5, 3);
        } else if (e.kind === "log") {
          // Tmavá plovoucí kláda
          ctx.fillStyle = "#1f1209";
          ctx.fillRect(x - 1, y - 1, e.w + 2, e.h + 2);
          ctx.fillStyle = "#5c381e";
          ctx.fillRect(x, y, e.w, e.h);
          ctx.fillStyle = "#7d4f2d";
          ctx.fillRect(x + 2, y + 2, e.w - 5, 2);
          ctx.fillStyle = "#cfa97e";
          ctx.fillRect(x + e.w - 3, y + 1, 2, e.h - 2);
        } else {
          // Větev ve vodě
          ctx.fillStyle = "#24160b";
          pxLine(ctx, x, y + 9, x + 15, y + 2, "#3d2614");
          pxLine(ctx, x + 6, y + 6, x + 11, y, "#3d2614");
          ctx.fillStyle = "#2d5928";
          ctx.fillRect(x + 12, y + 1, 4, 3);
        }
        return;
      }

      // JEDNOTNÝ JASNĚ ZÁŘÍCÍ BALÍČEK STANU (pulzující zlatá aura + světlý obrys + jiskřičky!)
      const bob = Math.round(Math.sin(G.t * 6 + x * 0.4) * 1);
      const py = y + bob;
      const cx = x + 7;
      const cy = py + 6;
      const pulse = 0.5 + 0.5 * Math.sin(G.t * 7 + y * 0.08);

      // Vnější a vnitřní pulzující zlatavá záře na hladině
      pxDisc(
        ctx,
        cx,
        cy,
        Math.round(11 + pulse * 2),
        `rgba(255, 218, 74, ${(0.24 + pulse * 0.16).toFixed(2)})`
      );
      pxDisc(
        ctx,
        cx,
        cy,
        Math.round(8 + pulse),
        `rgba(255, 247, 176, ${(0.45 + pulse * 0.22).toFixed(2)})`
      );

      // Jasný zlatobílý pixelový lem okolo spritu pro okamžitý kontrast proti řece
      ctx.fillStyle = "#fff6b3";
      ctx.fillRect(x - 1, py + 2, 16, 8);
      ctx.fillRect(x + 1, py - 1, 12, 14);

      ctx.drawImage(tentKitSprite, x, py);

      // Třpytivé pixelové jiskřičky v rozích kolem dílu stanu
      const twinkle = Math.floor(G.t * 8 + x) % 2 === 0;
      ctx.fillStyle = "#ffffff";
      if (twinkle) {
        ctx.fillRect(x - 2, py - 1, 2, 1);
        ctx.fillRect(x - 1, py - 2, 1, 3);
        ctx.fillRect(x + 14, py + 11, 2, 1);
      } else {
        ctx.fillRect(x + 14, py - 1, 2, 1);
        ctx.fillRect(x + 15, py - 2, 1, 3);
        ctx.fillRect(x - 2, py + 11, 2, 1);
      }
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      const H = G.H;

      // Voda řeky
      ctx.fillStyle = "#2680b8";
      ctx.fillRect(0, 0, W, H);

      // Vlnky na hladině
      const off = Math.floor(G.scroll % 32);
      ctx.fillStyle = "#489fd4";
      for (let y = off - 32; y < H + 32; y += 16) {
        ctx.fillRect(26 + ((y * 7) % 70), y, 12, 1);
        ctx.fillRect(62 + ((y * 11) % 50), y + 8, 9, 1);
      }

      // Levý a pravý travnatý břeh s pískem
      ctx.fillStyle = "#dfca96";
      ctx.fillRect(BANK_W - 2, 0, 3, H);
      ctx.fillRect(W - BANK_W - 1, 0, 3, H);
      ctx.fillStyle = "#46853f";
      ctx.fillRect(0, 0, BANK_W - 1, H);
      ctx.fillRect(W - BANK_W + 1, 0, BANK_W, H);

      for (let y = off - 32; y < H + 32; y += 32) {
        ctx.fillStyle = "#2e5e29";
        ctx.fillRect(2, y + 4, 8, 8);
        ctx.fillRect(W - 10, y + 18, 8, 8);
      }

      // Při přiražení ke břehu ukážeme na pravém břehu loučku pro stan
      if (G.phase === "docking" || G.phase === "won") {
        ctx.fillStyle = "#e8d5a5";
        ctx.fillRect(W - BANK_W - 6, G.PY - 16, 10, 32);
      }

      for (const e of G.entities) drawEntity(e);
      drawKayakWithCouple();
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const G = gameRef.current;
    if (G.phase !== "playing") return;
    if ((e.target as HTMLElement).closest("a,button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      startClientX: e.clientX,
      startX: G.targetKx,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const G = gameRef.current;
    const d = dragRef.current;
    const canvas = canvasRef.current;
    if (!d || !canvas || d.id !== e.pointerId || G.phase !== "playing") return;
    const scale = W / Math.max(1, canvas.getBoundingClientRect().width);
    let next = d.startX + (e.clientX - d.startClientX) * scale * 1.18;
    if (next < MIN_X || next > MAX_X) {
      next = clamp(next, MIN_X, MAX_X);
      d.startClientX = e.clientX;
      d.startX = next;
    }
    G.targetKx = next;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id === e.pointerId) dragRef.current = null;
  };

  const startGame = (endlessMode = false) => {
    const G = gameRef.current;
    dragRef.current = null;
    G.entities = [];
    G.parts = 0;
    G.elapsed = 0;
    G.endless = endlessMode;
    G.kx = W / 2;
    G.targetKx = W / 2;
    G.dockT = 0;
    G.spawnObsT = 0.65;
    G.spawnPartT = 1.4;
    G.lastPartX = W / 2;
    G.phase = "playing";
    setIsEndless(endlessMode);
    setParts(0);
    setPhase("playing");
  };

  const handleDevSkip = () => {
    const G = gameRef.current;
    if (G.phase === "intro" || G.phase === "gameover") {
      startGame(false);
      return;
    }
    if (G.phase === "playing") {
      dragRef.current = null;
      G.endless = false;
      setIsEndless(false);
      G.parts = GOAL;
      G.entities = [];
      G.dockT = 0;
      G.phase = "docking";
      setParts(GOAL);
      setPhase("docking");
      return;
    }
    if (G.phase === "docking") {
      G.phase = "won";
      setPhase("won");
    }
  };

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
          style={{ imageRendering: "pixelated", objectFit: "cover" }}
        />

        <GameTopBar
          month={month}
          icon="🛶"
          stat={isEndless ? `⛺ ${parts}` : `⛺ ${parts}/${GOAL}`}
          progress={
            phase !== "intro" && !isEndless
              ? Math.min(1, parts / GOAL)
              : undefined
          }
          progressColor="#45b854"
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Naše srpnová voda 🛶"
            bullets={[
              "⛺ Museli jsme se vrátit, protože jsme cestou ztratili všechny díly našeho TEMU stanu!",
              "🏕️ Díly jasně svítí a jsou po celé řece, snaž se je všechny sesbírat",
              "🛶 Vedeš nás prstem tam, kam máme pádlovat",
              "🌊 Vyhýbej se kamenům, větvím a plovoucím kládám",
            ]}
            startLabel="Odrážíme od břehu!"
            onStart={() => startGame(false)}
            showEndless={canPlayEndless}
            onStartEndless={() => startGame(true)}
            endlessBestText={`Rekord: ${endlessBest}`}
          />
        )}

        {phase === "gameover" && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText={
              isEndless
                ? `Skóre: ${parts} dílů • Rekord: ${endlessBest}`
                : `Posbírali jsme: ${parts}/${GOAL} dílů`
            }
            title="Cvakli jsme se! 🌊🛶"
            subtitle="Pomůžu ti zpátky nahoru a zkusíme to znova"
            onRetry={() => startGame(isEndless)}
          />
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText="Všech 50 dílů máme na břehu! ⛺"
            visual={<GreenTentWinCanvas />}
            title="a můžeme se jít vyspat do našeho temu stanu 🏕️"
            subtitle="Možná bysme mohli koupit lepší, aby se příště nerozsypal "
            onRetry={() => startGame(false)}
          />
        )}
      </div>
    </main>
  );
}
