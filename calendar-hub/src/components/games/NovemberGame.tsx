"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  clamp01,
  clientToCanvas,
  pxDisc,
} from "@/components/games/shared/pixelArt";
import {
  DevSkipButton,
  GameEndOverlay,
  GameIntroCard,
  GameTopBar,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   LISTOPAD – Montáž naší nové postele (pixel art podle public/calendar/11.jpg)
   - Věrně kopíruje rám postele z horní fotky 11.jpg v podkroví:
     světlá dřevěná prkenná podlaha, krémově béžové čalouněné zadní i přední
     čelo se svislým prošíváním a bočnice s tmavě šedočerným vnitřkem!
   - 4 dotykové fáze:
     1. Přetáhnout a zacvaknout 4 díly rámu postele na místo (zadní čelo,
        levá bočnice, pravá bočnice, přední čelo).
     2. Aku vrtačkou dotáhnout 4 rohové šrouby do zelené zóny momentu (nepřetáhnout!).
     3. Vyskládat dřevěné laťky roštu (přejetím prstu shora dolů).
     4. Položit bílou matraci a uhladit šedivé povlečení (peřinu a polštáře)!
   ===================================================================== */

const W = 160;

type Phase =
  | "intro"
  | "frame"
  | "screws"
  | "slats"
  | "bedding"
  | "won";

type FramePartId = "headboard" | "leftRail" | "rightRail" | "footboard";

interface FramePiece {
  id: FramePartId;
  label: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  w: number;
  h: number;
  placed: boolean;
}

// Hotová postel v šedivém povlečení pro výherní kartičku
function FinishedBedWinCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 112;
    c.height = 104;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;

    // Bílé podkrovní stěny + světlá borovicová podlaha z 11.jpg
    g.fillStyle = "#ece9e2";
    g.fillRect(0, 0, 112, 34);
    g.fillStyle = "#d9b384";
    g.fillRect(0, 34, 112, 70);
    g.fillStyle = "#c29968";
    for (let y = 40; y < 104; y += 8) {
      g.fillRect(0, y, 112, 1);
    }

    // Stín pod postelí
    g.fillStyle = "rgba(25,15,8,0.28)";
    g.fillRect(16, 88, 82, 6);

    // 1. Vysoké krémové zadní čelo se svislým prošíváním (z 11.jpg)
    g.fillStyle = "#21160f";
    g.fillRect(17, 10, 78, 28);
    g.fillStyle = "#e8dcc8";
    g.fillRect(18, 11, 76, 26);
    g.fillStyle = "#cbbba2";
    for (let x = 24; x < 92; x += 6) {
      g.fillRect(x, 11, 1, 26);
    }

    // 2. Bočnice a bílá matrace
    g.fillStyle = "#21160f";
    g.fillRect(17, 36, 78, 52);
    g.fillStyle = "#dfd2bc";
    g.fillRect(18, 37, 4, 50);
    g.fillRect(90, 37, 4, 50);
    // Bílá matrace
    g.fillStyle = "#faf9f5";
    g.fillRect(22, 35, 68, 46);

    // 3. Dva šedivé polštáře
    [26, 58].forEach((px) => {
      g.fillStyle = "#5c626e";
      g.fillRect(px - 1, 35, 28, 13);
      g.fillStyle = "#9198a6";
      g.fillRect(px, 36, 26, 11);
      g.fillStyle = "#a9b0bf";
      g.fillRect(px + 2, 37, 22, 4);
    });

    // 4. Šedivé povlečení (peřina s přehybem)
    g.fillStyle = "#4c515c";
    g.fillRect(21, 48, 70, 34);
    g.fillStyle = "#7d8491";
    g.fillRect(22, 49, 68, 32);
    // Světlejší horní ohrnutý lem šedivé peřiny
    g.fillStyle = "#9da4b3";
    g.fillRect(22, 49, 68, 6);
    g.fillStyle = "#686f7d";
    g.fillRect(28, 63, 56, 1);
    g.fillRect(32, 72, 48, 1);

    // 5. Přední prošívané krémové čelo postele (z 11.jpg!)
    g.fillStyle = "#21160f";
    g.fillRect(16, 79, 80, 12);
    g.fillStyle = "#e8dcc8";
    g.fillRect(17, 80, 78, 10);
    g.fillStyle = "#f5ece0";
    g.fillRect(17, 80, 78, 2);
    g.fillStyle = "#cbbba2";
    for (let x = 23; x < 92; x += 6) {
      g.fillRect(x, 80, 1, 10);
    }
  }, []);

  return (
    <canvas
      ref={ref}
      aria-label="Naše smontovaná postel v šedivém povlečení"
      className="h-[156px] w-[168px] border-2 border-[#211109] shadow-[4px_4px_0_#1a0d06]"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

export default function NovemberGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [screwIdxUI, setScrewIdxUI] = useState(0);
  const [screwMsg, setScrewMsg] = useState(
    "Podrž aku vrtačku a pusť ji v zeleném poli, ať nám postel drží!"
  );
  const [slatsUI, setSlatsUI] = useState(0);
  const [beddingStepUI, setBeddingStepUI] = useState<"mattress" | "smooth">(
    "mattress"
  );

  const stateRef = useRef({
    H: 300,
    t: 0,
    phase: "intro" as Phase,
    pieces: [] as FramePiece[],
    draggingPiece: null as { id: FramePartId; pointerId: number; dx: number; dy: number } | null,
    screwDone: 0, // 0..4 rohy
    torque: 0, // 0..1 (0.68..0.92 zelená zóna, >=1 přetaženo)
    drilling: false,
    slatsCount: 0, // 0..8 latěk
    hasMattress: false,
    duvetSmooth: 0, // 0..1 stažení šedivého povlečení shora dolů
    lastDragY: null as number | null,
  });

  const createFramePieces = (H: number): FramePiece[] => {
    const bedTop = Math.round(H * 0.24);
    const bedLeft = 34;
    const bedW = 92;
    const bedH = 106;
    const dockY = H - 68;

    return [
      {
        id: "headboard",
        label: "Zadní čelo",
        x: 16,
        y: dockY - 12,
        targetX: bedLeft,
        targetY: bedTop,
        w: bedW,
        h: 22,
        placed: false,
      },
      {
        id: "leftRail",
        label: "Levá bočnice",
        x: 20,
        y: dockY + 14,
        targetX: bedLeft,
        targetY: bedTop + 22,
        w: 10,
        h: bedH - 34,
        placed: false,
      },
      {
        id: "rightRail",
        label: "Pravá bočnice",
        x: 130,
        y: dockY + 14,
        targetX: bedLeft + bedW - 10,
        targetY: bedTop + 22,
        w: 10,
        h: bedH - 34,
        placed: false,
      },
      {
        id: "footboard",
        label: "Přední čelo",
        x: 52,
        y: dockY + 16,
        targetX: bedLeft,
        targetY: bedTop + bedH - 12,
        w: bedW,
        h: 12,
        placed: false,
      },
    ];
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S = stateRef.current;
    S.pieces = createFramePieces(S.H);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        255,
        Math.min(405, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      if (S.H !== H) {
        S.H = H;
        if (S.phase === "intro") {
          S.pieces = createFramePieces(H);
        }
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const update = (dt: number) => {
      S.t += dt;

      if (S.phase === "screws" && S.drilling) {
        S.torque += dt * 0.72;
        if (S.torque >= 1) {
          // Přetažený šroub -> klepne a vrátí moment na 0, aby to zkusila trefit přesně
          S.torque = 0;
          S.drilling = false;
          setScrewMsg("Přetáhla jsi šroub, lásko! Pusť vrtačku v zeleném poli 🔧");
          playSfx("bad");
          triggerHaptic(55);
        }
      }
    };

    const drawAtticRoom = () => {
      const H = S.H;
      // Bílá zkosená podkrovní stěna nahoře (jako na 11.jpg)
      ctx.fillStyle = "#ece9e1";
      ctx.fillRect(0, 0, W, 64);
      ctx.fillStyle = "#dcd7cc";
      ctx.fillRect(0, 62, W, 2);

      // Světlá prkenná borovicová podlaha v podkroví
      ctx.fillStyle = "#d9b484";
      ctx.fillRect(0, 64, W, H - 64);
      ctx.fillStyle = "#c29b6b";
      for (let y = 72; y < H; y += 11) {
        ctx.fillRect(0, y, W, 1);
      }
      // Drobné suky ve dřevě podlahy
      ctx.fillStyle = "#ab8354";
      ctx.fillRect(22, 88, 3, 2);
      ctx.fillRect(134, 115, 3, 2);
      ctx.fillRect(18, 178, 3, 2);
    };

    const drawPieceShape = (p: FramePiece, x: number, y: number) => {
      ctx.fillStyle = "#1f140d";
      ctx.fillRect(Math.round(x - 1), Math.round(y - 1), p.w + 2, p.h + 2);

      if (p.id === "headboard" || p.id === "footboard") {
        // Krémově béžové čelo se svislým prošíváním (přesně podle 11.jpg!)
        ctx.fillStyle = "#e8dcc8";
        ctx.fillRect(Math.round(x), Math.round(y), p.w, p.h);
        ctx.fillStyle = "#f5ede0";
        ctx.fillRect(Math.round(x), Math.round(y), p.w, 2);
        ctx.fillStyle = "#c7b69d";
        for (let sx = 6; sx < p.w - 3; sx += 7) {
          ctx.fillRect(Math.round(x + sx), Math.round(y), 1, p.h);
        }
      } else {
        // Bočnice s krémovým vnějškem a tmavě černošedou vnitřní látkou (z 11.jpg!)
        const isLeft = p.id === "leftRail";
        ctx.fillStyle = "#e4d7c1";
        ctx.fillRect(Math.round(x), Math.round(y), p.w, p.h);
        ctx.fillStyle = "#2b2d33";
        ctx.fillRect(
          Math.round(isLeft ? x + 5 : x),
          Math.round(y),
          5,
          p.h
        );
      }
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      const H = S.H;
      drawAtticRoom();

      const bedTop = Math.round(H * 0.24);
      const bedLeft = 34;
      const bedW = 92;
      const bedH = 106;

      // Čárkovaný obrys kam patří díly rámu
      if (S.phase === "frame" || S.phase === "intro") {
        ctx.fillStyle = "rgba(70, 45, 25, 0.25)";
        ctx.fillRect(bedLeft, bedTop, bedW, bedH);
        ctx.fillStyle = "#fff8eb";
        ctx.fillRect(bedLeft + 10, bedTop + 22, bedW - 20, bedH - 34);

        // Vykreslení ještě neumístěných a umístěných dílů rámu
        for (const p of S.pieces) {
          if (!p.placed) {
            ctx.fillStyle = "rgba(90, 160, 80, 0.28)";
            ctx.fillRect(p.targetX, p.targetY, p.w, p.h);
          }
        }
        for (const p of S.pieces) {
          const px = p.placed ? p.targetX : p.x;
          const py = p.placed ? p.targetY : p.y;
          drawPieceShape(p, px, py);
        }
        return;
      }

      // Od fáze 2 dál už celý rám stojí na místě
      // Vnitřní podlaha pod postelí
      ctx.fillStyle = "#cfa878";
      ctx.fillRect(bedLeft + 10, bedTop + 22, bedW - 20, bedH - 34);

      // Laťkový dřevěný rošt (fáze 3 a 4)
      const slatsToDraw = S.phase === "bedding" ? 8 : S.slatsCount;
      for (let i = 0; i < slatsToDraw; i++) {
        const sy = bedTop + 25 + i * 9;
        ctx.fillStyle = "#5c3b1e";
        ctx.fillRect(bedLeft + 9, sy - 1, bedW - 18, 6);
        ctx.fillStyle = "#efd19e";
        ctx.fillRect(bedLeft + 10, sy, bedW - 20, 4);
      }

      // Vykreslení 4 dílů rámu okolo
      for (const p of S.pieces) {
        drawPieceShape(p, p.targetX, p.targetY);
      }

      // 4 kovové rohové spoje & šrouby
      const corners = [
        [bedLeft + 10, bedTop + 22],
        [bedLeft + bedW - 14, bedTop + 22],
        [bedLeft + 10, bedTop + bedH - 16],
        [bedLeft + bedW - 14, bedTop + bedH - 16],
      ];
      corners.forEach(([cx, cy], idx) => {
        const bolted = S.phase !== "screws" || idx < S.screwDone;
        ctx.fillStyle = bolted ? "#5be068" : idx === S.screwDone ? "#ffd23f" : "#8b929e";
        ctx.fillRect(cx, cy, 4, 4);
        if (S.phase === "screws" && idx === S.screwDone) {
          // Zvýrazněný aktivní šroub + malá aku vrtačka z fotky 11.jpg!
          pxDisc(ctx, cx + 2, cy + 2, 6, "rgba(255, 215, 64, 0.35)");
          ctx.fillStyle = "#1d63b8";
          ctx.fillRect(cx + 6, cy - 3, 12, 7);
          ctx.fillStyle = "#181a20";
          ctx.fillRect(cx + 12, cy + 4, 5, 7);
          ctx.fillStyle = "#c8d0db";
          ctx.fillRect(cx + 2, cy, 4, 2);
        }
      });

      // Ukazatel utahovacího momentu vrtačky ve fázi 2
      if (S.phase === "screws") {
        const bx = 26;
        const by = bedTop - 16;
        const bw = W - 52;
        ctx.fillStyle = "#1a100a";
        ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
        ctx.fillStyle = "#d9c27e";
        ctx.fillRect(bx, by, Math.round(bw * 0.66), 6);
        ctx.fillStyle = "#4ac458";
        ctx.fillRect(
          bx + Math.round(bw * 0.66),
          by,
          Math.round(bw * 0.26),
          6
        );
        ctx.fillStyle = "#d93b3b";
        ctx.fillRect(
          bx + Math.round(bw * 0.92),
          by,
          bw - Math.round(bw * 0.92),
          6
        );
        const mx = bx + Math.round(clamp01(S.torque) * (bw - 2));
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(mx, by - 2, 2, 10);
      }

      // Fáze 4: Bílá matrace + šedivé polštáře a stahování šedivého povlečení!
      if (S.phase === "bedding" && S.hasMattress) {
        const mx = bedLeft + 8;
        const my = bedTop + 20;
        const mw = bedW - 16;
        const mh = bedH - 31;

        // Bílá matrace
        ctx.fillStyle = "#241b16";
        ctx.fillRect(mx - 1, my - 1, mw + 2, mh + 2);
        ctx.fillStyle = "#fbfaf7";
        ctx.fillRect(mx, my, mw, mh);

        // Dva šedivé polštáře nahoře u čela
        [mx + 5, mx + mw - 35].forEach((px) => {
          ctx.fillStyle = "#555b66";
          ctx.fillRect(px - 1, my + 3, 31, 14);
          ctx.fillStyle = "#9198a6";
          ctx.fillRect(px, my + 4, 29, 12);
          ctx.fillStyle = "#abb2c2";
          ctx.fillRect(px + 2, my + 5, 25, 4);
        });

        // Šedivá peřina (šedivé povlečení), kterou hráčka uhlazuje shora dolů
        const minDuvetH = 16;
        const maxDuvetH = mh - 18;
        const curDuvetH = Math.round(
          minDuvetH + S.duvetSmooth * (maxDuvetH - minDuvetH)
        );
        const dy = my + 18;

        ctx.fillStyle = "#484d57";
        ctx.fillRect(mx - 1, dy - 1, mw + 2, curDuvetH + 2);
        ctx.fillStyle = "#7c8391";
        ctx.fillRect(mx, dy, mw, curDuvetH);
        // Světle šedý ohrnutý lem peřiny
        ctx.fillStyle = "#a1a8b8";
        ctx.fillRect(mx, dy, mw, 6);

        // Záhyby pokud ještě není úplně uhlazená
        if (S.duvetSmooth < 0.95) {
          ctx.fillStyle = "#5c6270";
          ctx.fillRect(mx + 6, dy + Math.round(curDuvetH * 0.55), mw - 12, 2);
        }

        // Překreslit přední krémové prošívané čelo přes spodní hranu matrace
        const foot = S.pieces.find((p) => p.id === "footboard");
        if (foot) drawPieceShape(foot, foot.targetX, foot.targetY);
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
    if (!canvas) return;
    if ((e.target as HTMLElement).closest("a,button")) return;

    const pt = clientToCanvas(canvas, e.clientX, e.clientY);

    if (S.phase === "frame") {
      // Najít díl rámu pod prstem (odzadu)
      for (let i = S.pieces.length - 1; i >= 0; i--) {
        const p = S.pieces[i];
        if (p.placed) continue;
        if (
          pt.x >= p.x - 6 &&
          pt.x <= p.x + p.w + 6 &&
          pt.y >= p.y - 6 &&
          pt.y <= p.y + p.h + 6
        ) {
          e.currentTarget.setPointerCapture(e.pointerId);
          S.draggingPiece = {
            id: p.id,
            pointerId: e.pointerId,
            dx: pt.x - p.x,
            dy: pt.y - p.y,
          };
          playSfx("tap");
          return;
        }
      }
    } else if (S.phase === "slats") {
      e.currentTarget.setPointerCapture(e.pointerId);
      S.lastDragY = pt.y;
      addOneSlat();
    } else if (S.phase === "bedding" && S.hasMattress) {
      e.currentTarget.setPointerCapture(e.pointerId);
      S.lastDragY = pt.y;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = clientToCanvas(canvas, e.clientX, e.clientY);

    if (
      S.phase === "frame" &&
      S.draggingPiece &&
      S.draggingPiece.pointerId === e.pointerId
    ) {
      const piece = S.pieces.find((p) => p.id === S.draggingPiece!.id);
      if (!piece) return;
      piece.x = pt.x - S.draggingPiece.dx;
      piece.y = pt.y - S.draggingPiece.dy;

      // Automatické zacvaknutí při přiblížení na cílové místo
      if (
        Math.hypot(piece.x - piece.targetX, piece.y - piece.targetY) < 18
      ) {
        piece.placed = true;
        piece.x = piece.targetX;
        piece.y = piece.targetY;
        S.draggingPiece = null;
        playSfx("good");
        triggerHaptic(22);

        if (S.pieces.every((p) => p.placed)) {
          S.phase = "screws";
          S.screwDone = 0;
          S.torque = 0;
          setScrewIdxUI(0);
          setPhase("screws");
        }
      }
    } else if (S.phase === "slats" && S.lastDragY !== null) {
      if (Math.abs(pt.y - S.lastDragY) > 14) {
        S.lastDragY = pt.y;
        addOneSlat();
      }
    } else if (
      S.phase === "bedding" &&
      S.hasMattress &&
      S.lastDragY !== null
    ) {
      const dy = pt.y - S.lastDragY;
      if (dy > 0) {
        S.duvetSmooth = clamp01(S.duvetSmooth + dy * 0.015);
        if (S.duvetSmooth >= 1) {
          S.lastDragY = null;
          S.phase = "won";
          setPhase("won");
        }
      }
      S.lastDragY = pt.y;
    }
  };

  const handlePointerUp = () => {
    const S = stateRef.current;
    S.draggingPiece = null;
    S.lastDragY = null;
  };

  const releaseDrill = () => {
    const S = stateRef.current;
    if (S.phase !== "screws" || !S.drilling) return;
    S.drilling = false;

    if (S.torque >= 0.66 && S.torque <= 0.93) {
      S.screwDone += 1;
      S.torque = 0;
      setScrewIdxUI(S.screwDone);
      setScrewMsg(`Šroub ${S.screwDone}/4 drží! ✓`);
      playSfx("good");
      triggerHaptic(25);

      if (S.screwDone >= 4) {
        S.phase = "slats";
        S.slatsCount = 0;
        setSlatsUI(0);
        setPhase("slats");
      }
    } else {
      setScrewMsg("Ještě kousek přitáhni! Podrž vrtačku až do zeleného pole.");
      playSfx("tap");
    }
  };

  const addOneSlat = () => {
    const S = stateRef.current;
    if (S.phase !== "slats") return;
    S.slatsCount = Math.min(8, S.slatsCount + 1);
    setSlatsUI(S.slatsCount);
    playSfx("tap");
    triggerHaptic(12);
    if (S.slatsCount >= 8) {
      S.phase = "bedding";
      S.hasMattress = false;
      S.duvetSmooth = 0;
      setBeddingStepUI("mattress");
      setPhase("bedding");
      playSfx("good");
    }
  };

  const startGame = () => {
    const S = stateRef.current;
    S.pieces = createFramePieces(S.H);
    S.draggingPiece = null;
    S.screwDone = 0;
    S.torque = 0;
    S.drilling = false;
    S.slatsCount = 0;
    S.hasMattress = false;
    S.duvetSmooth = 0;
    S.phase = "frame";

    setScrewIdxUI(0);
    setScrewMsg("Podrž aku vrtačku a pusť ji v zeleném poli, ať nám postel drží!");
    setSlatsUI(0);
    setBeddingStepUI("mattress");
    setPhase("frame");
  };

  const handleDevSkip = () => {
    const S = stateRef.current;
    if (S.phase === "intro") {
      startGame();
      return;
    }
    if (S.phase === "frame") {
      S.pieces.forEach((p) => {
        p.placed = true;
        p.x = p.targetX;
        p.y = p.targetY;
      });
      S.draggingPiece = null;
      S.phase = "screws";
      S.screwDone = 0;
      S.torque = 0;
      setScrewIdxUI(0);
      setPhase("screws");
      return;
    }
    if (S.phase === "screws") {
      S.drilling = false;
      S.screwDone = 4;
      S.torque = 0;
      setScrewIdxUI(4);
      S.phase = "slats";
      S.slatsCount = 0;
      setSlatsUI(0);
      setPhase("slats");
      return;
    }
    if (S.phase === "slats") {
      S.slatsCount = 8;
      setSlatsUI(8);
      S.phase = "bedding";
      S.hasMattress = false;
      S.duvetSmooth = 0;
      setBeddingStepUI("mattress");
      setPhase("bedding");
      return;
    }
    if (S.phase === "bedding") {
      if (!S.hasMattress) {
        S.hasMattress = true;
        setBeddingStepUI("smooth");
      } else {
        S.duvetSmooth = 1;
        S.lastDragY = null;
        S.phase = "won";
        setPhase("won");
      }
    }
  };

  const stepLabel =
    phase === "frame"
      ? "1/4 Rám"
      : phase === "screws"
        ? `2/4 Šrouby (${screwIdxUI}/4)`
        : phase === "slats"
          ? `3/4 Rošt (${slatsUI}/8)`
          : phase === "bedding"
            ? "4/4 Povlečení"
            : "Hotovo";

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

        <GameTopBar month={month} icon="🛏️" stat={stepLabel} />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {phase === "frame" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-2.5 text-center text-xs font-semibold text-[#3d2516]">
              👆 Přetáhni prstem naše prošívaná čela i bočnice na vyznačené
              místo na podlaze!
            </div>
          </div>
        )}

        {phase === "screws" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                {screwMsg}
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  stateRef.current.drilling = true;
                }}
                onPointerUp={releaseDrill}
                onPointerCancel={releaseDrill}
                className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[46px] w-full items-center justify-center text-xs font-bold uppercase tracking-wider"
              >
                🔩 Drž aku vrtačku ({screwIdxUI + 1}. roh)
              </button>
            </div>
          </div>
        )}

        {phase === "slats" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                Přejížděj prstem po rámu (nebo klikej) a naskládej nám laťky roštu (
                {slatsUI}/8)
              </p>
              <button
                type="button"
                onClick={addOneSlat}
                className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[45px] w-full items-center justify-center text-xs font-bold uppercase tracking-wider"
              >
                🪵 Položit laťku roštu
              </button>
            </div>
          </div>
        )}

        {phase === "bedding" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              {beddingStepUI === "mattress" ? (
                <>
                  <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                    Rám i rošt drží parádně! Teď na něj spolu hodíme matraci.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      stateRef.current.hasMattress = true;
                      setBeddingStepUI("smooth");
                      playSfx("good");
                      triggerHaptic(25);
                    }}
                    className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[46px] w-full items-center justify-center text-xs font-bold uppercase tracking-wider"
                  >
                    🛏️ Hodit tam matraci a polštáře
                  </button>
                </>
              ) : (
                <p className="py-1 text-xs font-semibold text-[#3d2516]">
                  👇 Táhni prstem shora dolů přes postel a uhlaď{" "}
                  <b> povlečení</b>
                </p>
              )}
            </div>
          </div>
        )}

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Stavění postele 🛏️🔩"
            bullets={[
              "🧩 Nejdřív poskládáš rám postele.",
              "🔩 Aku vrtačkou dotáhneš všechny 4 rohy.",
              "🪵 Naskládáš do rámu dřevěné laťky roštu.",
              "🩶 Pak už jen matrace, povlečení, polštáře a je hotovo!",
            ]}
            startLabel="Jdeme montovat!"
            onStart={startGame}
          />
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText="Smontováno & povlečeno 🩶🛏️"
            visual={<FinishedBedWinCanvas />}
            title="Naše nová postel je hotová!"
            subtitle="Pevně smontováno, povlečeno do šedivé a můžeme se jít spolu zachumlat ♥"
            onRetry={startGame}
          />
        )}
      </div>
    </main>
  );
}
