"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  HEART_PAL,
  HEART_SPRITE,
   type Palette,
  clamp01,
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
   PROSINEC – Polka na věnečku (taneční kurz, vylepšená pixel-art animace!)
   - Pozadí: Živý, silně pixelizovaný taneční sál s teplými světly lustrů
     a neostrými siluetami tančících párů.
   - Popředí: 4směrová ručně kreslená pixel-art animace našeho páru,
     jak tě držím v náručí a v rytmu polky se točíme po parketu s vlajícími
     plesovými šaty, notičkami a jiskřičkami!
   - Výsledky:
     • 4.–20. místo: Prohra + Zkusit znovu
     • 3. místo: Výhra "Moment slávy!" + "jsme na podiu"
     • 2. nebo 1. místo: Výhra "lepší než já"
   ===================================================================== */

const W = 160;
const TOTAL_COUPLES = 20;
const FULL_DANCE_DURATION = 34;

type Phase = "intro" | "dancing" | "ended";

const POLKA_PAL: Palette = {
  k: "#0f0c16", // tmavý obrys
  s: "#f6cfae", // pleť
  d: "#e0b08d", // stín pleti
  m: "#cf556c", // úsměv
  B: "#5c341d", // Lukyho vlasy
  b: "#7d492b", // odlesk vlasů
  G: "#4d2a16", // Adélčiny dlouhé vlasy
  g: "#754326", // odlesk jejích vlasů
  e: "#181922", // brýle / oči
  l: "#cfe7fa", // odlesk brýlí
  S: "#191b26", // tmavý oblek
  u: "#282c3d", // odlesk saka
  W: "#f7f8fc", // bílá košile & střevíčky
  R: "#a82846", // vínové plesové šaty & motýlek
  r: "#d44266", // světlejší vrstva šatů
  p: "#f27999", // třpytivý lem šatů
  x: "#0b0c12", // lakýrky
};

// 4 ručně nakreslené 24×28 pixel-art fáze otočky polky (0°, 90°, 180°, 270°)
// Fáze 0: Čelně-pravá otočka (Luky vpředu s brýlemi a motýlkem, drží Adélku vpravo v náručí, sukně vlaje doprava)
const POLKA_FRAME_0 = [
  "..........kkkkk.........",
  ".........kGGGGgk........",
  "....kkkkkkGsssGgk.......",
  "...kbBBBBksdsmsGk.......",
  "..kbBBBBBBkGsssGk.......",
  "..kBsssssBkGGGGgk.......",
  "..kseleleskssRss........",
  "..ksssmsssksRrRsk.......",
  "...kssssskkRRRRRk.......",
  "..kSSWRWSSkRrrrRRkk.....",
  ".kSuSWRWSuSRrrrrrRRk....",
  ".kSSSWWWSSSRrrpprrRRk...",
  ".kSSSSSSSSdsRrrrrrrRRk..",
  "..kSSSSSSdsssRrrppprRRk.",
  "...kSSSSSSkkRRRRrrrrRRk.",
  "...kSSSSSSk.kRRRRRRRRk..",
  "...kSSSSSSk..kkkssskkk..",
  "....kSSkSSk.....kssWWk..",
  "....kSSkSSk......kkkk...",
  "....kSS.SSk.............",
  "...kSSk.kSSk............",
  "...kxxk.kxxk............",
  "...kkkk.kkkk............",
];

