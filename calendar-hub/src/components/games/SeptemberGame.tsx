"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  clamp01,
  clientToCanvas,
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
   ZÁŘÍ – Smažení kuřecích stripsů na indukci (pixel art)
   - Cíl: Usmažit co nejvíc zlatavých kuřecích stripsů za 2 minuty (2:00).
   - Dřevěná kuchyňská linka + indukční deska se 4 plotýnkami (2×2).
   - Hráčka si sama volí, jestli smaží na 1 pánvi, nebo si přidá až 4 pánve!
   - Prostorová kontrola místa v pánvi: každá pánev má omezenou plochu a sloty
     podle velikosti stripsů. Když se další strips do zbývajícího místa pánve
     nevejde, položení se zamítne s jasnou vizuální odezvou ("Plná pánev!").
   - Stavy stripsů: syrový -> zlatavý/perfektní (vyndat = +1 bod!) -> spálený.
   - Konec po 2:00: celkový počet + rekord v localStorage + text:
                    "jdem si pustit outer banks?"
   ===================================================================== */

const W = 160;
const SHIFT_SECONDS = 120; // 2:00
const BEST_SCORE_KEY = "calendar-september-best-v1";
const PAN_MAX_SPACE = 100; // celková fyzická kapacita jedné pánve

type Phase = "intro" | "playing" | "done";

interface StripInPan {
  id: number;
  slotIdx: number; // 0, 1, 2 fyzická pozice uvnitř pánve
  sizeUnits: number; // 30..42 jednotek prostoru
  w: number;
  h: number;
  cook: number; // 0..0.52 raw, 0.52..0.88 golden, >=0.88 burnt
  cookRate: number;
}

interface BurnerPan {
  index: number;
  cx: number;
  cy: number;
  hasPan: boolean;
  strips: StripInPan[];
  rejectFlash: number;
}

interface DragStrip {
  pointerId: number;
  x: number;
  y: number;
  sizeUnits: number;
  w: number;
  h: number;
}

interface FloatToast {
  x: number;
  y: number;
  text: string;
  col: string;
  life: number;
}

function getBestStripsScore(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBestStripsScore(score: number): number {
  const prev = getBestStripsScore();
  const best = Math.max(prev, score);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(BEST_SCORE_KEY, String(best));
    } catch {
      // Ignorovat
    }
  }
  return best;
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

function makeRawStripSpec() {
  const variant = Math.floor(Math.random() * 3);
  if (variant === 0) return { sizeUnits: 30, w: 18, h: 6 };
  if (variant === 1) return { sizeUnits: 34, w: 21, h: 7 };
  return { sizeUnits: 40, w: 24, h: 7 };
}