// Fáze 1: Boční švih (Adélka prolétá v jeho náručí vpředu, bohatá sukně šatů se točí doširoka!)
const POLKA_FRAME_1 = [
  "........kkkkkk..........",
  ".......kGGGGggk.........",
  "......kGGssssGgk........",
  ".....kGGsdsmsGGk........",
  "....kGGGsssssGGk........",
  "....kGGGkssskGGk........",
  "...kSSkssRRRssk.........",
  "...kSSssRRRRRssk........",
  "..kSSSSsRrrrRRsk........",
  "..kSSSSSRrrrrRRkk.......",
  "..kSSdsssRrrppRRRkk.....",
  "..kSSdsssRrrrrrrRRRk....",
  "...kSSSSRRRRppprrrRRk...",
  "...kSSSRRRRRrrrrrrrRk...",
  "....kSSkRRRRRpppppRRk...",
  "....kSSk.kkkkkkkkkkk....",
  "....kSSk...ksssk........",
  "....kSSk....kssWWk......",
  "...kSSSk.....kkkk.......",
  "...kxxk.................",
  "...kkkk.................",
  "........................",
  "........................",
];

// Fáze 2: Otočka zády (Luky zády v saku, Adélka se usmívá přes jeho levé rameno, sukně vlaje doleva)
const POLKA_FRAME_2 = [
  ".........kkkkk..........",
  "........kgGGGGk.........",
  ".......kgGsssGGkkkkkk...",
  ".......kGsmsdsGBBBBBbk..",
  ".......kGsssGGBBBBBBBk..",
  ".......kgGGGGkBBBBBBBk..",
  "........ssRssksBBBBBBk..",
  ".......ksRrRskkBBBBBk...",
  ".......kRRRRRkkSSSSSk...",
  ".....kkRRrrrRSSSSSSSSk..",
  "....kRRrrrrrRSSuSSSSuSk.",
  "...kRRrrpprrRSSSSSSSSSk.",
  "..kRRrrrrrrRsdSSSSSSSSk.",
  ".kRRrppprRsssdSSSSSSSk..",
  ".kRRrrrrRRRRkkSSSSSSk...",
  "..kRRRRRRRRk..kSSSSSSk..",
  "..kkkssskkk...kSSSSSSk..",
  "..kWWssk.......kSSkSSk..",
  "...kkkk........kSSkSSk..",
  "...............kSS.SSk..",
  "..............kSSk.kSSk.",
  "..............kxxk.kxxk.",
  "..............kkkk.kkkk.",
];

// Fáze 3: Druhý boční švih (Luky z profilu, zvedá ji vysoko při výskoku polky)
const POLKA_FRAME_3 = [
  "..........kkkkkk........",
  ".........kggGGGGk.......",
  "........kgGssssGGk......",
  "........kGGsmsdsGGk.....",
  ".......kBkGGssssGGGk....",
  "......kBBBkssskGGGGk....",
  "......kBssskRRRssk......",
  "......ksslsRRRRRssk.....",
  ".......ksssRRrrrRsk.....",
  "......kSSSSRrrrrRRkk....",
  ".....kRRppprRsssdSSk....",
  "....kRRRrrrrrrRsssdSk...",
  "...kRRrrrppprRRRRSSSk...",
  "...kRrrrrrrrRRRRRSSk....",
  "...kRRpppppRRRRRkSSk....",
  "....kkkkkkkkkkk.kSSk....",
  "........ksssk...kSSk....",
  "......kWWssk....kSSk....",
  ".......kkkk.....kSSSk...",
  ".................kxxk...",
  ".................kkkk...",
  "........................",
  "........................",
];

const NOTE_ROWS = [
  "..kkkk",
  "..kYYk",
  "..k..k",
  "kkk.kk",
  "kYkYk.",
  "kkk...",
];

interface BgSilhouette {
  baseX: number;
  y: number;
  phase: number;
  speed: number;
  dressCol: string;
  activeUntilRank: number;
}

interface DanceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: "spark" | "note" | "heart";
  col: string;
}

export default function DecemberGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [rankUI, setRankUI] = useState(TOTAL_COUPLES);
  const [meterUI, setMeterUI] = useState(76);
  const [finalRank, setFinalRank] = useState(TOTAL_COUPLES);

  const stateRef = useRef({
    H: 296,
    t: 0,
    phase: "intro" as Phase,
    elapsed: 0,
    meter: 0.76,
    rank: TOTAL_COUPLES,
    spinAngle: 0,
    orbitAngle: 0,
    tapBoostAnim: 0,
    silhouettes: [] as BgSilhouette[],
    particles: [] as DanceParticle[],
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S = stateRef.current;
    const heart = getSprite("dec-heart-v2", HEART_SPRITE, HEART_PAL);
    const noteSprite = getSprite("dec-note", NOTE_ROWS, {
      k: "#1a0f0a",
      Y: "#ffe074",
    });
    const polkaFrames = [
      getSprite("polka-f0", POLKA_FRAME_0, POLKA_PAL),
      getSprite("polka-f1", POLKA_FRAME_1, POLKA_PAL),
      getSprite("polka-f2", POLKA_FRAME_2, POLKA_PAL),
      getSprite("polka-f3", POLKA_FRAME_3, POLKA_PAL),
    ];

    const dressPalette = [
      "#4f3954",
      "#3c485e",
      "#5c3b42",
      "#3f5449",
      "#594836",
    ];
    S.silhouettes = Array.from({ length: 9 }, (_, i) => ({
      baseX: 16 + i * 16,
      y: 122 + (i % 3) * 8,
      phase: i * 1.1,
      speed: 1.4 + (i % 3) * 0.45,
      dressCol: dressPalette[i % dressPalette.length],
      activeUntilRank: 3 + i * 2,
    }));

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        245,
        Math.min(405, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      S.H = H;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onKey = (e: KeyboardEvent) => {
      if (
        (e.code === "Space" || e.key === "ArrowUp" || e.key === "Enter") &&
        !e.repeat &&
        S.phase === "dancing"
      ) {
        e.preventDefault();
        registerTap();
      }
    };
    window.addEventListener("keydown", onKey);

    const registerTap = () => {
      if (S.phase !== "dancing") return;
      const p = clamp01(S.elapsed / FULL_DANCE_DURATION);
      const gain = 0.088 - p * 0.032;
      S.meter = clamp01(S.meter + gain);
      S.tapBoostAnim = 1;

      const roll = Math.random();
      if (roll < 0.55) {
        S.particles.push({
          x: W / 2 + Math.sin(S.orbitAngle) * 16 + rand(-18, 18),
          y: Math.round(S.H * 0.58) + rand(-22, 6),
          vx: rand(-10, 10),
          vy: rand(-28, -14),
          life: 0.75,
          kind: roll < 0.16 ? "note" : roll < 0.28 ? "heart" : "spark",
          col: Math.random() < 0.5 ? "#ffe382" : "#ff85a2",
        });
      }
    };
    (S as typeof S & { tap?: () => void }).tap = registerTap;

    let uiAcc = 0;
    const update = (dt: number) => {
      S.t += dt;
      S.tapBoostAnim = Math.max(0, S.tapBoostAnim - dt * 4.5);

      if (S.phase === "dancing") {
        S.elapsed += dt;
        const p = clamp01(S.elapsed / FULL_DANCE_DURATION);

        const drainPerSec = 0.19 + Math.pow(p, 1.55) * 0.48;
        S.meter -= drainPerSec * dt;

        // Rychlost otáčení i kroužení po parketu plynule roste s tempem polky!
        const spinSpeed = 5.2 + p * 6.8 + S.tapBoostAnim * 2.2;
        S.spinAngle += spinSpeed * dt;
        S.orbitAngle += (1.7 + p * 1.9) * dt;

        const computedRank = Math.max(
          1,
          Math.ceil(TOTAL_COUPLES - p * (TOTAL_COUPLES - 0.15))
        );
        if (computedRank !== S.rank) {
          S.rank = computedRank;
          setRankUI(computedRank);
          if (computedRank <= 3) {
            playSfx("good");
            triggerHaptic(22);
          }
        }

        if (S.elapsed >= FULL_DANCE_DURATION) {
          S.rank = 1;
          S.phase = "ended";
          setRankUI(1);
          setFinalRank(1);
          setPhase("ended");
          return;
        }

        if (S.meter <= 0) {
          S.meter = 0;
          S.phase = "ended";
          setMeterUI(0);
          setFinalRank(S.rank);
          setPhase("ended");
          return;
        }

        uiAcc += dt;
        if (uiAcc >= 0.08) {
          uiAcc = 0;
          setMeterUI(Math.round(S.meter * 100));
        }
      } else {
        S.spinAngle += dt * 3.2;
        S.orbitAngle += dt * 0.9;
      }

      for (const pt of S.particles) {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
      }
      S.particles = S.particles.filter((pt) => pt.life > 0);
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      const H = S.H;
      const floorY = Math.round(H * 0.54);

      /* 1. Slavnostní sál s lustry a teplými bokeh světly */
      ctx.fillStyle = "#211524";
      ctx.fillRect(0, 0, W, floorY);
      ctx.fillStyle = "#2e1d30";
      ctx.fillRect(0, 26, W, floorY - 26);

      [18, 66, 114].forEach((wx) => {
        ctx.fillStyle = "#3b273b";
        ctx.fillRect(wx, 38, 28, floorY - 46);
        ctx.fillStyle = "#4d3347";
        ctx.fillRect(wx + 4, 42, 20, floorY - 54);
      });

      [34, 80, 126].forEach((lx, idx) => {
        const ly = 34 + (idx === 1 ? -4 : 2);
        const glow = 0.85 + 0.15 * Math.sin(S.t * 2.5 + idx);
        pxDisc(
          ctx,
          lx,
          ly,
          16,
          `rgba(255, 205, 120, ${(0.14 * glow).toFixed(2)})`
        );
        ctx.fillStyle = "#ffcf70";
        ctx.fillRect(lx - 6, ly - 2, 12, 4);
        ctx.fillStyle = "#fff4c2";
        ctx.fillRect(lx - 2, ly - 4, 4, 6);
      });

      /* 2. Parkety sálu */
      ctx.fillStyle = "#5c3822";
      ctx.fillRect(0, floorY, W, H - floorY);
      for (let y = floorY; y < H; y += 8) {
        ctx.fillStyle = (y / 8) % 2 === 0 ? "#6b4228" : "#54321d";
        ctx.fillRect(0, y, W, 4);
      }

      /* 3. Rozostřené siluety ostatních párů v pozadí */
      for (const sil of S.silhouettes) {
        if (S.phase === "dancing" && S.rank < sil.activeUntilRank) continue;
        const sx = Math.round(
          sil.baseX + Math.sin(S.t * sil.speed + sil.phase) * 9
        );
        const sy = Math.round(floorY - 8 + ((sil.phase * 5) % 14));
        const bob = Math.round(Math.abs(Math.sin(S.t * 4.5 + sil.phase)) * 2);

        ctx.fillStyle = "rgba(18, 10, 16, 0.35)";
        ctx.fillRect(sx - 4, sy + 12, 14, 3);
        ctx.fillStyle = "#241d2e";
        ctx.fillRect(sx - 3, sy - 6 - bob, 6, 18);
        ctx.fillStyle = "#7a5e54";
        ctx.fillRect(sx - 2, sy - 10 - bob, 4, 4);
        ctx.fillStyle = sil.dressCol;
        ctx.fillRect(sx + 2, sy - 4 - bob, 7, 15);
        ctx.fillStyle = "#85675c";
        ctx.fillRect(sx + 3, sy - 8 - bob, 4, 4);
      }

      /* 4. POPŘEDÍ: VYLEPŠENÝ TANEC POLKY PO PARKETU! */
      // Pár krouží v osmičce po parketu v kuželu teplého reflektoru
      const orbitX = Math.round(Math.sin(S.orbitAngle) * 18);
      const orbitY = Math.round(Math.sin(S.orbitAngle * 2) * 4);
      const cx = W / 2 + orbitX;
      const footY = Math.round(H * 0.72) + orbitY;

      // Dvojdobý poskok polky (hop-hop-výskok!)
      const beat = S.spinAngle * 1.35;
      const polkaHop = Math.round(
        Math.abs(Math.sin(beat)) * 4 +
          Math.max(0, Math.sin(beat * 0.5)) * 3 +
          S.tapBoostAnim * 2
      );
      // Když dochází síly (meter < 0.3), mírně klesáme a třeseme se
      const tiredDip =
        S.phase === "dancing" && S.meter < 0.3
          ? Math.round((0.3 - S.meter) * 18)
          : 0;
      const tiredShake =
        S.phase === "dancing" && S.meter < 0.25
          ? Math.round(Math.sin(S.t * 36))
          : 0;

      // Kužel teplého reflektoru sledující náš pár po parketu
      pxDisc(ctx, cx, footY - 2, 30, "rgba(255, 224, 156, 0.17)");

      // Stín na parketách (zmenšuje se při výskoku!)
      const shadowR = Math.max(10, 17 - Math.floor(polkaHop * 0.7));
      ctx.fillStyle = "rgba(16, 8, 5, 0.45)";
      ctx.fillRect(cx - shadowR, footY - 2, shadowR * 2, 5);

      // Výběr jednoho ze 4 směrů 360° otočky polky (vykreslený ve 2× pixel-art měřítku)
      const frameIdx =
        ((Math.floor((S.spinAngle / (Math.PI * 2)) * 4) % 4) + 4) % 4;
      const sprite = polkaFrames[frameIdx];
      const scale = 2;
      const drawW = sprite.width * scale;
      const drawH = sprite.height * scale;
      const drawX = Math.round(cx - drawW / 2 + tiredShake);
      const drawY = Math.round(footY - drawH - polkaHop + tiredDip);

      // Jemná vířící stopa sukně na parketu při rychlém točení
      ctx.fillStyle = "rgba(235, 110, 140, 0.22)";
      const trailOff = frameIdx === 0 ? 8 : frameIdx === 2 ? -8 : 0;
      ctx.fillRect(cx - 12 + trailOff, footY - 16 - polkaHop, 24, 5);

      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);

      // Kapka potu u Lukyho když ukazatel klesne pod 30 %!
      if (S.phase === "dancing" && S.meter < 0.32) {
        const dropBob = Math.floor(S.t * 8) % 3;
        ctx.fillStyle = "#8ce2ff";
        ctx.fillRect(cx - 15, drawY + 6 + dropBob, 2, 3);
      }

      // Jiskřičky, notičky a srdíčka kolem nás
      for (const pt of S.particles) {
        const px = Math.round(pt.x);
        const py = Math.round(pt.y);
        if (pt.kind === "heart") {
          ctx.drawImage(heart, px, py);
        } else if (pt.kind === "note") {
          ctx.drawImage(noteSprite, px, py);
        } else {
          ctx.fillStyle = pt.col;
          ctx.fillRect(px, py, 2, 2);
        }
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
    };
  }, []);

  const triggerPolkaTap = () => {
    const S = stateRef.current as typeof stateRef.current & {
      tap?: () => void;
    };
    S.tap?.();
    triggerHaptic(8);
  };

  const startGame = () => {
    const S = stateRef.current;
    S.elapsed = 0;
    S.meter = 0.78;
    S.rank = TOTAL_COUPLES;
    S.particles = [];
    S.phase = "dancing";
    setRankUI(TOTAL_COUPLES);
    setMeterUI(78);
    setFinalRank(TOTAL_COUPLES);
    setPhase("dancing");
  };

  const handleDevSkip = () => {
    const S = stateRef.current;
    if (S.phase === "intro" || (S.phase === "ended" && finalRank > 3)) {
      startGame();
      return;
    }
    if (S.phase === "dancing") {
      if (S.rank > 3) {
        S.elapsed = FULL_DANCE_DURATION * 0.9;
        S.meter = 0.85;
        S.rank = 3;
        setRankUI(3);
        setMeterUI(85);
      } else {
        S.elapsed = FULL_DANCE_DURATION;
        S.rank = 1;
        S.phase = "ended";
        setRankUI(1);
        setFinalRank(1);
        setPhase("ended");
      }
    }
  };

  const isPodiumWin = finalRank <= 3;

  return (
    <main className="wood-desk-bg fixed inset-0 flex justify-center overflow-hidden select-none">
      <div
        ref={wrapRef}
        onPointerDown={(e) => {
          if (phase !== "dancing") return;
          if ((e.target as HTMLElement).closest("a,button")) return;
          triggerPolkaTap();
        }}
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
          icon="💃"
          stat={`🏆 ${rankUI}. / ${TOTAL_COUPLES}`}
          progress={phase === "dancing" ? meterUI / 100 : undefined}
          progressColor={
            meterUI < 28 ? "#e03e3e" : meterUI < 55 ? "#e8a825" : "#4ec45a"
          }
        />

        <DevSkipButton
          onSkip={handleDevSkip}
          hidden={phase === "ended" && isPodiumWin}
        />

        {phase === "dancing" && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex justify-center px-3 pt-[env(safe-area-inset-top)]">
              <div className="border-2 border-[#211109] bg-[#2a1910]/90 px-3 py-1 text-center shadow-[2px_2px_0_#140a05]">
                <p className="font-pixel-title text-xs font-bold text-[#ffe394]">
                  {rankUI}. místo z {TOTAL_COUPLES} párů
                </p>
                <p className="text-[10px] font-medium text-[#f5dfc2]">
                  {meterUI < 30
                    ? "⚠ Lásko, dochází mi dech – KLIKNI RYCHLEJI!"
                    : rankUI <= 3
                      ? "🔥 Už jsme na bedně! Pojď, ještě chvilku!"
                      : "Klepej rychle oběma palci, ať tě udržím v náručí!"}
                </p>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 z-30 flex gap-2.5 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerPolkaTap();
                }}
                className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[56px] flex-1 items-center justify-center text-sm font-bold uppercase tracking-wider"
              >
                💃 Klepej!
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerPolkaTap();
                }}
                className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[56px] flex-1 items-center justify-center text-sm font-bold uppercase tracking-wider"
              >
                🕺 Točíme!
              </button>
            </div>
          </>
        )}

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Polka na věnečku 💃🕺"
            bullets={[
              "🤍 Tančíme polku na věnečku.",
              "👆 Rychle klepej oběma palci na tlačítka dole, ať mi nedojdou síly.",
              "⚡ Polka postupně zrychluje a ostatních 20 párů kolem nás jeden po druhém odpadává.",
              "🏆 Musíme to zvládnout aspoň na podium!",
            ]}
            startLabel="Jdeme na parket!"
            onStart={startGame}
          />
        )}

        {phase === "ended" && !isPodiumWin && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText={`Skončili jsme ${finalRank}. z ${TOTAL_COUPLES} párů`}
            title="Skoro jsme to udrželi, lásko! 💃"
            subtitle="Došly mi síly těsně pod pódiem – pojď, dáme ještě jeden tanec!"
            onRetry={startGame}
          />
        )}

        {phase === "ended" && finalRank === 3 && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText="3. místo z 20 párů 🥉"
            title="Moment slávy!"
            subtitle="jsme na podiu! ♥"
            onRetry={startGame}
          />
        )}

        {phase === "ended" && (finalRank === 1 || finalRank === 2) && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText={
              finalRank === 1
                ? "1. místo z 20 párů 🥇👑"
                : "2. místo z 20 párů 🥈"
            }
            title="Moment slávy!"
            subtitle={
              finalRank === 1
                ? "jsme na podiu! ♥"
                : "jsme na podiu! ♥"
            }
            onRetry={startGame}
          />
        )}
      </div>
    </main>
  );
}