export default function SeptemberGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [scoreUI, setScoreUI] = useState(0);
  const [bestUI, setBestUI] = useState(0);
  const [timeUI, setTimeUI] = useState(SHIFT_SECONDS);
  const [panCountUI, setPanCountUI] = useState(1);

  const stateRef = useRef({
    H: 296,
    t: 0,
    phase: "intro" as Phase,
    timeLeft: SHIFT_SECONDS,
    score: 0,
    nextId: 1,
    nextRaw: { sizeUnits: 32, w: 20, h: 7 },
    burners: [] as BurnerPan[],
    dragging: null as DragStrip | null,
    toasts: [] as FloatToast[],
  });

  const buildBurners = (H: number): BurnerPan[] => {
    const topY = Math.round(H * 0.34);
    const botY = Math.round(H * 0.56);
    return [
      { index: 0, cx: 48, cy: topY, hasPan: true, strips: [], rejectFlash: 0 },
      { index: 1, cx: 112, cy: topY, hasPan: false, strips: [], rejectFlash: 0 },
      { index: 2, cx: 48, cy: botY, hasPan: false, strips: [], rejectFlash: 0 },
      { index: 3, cx: 112, cy: botY, hasPan: false, strips: [], rejectFlash: 0 },
    ];
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBestUI(getBestStripsScore());

    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S = stateRef.current;
    S.burners = buildBurners(S.H);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        255,
        Math.min(400, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      if (S.H !== H) {
        S.H = H;
        const topY = Math.round(H * 0.34);
        const botY = Math.round(H * 0.56);
        if (S.burners.length === 4) {
          S.burners[0].cy = topY;
          S.burners[1].cy = topY;
          S.burners[2].cy = botY;
          S.burners[3].cy = botY;
        }
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let uiAcc = 0;
    const update = (dt: number) => {
      S.t += dt;

      if (S.phase === "playing") {
        S.timeLeft -= dt;
        if (S.timeLeft <= 0) {
          S.timeLeft = 0;
          S.dragging = null;
          S.phase = "done";
          const best = saveBestStripsScore(S.score);
          setBestUI(best);
          setTimeUI(0);
          setPhase("done");
          return;
        }

        for (const b of S.burners) {
          b.rejectFlash = Math.max(0, b.rejectFlash - dt * 2.8);
          if (!b.hasPan) continue;
          for (const st of b.strips) {
            st.cook = Math.min(1.15, st.cook + st.cookRate * dt);
          }
        }

        uiAcc += dt;
        if (uiAcc >= 0.2) {
          uiAcc = 0;
          setTimeUI(S.timeLeft);
        }
      }

      for (const tst of S.toasts) {
        tst.y -= 16 * dt;
        tst.life -= dt;
      }
      S.toasts = S.toasts.filter((tst) => tst.life > 0);
    };

    const drawStrip = (
      x: number,
      y: number,
      w: number,
      h: number,
      cook: number
    ) => {
      const isGolden = cook >= 0.52 && cook < 0.88;
      const isBurnt = cook >= 0.88;

      ctx.fillStyle = "#1c1008";
      ctx.fillRect(Math.round(x - w / 2 - 1), Math.round(y - h / 2 - 1), w + 2, h + 2);

      const mainCol = isBurnt
        ? "#2e1c14"
        : isGolden
          ? "#e89825"
          : "#f2dfc2";
      const hiCol = isBurnt
        ? "#4a2e20"
        : isGolden
          ? "#ffd15c"
          : "#fff5e6";

      ctx.fillStyle = mainCol;
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
      // Křupavá strouhanková textura
      ctx.fillStyle = hiCol;
      for (let px = Math.round(x - w / 2 + 2); px < Math.round(x + w / 2 - 2); px += 4) {
        ctx.fillRect(px, Math.round(y - h / 2 + 1), 2, 2);
      }

      // Zelený pixel indikátor "HOTOVO!" když je strips zlatavý
      if (isGolden) {
        ctx.fillStyle = "#4be35e";
        ctx.fillRect(Math.round(x + w / 2 - 2), Math.round(y - h / 2 - 2), 3, 3);
      } else if (isBurnt) {
        ctx.fillStyle = "rgba(35,30,30,0.75)";
        const puffOff = Math.round(Math.sin(S.t * 8 + x) * 2);
        ctx.fillRect(Math.round(x + puffOff), Math.round(y - h / 2 - 4), 2, 3);
      }
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      const H = S.H;

      // Dřevěná kuchyňská linka
      ctx.fillStyle = "#7d4e2d";
      ctx.fillRect(0, 0, W, H);
      for (let y = 12; y < H; y += 16) {
        ctx.fillStyle = "#693f22";
        ctx.fillRect(0, y, W, 1);
      }

      // Černá skleněná indukční varná deska se 4 plotýnkami
      const cookTop = Math.round(H * 0.2);
      const cookH = Math.round(H * 0.5);
      ctx.fillStyle = "#0e0f14";
      ctx.fillRect(10, cookTop - 2, W - 20, cookH + 4);
      ctx.fillStyle = "#1a1d26";
      ctx.fillRect(12, cookTop, W - 24, cookH);
      // Lesk skla indukce
      ctx.fillStyle = "#252a36";
      ctx.fillRect(14, cookTop + 2, W - 28, 2);

      // 4 plotýnky a pánve
      for (const b of S.burners) {
        if (!b.hasPan) {
          // Prázdná indukční plotýnka s křížkem a symbolem "+" pro přidání pánve
          pxDisc(ctx, b.cx, b.cy, 22, "#262a36");
          pxDisc(ctx, b.cx, b.cy, 20, "#1a1d26");
          ctx.fillStyle = "#4d556b";
          ctx.fillRect(b.cx - 4, b.cy - 1, 9, 2);
          ctx.fillRect(b.cx - 1, b.cy - 4, 2, 9);
          continue;
        }

        const shake =
          b.rejectFlash > 0 ? Math.round(Math.sin(S.t * 45) * 2) : 0;
        const px = b.cx + shake;
        const py = b.cy;

        // Rukojeť pánve do strany
        const handleDir = b.index % 2 === 0 ? -1 : 1;
        ctx.fillStyle = "#141418";
        ctx.fillRect(
          handleDir < 0 ? px - 36 : px + 22,
          py - 3,
          14,
          6
        );

        // Obrys pánve (červeně blikne, pokud se další strips nevejde!)
        pxDisc(
          ctx,
          px,
          py,
          26,
          b.rejectFlash > 0 ? "#ff4242" : "#111217"
        );
        pxDisc(ctx, px, py, 24, "#363b47");
        // Horký zlatavý olej uvnitř pánve
        pxDisc(ctx, px, py, 20, "#cf9125");

        // Bublinky oleje
        if (b.strips.length > 0) {
          for (let i = 0; i < 5; i++) {
            const bx = px - 12 + ((i * 9 + Math.floor(S.t * 12)) % 24);
            const by = py - 10 + ((i * 7) % 20);
            ctx.fillStyle = "#ffe694";
            ctx.fillRect(bx, by, 1, 1);
          }
        }

        // Ukazatel volného místa v pánvi (malá lišta pod pánví)
        const usedSpace = b.strips.reduce((acc, s) => acc + s.sizeUnits, 0);
        const capRatio = clamp01(usedSpace / PAN_MAX_SPACE);
        ctx.fillStyle = "#101217";
        ctx.fillRect(px - 16, py + 26, 32, 4);
        ctx.fillStyle = capRatio > 0.72 ? "#e05252" : "#5ac466";
        ctx.fillRect(px - 15, py + 27, Math.round(capRatio * 30), 2);

        // Vykreslení stripsů v pánvi (3 fyzické řádky/sloty: -9, 0, +9)
        for (const st of b.strips) {
          const sy = py + (st.slotIdx - 1) * 9;
          drawStrip(px, sy, st.w, st.h, st.cook);
        }
      }

      // Spodní miska obalených syrových kuřecích stripsů (odtud se táhne / kliká!)
      const bowlY = Math.round(H * 0.79);
      ctx.fillStyle = "#211109";
      ctx.fillRect(22, bowlY - 12, W - 44, 28);
      ctx.fillStyle = "#f5efe1";
      ctx.fillRect(24, bowlY - 10, W - 48, 24);
      ctx.fillStyle = "#e3d6bc";
      ctx.fillRect(27, bowlY - 7, W - 54, 18);

      // Syrové stripsy připravené v misce
      drawStrip(56, bowlY, 19, 6, 0);
      drawStrip(82, bowlY - 2, S.nextRaw.w, S.nextRaw.h, 0);
      drawStrip(106, bowlY + 1, 20, 6, 0);

      // Právě tažený syrový strips pod prstem
      if (S.dragging) {
        drawStrip(
          S.dragging.x,
          S.dragging.y,
          S.dragging.w,
          S.dragging.h,
          0
        );
      }

      // Plovoucí pixelové hlášky (+1 / Plná pánev!)
      for (const tst of S.toasts) {
        ctx.fillStyle = "#180d06";
        ctx.fillRect(Math.round(tst.x - 16), Math.round(tst.y - 4), 32, 8);
        ctx.fillStyle = tst.col;
        ctx.fillRect(Math.round(tst.x - 15), Math.round(tst.y - 3), 30, 6);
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

  const tryDropStripIntoPan = (
    pan: BurnerPan,
    spec: { sizeUnits: number; w: number; h: number }
  ) => {
    const S = stateRef.current;
    const usedSpace = pan.strips.reduce((acc, s) => acc + s.sizeUnits, 0);
    const freeSlot = [0, 1, 2].find(
      (idx) => !pan.strips.some((s) => s.slotIdx === idx)
    );

    // KONTROLA PROSTORU V PÁNVI: pokud se velikostí nevejde nebo není volný slot -> zamítnout!
    if (
      freeSlot === undefined ||
      usedSpace + spec.sizeUnits > PAN_MAX_SPACE
    ) {
      pan.rejectFlash = 1;
      S.toasts.push({
        x: pan.cx,
        y: pan.cy - 18,
        text: "PLNÁ!",
        col: "#ff5454",
        life: 0.65,
      });
      playSfx("bad");
      triggerHaptic(45);
      return false;
    }

    pan.strips.push({
      id: S.nextId++,
      slotIdx: freeSlot,
      sizeUnits: spec.sizeUnits,
      w: spec.w,
      h: spec.h,
      cook: 0,
      cookRate: rand(0.11, 0.145),
    });
    S.nextRaw = makeRawStripSpec();
    playSfx("tap");
    triggerHaptic(12);
    return true;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const canvas = canvasRef.current;
    if (S.phase !== "playing" || !canvas) return;
    if ((e.target as HTMLElement).closest("a,button")) return;

    const pt = clientToCanvas(canvas, e.clientX, e.clientY);
    const bowlY = Math.round(S.H * 0.79);

    // 1) Kliknutí / tažení ze spodní misky syrových stripsů
    if (pt.y >= bowlY - 18 && pt.y <= bowlY + 22) {
      e.currentTarget.setPointerCapture(e.pointerId);
      S.dragging = {
        pointerId: e.pointerId,
        x: pt.x,
        y: pt.y,
        ...S.nextRaw,
      };
      return;
    }

    // 2) Kliknutí na plotýnku / pánev
    for (const b of S.burners) {
      const dist = Math.hypot(pt.x - b.cx, pt.y - b.cy);
      if (dist <= 27) {
        if (!b.hasPan) {
          // Přidání nové pánve na prázdnou plotýnku!
          S.burners = S.burners.map((item) =>
            item.index === b.index ? { ...item, hasPan: true } : item
          );
          setPanCountUI(S.burners.filter((x) => x.hasPan).length);
          playSfx("good");
          triggerHaptic(20);
          return;
        }

        // Zkontrolovat, jestli v pánvi leží hotový (zlatavý) nebo spálený strips k vyndání
        const clickedSlot = b.strips.find(
          (st) => Math.abs(pt.y - (b.cy + (st.slotIdx - 1) * 9)) <= 6
        );
        const readyOrBurnt =
          clickedSlot && clickedSlot.cook >= 0.52
            ? clickedSlot
            : b.strips.find((st) => st.cook >= 0.52 && st.cook < 0.88) ??
              b.strips.find((st) => st.cook >= 0.88);

        if (readyOrBurnt) {
          S.burners = S.burners.map((item) =>
            item.index === b.index
              ? {
                  ...item,
                  strips: item.strips.filter((st) => st.id !== readyOrBurnt.id),
                }
              : item
          );
          if (readyOrBurnt.cook >= 0.52 && readyOrBurnt.cook < 0.88) {
            S.score += 1;
            setScoreUI(S.score);
            S.toasts.push({
              x: b.cx,
              y: b.cy - 16,
              text: "+1",
              col: "#5be36b",
              life: 0.55,
            });
            playSfx("good");
            triggerHaptic(15);
          } else {
            // Vyhození spáleného stripsu uvolní místo v pánvi
            playSfx("bad");
            triggerHaptic(30);
          }
        } else {
          // Rychlé vhození syrového stripsu klepnutím přímo na pánev (s kontrolou kapacity!)
          tryDropStripIntoPan(b, S.nextRaw);
        }
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const canvas = canvasRef.current;
    if (!S.dragging || S.dragging.pointerId !== e.pointerId || !canvas) return;
    const pt = clientToCanvas(canvas, e.clientX, e.clientY);
    S.dragging.x = pt.x;
    S.dragging.y = pt.y;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    if (!S.dragging || S.dragging.pointerId !== e.pointerId) return;
    const drop = S.dragging;
    S.dragging = null;

    for (const b of S.burners) {
      if (b.hasPan && Math.hypot(drop.x - b.cx, drop.y - b.cy) <= 28) {
        tryDropStripIntoPan(b, drop);
        break;
      }
    }
  };

  const addAnotherPan = () => {
    const S = stateRef.current;
    const empty = S.burners.find((b) => !b.hasPan);
    if (!empty) return;
    S.burners = S.burners.map((item) =>
      item.index === empty.index ? { ...item, hasPan: true } : item
    );
    setPanCountUI(S.burners.filter((x) => x.hasPan).length);
    playSfx("good");
    triggerHaptic(20);
  };

  const startGame = () => {
    const S = stateRef.current;
    S.timeLeft = SHIFT_SECONDS;
    S.score = 0;
    S.dragging = null;
    S.toasts = [];
    S.nextRaw = makeRawStripSpec();
    S.burners = buildBurners(S.H);
    S.phase = "playing";
    setScoreUI(0);
    setTimeUI(SHIFT_SECONDS);
    setPanCountUI(1);
    setPhase("playing");
  };

  const handleDevSkip = () => {
    const S = stateRef.current;
    if (S.phase === "intro") {
      startGame();
      return;
    }
    if (S.phase === "playing") {
      S.timeLeft = 0;
      S.dragging = null;
      S.phase = "done";
      const best = saveBestStripsScore(S.score);
      setBestUI(best);
      setTimeUI(0);
      setPhase("done");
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
          style={{ imageRendering: "pixelated", objectFit: "contain" }}
        />

        <GameTopBar
          month={month}
          icon="🍗"
          stat={`🍗 ${scoreUI} • ${formatMMSS(timeUI)}`}
          progress={
            phase === "playing" ? 1 - timeUI / SHIFT_SECONDS : undefined
          }
          progressColor="#e89825"
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "done"} />

        {/* Spodní lišta pro přidání pánve během smažení */}
        {phase === "playing" && (
          <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
            <span className="pixel-paper px-2.5 py-1.5 text-[11px] font-semibold text-[#3d2516]">
              Táhni strips z misky (nebo klepni na pánev). Zlatavý = šup s ním ven!
            </span>
            {panCountUI < 4 && (
              <button
                type="button"
                onClick={addAnotherPan}
                className="pixel-btn-play font-pixel-title touch-manipulation shrink-0 px-2.5 py-2 text-[10px] font-bold uppercase"
              >
                + Pánev ({panCountUI}/4)
              </button>
            )}
          </div>
        )}

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Naše kuřecí stripsy 🍗"
            bullets={[
              "🍗 Jdeme si udělat naše oblíbený stripsy!",
              "⏱️ Máš 2 minuty na to jich udělat co nejvíc",
              "🍳 Začínáš s 1 pánví, ale na indukci si můžeš rozpálit klidně všechny 4 najednou.",
              "📏 Hlídej si místo v pánvi – když je plná, další strips už se tam nevejde",
              "✨ Jakmile strips zezlátne (zelená tečka), klepni na něj a vyndej ho dřív, než se spálí",
            ]}
            startLabel="Rozpálit indukci!"
            onStart={startGame}
          />
        )}

        {phase === "done" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText={`Zlatavé stripsy: ${scoreUI} ks • Tvůj rekord: ${bestUI} ks 🏆`}
            title="jdem si pustit outer banks?"
            subtitle={`mhmmmm ♥`}
            onRetry={startGame}
          />
        )}
      </div>
    </main>
  );
}
