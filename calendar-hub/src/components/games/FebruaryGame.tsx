"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { MonthData } from "@/data/months";
import { unlockAchievement } from "@/lib/achievements";

/* =====================================================================
   ÚNOR – Hanácká vodka, džus & otisk rukou na černé plátno (pixel art)
   1. Scéna (pokoj z pravé horní fotky): Na bílém stole stojí sklenička,
      džus Happy Day a Hanácká vodka. Hráč nejdřív nalije vodku (od minima
      25 % až po limit 3/4 skleničky = 75 %), pak dolije džus a vypije to.
   2. Scéna (ptačí perspektiva z prostřední fotky): Slunečnicový ubrus,
      okolo štětce a tuby s barvou, uprostřed černé plátno s modrým otiskem
      ruky a nápisem A+L. Fialová ruka se motá podle toho, kolik vodky jsme
      si nalili – musíme ji otisknout přesně na modrou ruku.
   3. Výhra: Zarámované pixel-art plátno s naším společným otiskem a vzkazem.
   ===================================================================== */

const W = 160;
const MIN_VODKA = 0.25; // povinné minimum, aby to nebylo moc lehké
const MAX_VODKA = 0.75; // limit ve 3/4 skleničky
const FULL_GLASS = 0.96;
const HIT_RADIUS = 7.2; // tolerance přesného překrytí dlaní v logických px

type Phase =
  | "intro"
  | "vodka"
  | "juice"
  | "drinking"
  | "painting"
  | "miss"
  | "stamped"
  | "won";

type Palette = Record<string, string>;

// 28×26 pixel-art otevřená dlaň s prsty (P = barva, H = světlejší vrstva, D = kresba dlaně)
const HAND_ROWS = [
  "............PPP.............",
  "............PHP.............",
  ".......PPP..PHP..PPP........",
  ".......PHP..PHP..PHP........",
  ".......PHP..PHP..PHP........",
  ".......PHP..PHP..PHP...PPP..",
  ".......PHP..PHP..PHP...PHP..",
  ".......PHP..PHP..PHP...PHP..",
  ".......PPP..PPP..PPP...PHP..",
  "........PP..PPP..PP....PHP..",
  "........PPP.PPP.PPP...PPP...",
  "........PPPPPPPPPPP...PPP...",
  "..PPP...PPPPPHHPPPPPPPPP....",
  ".PPHP...PPPPHHHHPPPPPPPP....",
  ".PPHPP..PPPHHHHHHPPPPPPP....",
  "..PPHPP.PPPHHDDDHHPPPPPP....",
  "...PPHPPPPPHDDDDDHPPPPP.....",
  "....PPHPPPPHDDDDDHPPPPP.....",
  ".....PPPPPPPHHHHHPPPPPP.....",
  "......PPPPPPPHHHPPPPPP......",
  "......PPPPPPPPPPPPPPPP......",
  ".......PPPPPPPPPPPPPP.......",
  ".......PPPPPHHHHPPPPP.......",
  "........PPPPPPPPPPPP........",
  ".........PPPPPPPPPP.........",
  "..........PPPPPPPP..........",
];

const BLUE_HAND_PAL: Palette = {
  P: "#1b63db",
  H: "#3b86ff",
  D: "#1347a3",
};

const PURPLE_HOVER_PAL: Palette = {
  P: "#a435eb",
  H: "#cf6eff",
  D: "#7b1fb8",
};

const PURPLE_STAMP_PAL: Palette = {
  P: "#9c2be3",
  H: "#c65cff",
  D: "#e0489d", // teplejší růžovo-fialový střed tam, kde se dlaně spojí
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => clamp(v, 0, 1);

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

function makeHandSprite(pal: Palette): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = HAND_ROWS[0].length;
  c.height = HAND_ROWS.length;
  const g = c.getContext("2d")!;
  HAND_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

// Předkreslený slunečnicový ubrus s tubami barev a štětcem (podle prostřední fotky z února)
function buildSunflowerTablecloth(H: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  // Krémově bílý podklad ubrusu s jemnou tkaninou
  g.fillStyle = "#f5f0df";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#ece4ce";
  for (let y = 0; y < H; y += 4) {
    for (let x = (y / 4) % 2 === 0 ? 0 : 2; x < W; x += 4) {
      g.fillRect(x, y, 1, 1);
    }
  }

  // Kreslení jedné pixel-art slunečnice s lístky
  const drawSunflower = (cx: number, cy: number, r: number) => {
    // Zelené lístky pod květem
    g.fillStyle = "#4d8a3a";
    g.fillRect(cx - r - 3, cy - 2, 4, 4);
    g.fillRect(cx + r, cy + 1, 4, 3);
    g.fillRect(cx - 2, cy + r, 4, 4);
    g.fillStyle = "#366827";
    g.fillRect(cx - r - 2, cy - 1, 2, 2);
    g.fillRect(cx + r + 1, cy + 2, 2, 2);

    // Žluté okvětní lístky slunečnice
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const px = Math.round(cx + Math.cos(ang) * (r - 0.5));
      const py = Math.round(cy + Math.sin(ang) * (r - 0.5));
      g.fillStyle = a % 2 === 0 ? "#f5c227" : "#e3a419";
      g.fillRect(px - 2, py - 2, 4, 4);
    }
    g.fillStyle = "#ffd54a";
    for (let dy = -(r - 1); dy <= r - 1; dy++) {
      for (let dx = -(r - 1); dx <= r - 1; dx++) {
        if (dx * dx + dy * dy <= (r - 1) * (r - 1)) {
          g.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }

    // Tmavě hnědý střed slunečnice
    const cr = Math.max(2, Math.round(r * 0.48));
    for (let dy = -cr; dy <= cr; dy++) {
      for (let dx = -cr; dx <= cr; dx++) {
        if (dx * dx + dy * dy <= cr * cr) {
          g.fillStyle = (dx + dy) % 2 === 0 ? "#4a2711" : "#6b3c1c";
          g.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
  };

  // Rozmístění slunečnic po celém ubrusu
  for (let row = 0; row < Math.ceil(H / 26) + 1; row++) {
    for (let col = 0; col < 7; col++) {
      const sx = col * 26 + (row % 2 === 0 ? 6 : 19) + ((row * 7 + col * 3) % 5) - 2;
      const sy = row * 25 + ((col * 11 + row * 5) % 6) - 2;
      drawSunflower(sx, sy, (row + col) % 3 === 0 ? 6 : 7);
    }
  }

  // Papírový ubrousek dole vlevo s malou šmouhou od barvy
  const nx = 14;
  const ny = H - 84;
  g.fillStyle = "rgba(35,25,15,0.18)";
  g.fillRect(nx + 2, ny + 2, 34, 24);
  g.fillStyle = "#d9d2c2";
  g.fillRect(nx - 1, ny - 1, 34, 24);
  g.fillStyle = "#fcfaf2";
  g.fillRect(nx, ny, 32, 22);
  g.fillStyle = "#efeada";
  g.fillRect(nx + 3, ny + 3, 26, 1);
  g.fillRect(nx + 3, ny + 18, 20, 1);
  // Šmouhy fialové a modré barvy na ubrousku
  g.fillStyle = "#9c2be3";
  g.fillRect(nx + 8, ny + 8, 5, 3);
  g.fillRect(nx + 12, ny + 10, 3, 2);
  g.fillStyle = "#1b63db";
  g.fillRect(nx + 20, ny + 12, 4, 3);

  // Dlouhý tenký dřevěný štětec nahoře (jako na fotce)
  const by = 40;
  g.fillStyle = "rgba(30,18,10,0.28)";
  g.fillRect(22, by + 2, 76, 2);
  g.fillStyle = "#7a3b1e";
  g.fillRect(20, by, 62, 2);
  g.fillStyle = "#9c522d";
  g.fillRect(20, by, 62, 1);
  // Kovová objímka + štětiny od fialové barvy
  g.fillStyle = "#c4ccd6";
  g.fillRect(82, by, 6, 2);
  g.fillStyle = "#2b2420";
  g.fillRect(88, by, 6, 2);
  g.fillStyle = "#a435eb";
  g.fillRect(91, by, 4, 2);

  // Tuba modré akrylové barvy vpravo nahoře
  const tx = 114;
  const ty = 46;
  g.fillStyle = "rgba(25,18,10,0.25)";
  g.fillRect(tx + 2, ty + 2, 32, 11);
  g.fillStyle = "#262322";
  g.fillRect(tx - 1, ty - 1, 32, 11);
  g.fillStyle = "#f2efe9";
  g.fillRect(tx, ty, 26, 9);
  g.fillStyle = "#1b63db";
  g.fillRect(tx + 6, ty + 1, 14, 7);
  g.fillStyle = "#ffffff";
  g.fillRect(tx + 26, ty + 2, 5, 5);

  // Tuba fialové barvy vpravo dole
  const t2x = 118;
  const t2y = H - 78;
  g.fillStyle = "rgba(25,18,10,0.25)";
  g.fillRect(t2x + 2, t2y + 2, 30, 10);
  g.fillStyle = "#262322";
  g.fillRect(t2x - 1, t2y - 1, 30, 10);
  g.fillStyle = "#f2efe9";
  g.fillRect(t2x, t2y, 24, 8);
  g.fillStyle = "#9c2be3";
  g.fillRect(t2x + 5, t2y + 1, 13, 6);
  g.fillStyle = "#ffffff";
  g.fillRect(t2x + 24, t2y + 2, 5, 4);

  return c;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  life: number;
  max: number;
}

interface FebState {
  H: number;
  t: number;
  phase: Phase;
  vodka: number; // 0 .. 0.75
  juice: number; // 0 .. (0.96 - vodka)
  pouringVodka: boolean;
  pouringJuice: boolean;
  vodkaTilt: number;
  juiceTilt: number;
  drinkT: number;
  // Scéna 2 – malování rukou
  anchorX: number;
  anchorY: number;
  handX: number;
  handY: number;
  handAngle: number;
  ghostX: number;
  ghostY: number;
  stampX: number;
  stampY: number;
  stampT: number;
  sparks: Spark[];
}

export default function FebruaryGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const winCanvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<FebState | null>(null);
  const dragRef = useRef<{
    id: number;
    startClientX: number;
    startClientY: number;
    startAnchorX: number;
    startAnchorY: number;
  } | null>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [vodkaPct, setVodkaPct] = useState(0);
  const [canFinishVodka, setCanFinishVodka] = useState(false);
  const [hitCap, setHitCap] = useState(false);

  // Vykreslení výsledného pixel-art obrazu na winning screenu
  useEffect(() => {
    if (phase !== "won") return;
    const c = winCanvasRef.current;
    const S = stateRef.current;
    if (!c || !S) return;
    c.width = 96;
    c.height = 96;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;

    const blueHand = makeHandSprite(BLUE_HAND_PAL);
    const purpleStamp = makeHandSprite(PURPLE_STAMP_PAL);

    // Dřevěný pixel rámeček kolem plátna
    g.fillStyle = "#211109";
    g.fillRect(0, 0, 96, 96);
    g.fillStyle = "#8f5b34";
    g.fillRect(2, 2, 92, 92);
    g.fillStyle = "#c88d55";
    g.fillRect(2, 2, 92, 2);
    g.fillRect(2, 2, 2, 92);
    g.fillStyle = "#211109";
    g.fillRect(6, 6, 84, 84);

    // Černé plátno uvnitř
    g.fillStyle = "#14151d";
    g.fillRect(8, 8, 80, 80);
    g.fillStyle = "#1b1d28";
    for (let y = 10; y < 86; y += 4) {
      g.fillRect(8, y, 80, 1);
    }

    // Jeho větší modrý otisk dlaně
    const bw = 38;
    const bh = 35;
    const bx = Math.round(48 - bw / 2 - 1);
    const by = Math.round(48 - bh / 2 - 1);
    g.drawImage(blueHand, bx, by, bw, bh);

    // Tvůj fialový otisk přesně tam, kam jsi ho trefila
    const pw = 30;
    const ph = 28;
    const targetCx = 48;
    const targetCy = 49;
    const dx = clamp(S.stampX - W / 2, -7, 7);
    const dy = clamp(S.stampY - Math.round(S.H * 0.46), -7, 7);
    g.drawImage(
      purpleStamp,
      Math.round(targetCx + dx - pw / 2),
      Math.round(targetCy + dy - ph / 2),
      pw,
      ph
    );

    // Ručně malovaný bílý podpis "A+L" v pravém dolním rohu černého plátna (jako na fotce)
    g.fillStyle = "#f2f4f8";
    // A
    g.fillRect(69, 77, 1, 5);
    g.fillRect(70, 76, 2, 1);
    g.fillRect(72, 77, 1, 5);
    g.fillRect(70, 79, 2, 1);
    // +
    g.fillRect(75, 78, 1, 3);
    g.fillRect(74, 79, 3, 1);
    // L
    g.fillRect(79, 76, 1, 6);
    g.fillRect(80, 81, 3, 1);
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S: FebState = {
      H: 290,
      t: 0,
      phase: "intro",
      vodka: 0,
      juice: 0,
      pouringVodka: false,
      pouringJuice: false,
      vodkaTilt: 0,
      juiceTilt: 0,
      drinkT: 0,
      anchorX: W / 2 + 22,
      anchorY: 150,
      handX: W / 2 + 22,
      handY: 150,
      handAngle: 0,
      ghostX: W / 2 + 22,
      ghostY: 150,
      stampX: W / 2,
      stampY: 135,
      stampT: 0,
      sparks: [],
    };
    stateRef.current = S;

    const blueHand = makeHandSprite(BLUE_HAND_PAL);
    const purpleHover = makeHandSprite(PURPLE_HOVER_PAL);
    const purpleStamp = makeHandSprite(PURPLE_STAMP_PAL);
    let tablecloth = buildSunflowerTablecloth(S.H);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(240, Math.min(400, Math.round((W * rect.height) / rect.width)));
      canvas.width = W;
      canvas.height = H;
      if (S.H !== H) {
        S.H = H;
        tablecloth = buildSunflowerTablecloth(H);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && S.phase === "painting") {
        e.preventDefault();
        attemptStamp();
      }
    };
    window.addEventListener("keydown", onKey);

    const vibrate = (ms: number) => {
      try {
        if ("vibrate" in navigator) navigator.vibrate(ms);
      } catch {
        // Ignorovat
      }
    };

    const attemptStamp = () => {
      if (S.phase !== "painting") return;
      const targetX = W / 2;
      const targetY = Math.round(S.H * 0.46) + 1;
      const dist = Math.hypot(S.handX - targetX, S.handY - targetY);

      S.stampX = S.handX;
      S.stampY = S.handY;
      S.stampT = 0;

      if (dist <= HIT_RADIUS) {
        S.phase = "stamped";
        setPhase("stamped");
        unlockAchievement(month.slug);
        vibrate(45);
        for (let i = 0; i < 22; i++) {
          S.sparks.push({
            x: S.stampX + (Math.random() - 0.5) * 20,
            y: S.stampY + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 55,
            vy: -15 - Math.random() * 45,
            col: i % 3 === 0 ? "#ff6ba8" : i % 2 === 0 ? "#c65cff" : "#4f93ff",
            life: 1.1 + Math.random() * 0.6,
            max: 1.7,
          });
        }
      } else {
        S.phase = "miss";
        setPhase("miss");
        vibrate(80);
      }
    };

    // Uložíme funkci na window ref objektu pro tlačítko "Otisknout ruku!"
    (S as FebState & { attemptStamp?: () => void }).attemptStamp = attemptStamp;

    /* ----- UPDATE ----- */
    let uiSyncAcc = 0;
    const update = (dt: number) => {
      S.t += dt;

      if (S.phase === "vodka") {
        const wantTilt = S.pouringVodka && S.vodka < MAX_VODKA ? 1 : 0;
        S.vodkaTilt += (wantTilt - S.vodkaTilt) * Math.min(1, dt * 11);

        if (S.pouringVodka && S.vodkaTilt > 0.62 && S.vodka < MAX_VODKA) {
          S.vodka = Math.min(MAX_VODKA, S.vodka + 0.22 * dt);
          if (S.vodka >= MAX_VODKA) {
            S.pouringVodka = false;
            setHitCap(true);
            vibrate(25);
          }
          uiSyncAcc += dt;
          if (uiSyncAcc > 0.05 || S.vodka >= MAX_VODKA) {
            uiSyncAcc = 0;
            setVodkaPct(Math.round(S.vodka * 100));
            setCanFinishVodka(S.vodka >= MIN_VODKA);
          }
        }
      } else {
        S.vodkaTilt += (0 - S.vodkaTilt) * Math.min(1, dt * 10);
      }

      if (S.phase === "juice") {
        const maxJuice = FULL_GLASS - S.vodka;
        const wantTilt = S.pouringJuice && S.juice < maxJuice ? 1 : 0;
        S.juiceTilt += (wantTilt - S.juiceTilt) * Math.min(1, dt * 11);

        if (S.pouringJuice && S.juiceTilt > 0.62 && S.juice < maxJuice) {
          S.juice = Math.min(maxJuice, S.juice + 0.34 * dt);
          if (S.juice >= maxJuice - 0.005) {
            S.juice = maxJuice;
            S.pouringJuice = false;
            S.drinkT = 0;
            S.phase = "drinking";
            setPhase("drinking");
            vibrate(25);
          }
        }
      } else {
        S.juiceTilt += (0 - S.juiceTilt) * Math.min(1, dt * 10);
      }

      if (S.phase === "drinking") {
        S.drinkT += dt;
        if (S.drinkT >= 2.7) {
          const cy = Math.round(S.H * 0.46);
          S.anchorX = W / 2 + 22;
          S.anchorY = cy + 20;
          S.handX = S.anchorX;
          S.handY = S.anchorY;
          S.ghostX = S.anchorX;
          S.ghostY = S.anchorY;
          S.phase = "painting";
          setPhase("painting");
        }
      }

      if (S.phase === "painting") {
        const drunk = clamp01((S.vodka - MIN_VODKA) / (MAX_VODKA - MIN_VODKA));
        const ampX = 16 + drunk * 25;
        const ampY = 13 + drunk * 22;
        const w1 = 1.95 + drunk * 1.85;
        const w2 = 2.65 + drunk * 2.35;
        const w3 = 3.75 + drunk * 3.15;
        const jerk = 3.5 + drunk * 10.5;

        const wx =
          Math.sin(S.t * w1) * ampX * 0.72 + Math.cos(S.t * w3) * jerk;
        const wy =
          Math.cos(S.t * w2) * ampY * 0.72 +
          Math.sin(S.t * (w3 * 0.83) + 1.1) * (jerk * 0.9);

        S.handX = clamp(S.anchorX + wx, 14, W - 14);
        S.handY = clamp(S.anchorY + wy, 36, S.H - 54);
        S.handAngle =
          Math.sin(S.t * (1.7 + drunk * 2.1)) * (0.08 + drunk * 0.23);

        // Dvojité vidění (duch ruky) při silnější dávce vodky
        S.ghostX += (S.handX - S.ghostX) * Math.min(1, dt * 6.5);
        S.ghostY += (S.handY - S.ghostY) * Math.min(1, dt * 6.5);
      }

      if (S.phase === "stamped") {
        S.stampT += dt;
        if (S.stampT >= 1.25) {
          S.phase = "won";
          setPhase("won");
        }
      }

      for (const sp of S.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 65 * dt;
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((sp) => sp.life > 0);
    };

    /* ----- KRESLENÍ SCÉNY 1: POKOJ Z PRAVÉ HORNÍ FOTKY ÚNORA ----- */
    const drawRoomDrinkScene = () => {
      const H = S.H;
      const tableBackY = Math.round(H * 0.56);
      const tableFrontY = Math.round(H * 0.73);

      // 1. Levá část: světlý průchod do pokoje s bílou komodou
      ctx.fillStyle = "#d5c7b4";
      ctx.fillRect(0, 0, 44, tableBackY);
      ctx.fillStyle = "#e6dfd3";
      ctx.fillRect(4, 18, 36, tableBackY - 18);
      // Horní skříňka
      ctx.fillStyle = "#f2eee6";
      ctx.fillRect(6, 22, 24, 30);
      ctx.fillStyle = "#b8b0a2";
      ctx.fillRect(6, 52, 24, 2);
      ctx.fillRect(25, 34, 2, 7);
      // Bílá komoda se šuplíky
      const drY = tableBackY - 38;
      ctx.fillStyle = "#ece7de";
      ctx.fillRect(6, drY, 30, 36);
      ctx.fillStyle = "#c4bcb0";
      ctx.fillRect(6, drY, 30, 2);
      ctx.fillRect(8, drY + 11, 26, 1);
      ctx.fillRect(8, drY + 22, 26, 1);
      ctx.fillStyle = "#8c877e";
      ctx.fillRect(18, drY + 6, 5, 1);
      ctx.fillRect(18, drY + 16, 5, 1);
      // Drobnosti a rámeček na komodě
      ctx.fillStyle = "#d66b7a";
      ctx.fillRect(12, drY - 7, 7, 7);
      ctx.fillStyle = "#fff8ee";
      ctx.fillRect(13, drY - 6, 5, 5);
      ctx.fillStyle = "#5ba4cf";
      ctx.fillRect(23, drY - 5, 5, 5);

      // 2. Střední béžový sloup s černým plátnem A+L (přesně jako na fotce)
      ctx.fillStyle = "#c4b29d";
      ctx.fillRect(44, 0, 56, tableBackY);
      ctx.fillStyle = "#a69581";
      ctx.fillRect(44, 0, 2, tableBackY);
      ctx.fillRect(98, 0, 2, tableBackY);

      // Pověšené černé plátno s modrým otiskem na zdi
      ctx.fillStyle = "#161820";
      ctx.fillRect(65, 38, 22, 24);
      ctx.fillStyle = "#1c4fa8";
      ctx.fillRect(72, 45, 7, 9);
      ctx.fillRect(71, 42, 2, 4);
      ctx.fillRect(74, 41, 2, 4);
      ctx.fillRect(77, 42, 2, 4);
      ctx.fillStyle = "#d8dce6";
      ctx.fillRect(82, 58, 3, 1);

      // Růžová dárková taška vykukující za džusem
      ctx.fillStyle = "#e06d8c";
      ctx.fillRect(68, tableBackY - 22, 16, 24);
      ctx.fillStyle = "#c24e6e";
      for (let py = tableBackY - 20; py < tableBackY; py += 4) {
        ctx.fillRect(70, py, 2, 2);
        ctx.fillRect(76, py + 2, 2, 2);
      }

      // 3. Pravá část: tyrkysově modrý pokoj s koláží fotek, postelí a mikrofonem
      ctx.fillStyle = "#157cad";
      ctx.fillRect(100, 0, 60, tableBackY);
      ctx.fillStyle = "#116791";
      ctx.fillRect(100, 0, 3, tableBackY);

      // Plakát / koláž fotek nahoře na modré zdi
      ctx.fillStyle = "#232530";
      ctx.fillRect(116, 26, 24, 17);
      const collageCols = ["#e8b598", "#f3e2c6", "#7cb5d9", "#d97575", "#c8a4d9", "#e6c875"];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = collageCols[(r * 4 + c) % collageCols.length];
          ctx.fillRect(118 + c * 5, 28 + r * 5, 4, 4);
        }
      }

      // Postel se světlou peřinou
      ctx.fillStyle = "#b7c7c4";
      ctx.fillRect(103, tableBackY - 16, 48, 16);
      ctx.fillStyle = "#9ab0ac";
      ctx.fillRect(103, tableBackY - 9, 48, 9);
      ctx.fillStyle = "#d5e0de";
      ctx.fillRect(126, tableBackY - 20, 20, 6);

      // Černý mikrofon na rameni úplně vpravo
      ctx.fillStyle = "#1b1d24";
      ctx.fillRect(149, 46, 11, 22);
      ctx.fillStyle = "#2d303b";
      ctx.fillRect(150, 49, 9, 14);
      ctx.fillStyle = "#14151a";
      ctx.fillRect(153, 68, 3, 24);
      pxLine(ctx, 154, 82, 160, 92, "#14151a");

      // 4. Bílý stůl v popředí
      ctx.fillStyle = "#ebe6dc";
      ctx.fillRect(0, tableBackY, W, tableFrontY - tableBackY);
      ctx.fillStyle = "#f7f3eb";
      ctx.fillRect(0, tableBackY, W, 2);
      // Přední hrana bílého stolu
      ctx.fillStyle = "#cdc7bc";
      ctx.fillRect(0, tableFrontY, W, 6);
      ctx.fillStyle = "#9c958a";
      ctx.fillRect(0, tableFrontY + 6, W, 1);
      // Tmavý prostor pod stolem
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(0, tableFrontY + 7, W, H - (tableFrontY + 7));

      // Malá zelená krabička vlevo na stole (detail z fotky)
      const bx = 17;
      const by = tableBackY - 8;
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      ctx.fillRect(bx + 1, by + 16, 10, 2);
      ctx.fillStyle = "#4d6b5d";
      ctx.fillRect(bx, by, 9, 16);
      ctx.fillStyle = "#6c8f7e";
      ctx.fillRect(bx + 1, by + 1, 7, 5);
      ctx.fillStyle = "#e8ecea";
      ctx.fillRect(bx + 2, by + 8, 5, 6);

      // Pozice skleničky, džusu a Hanácké vodky na stole
      const glassX = 46;
      const glassBot = tableFrontY - 4;
      const glassW = 20;
      const glassH = 38;
      const glassTop = glassBot - glassH;

      // Vykreslení krabice džusu Happy Day (stojící nebo nakloněná při nalévání)
      const drawJuiceCarton = () => {
        const restX = 83;
        const restY = tableFrontY - 12 - 44;
        const pourX = glassX + 24;
        const pourY = glassTop - 20;
        const t = S.juiceTilt;
        const cx = restX + (pourX - restX) * t;
        const cy = restY + (pourY - restY) * t;
        const ang = -t * 1.18;

        if (t < 0.1) {
          ctx.fillStyle = "rgba(0,0,0,0.16)";
          ctx.fillRect(restX + 2, restY + 44, 21, 3);
        }

        ctx.save();
        ctx.translate(Math.round(cx + 10), Math.round(cy + 22));
        ctx.rotate(ang);
        ctx.translate(-10, -22);

        // Obrys krabice
        ctx.fillStyle = "#1c261c";
        ctx.fillRect(-1, 2, 22, 43);
        // Zelená horní polovina (Happy Day)
        ctx.fillStyle = "#1f6130";
        ctx.fillRect(0, 3, 20, 22);
        ctx.fillStyle = "#2b7a3e";
        ctx.fillRect(0, 3, 4, 22);
        // Červeno-žluté logo Rauch + bílý nápis happy day
        ctx.fillStyle = "#d63838";
        ctx.fillRect(6, 6, 8, 4);
        ctx.fillStyle = "#f2c94c";
        ctx.fillRect(7, 7, 6, 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(4, 12, 12, 2);
        ctx.fillRect(6, 16, 8, 2);

        // Oranžovo-broskvová spodní polovina s ovocem
        ctx.fillStyle = "#f28b24";
        ctx.fillRect(0, 25, 20, 19);
        ctx.fillStyle = "#ffba42";
        ctx.fillRect(3, 27, 9, 10);
        ctx.fillStyle = "#e04f2e";
        ctx.fillRect(9, 30, 8, 9);

        // Horní zkosení + hnědé víčko
        ctx.fillStyle = "#2e7d41";
        ctx.fillRect(1, 1, 18, 2);
        ctx.fillStyle = "#6e3b1e";
        ctx.fillRect(3, -2, 5, 3);

        ctx.restore();

        // Proud džusu do skleničky
        if (S.phase === "juice" && S.pouringJuice && t > 0.62) {
          const sx = glassX + 10;
          const streamTop = glassTop - 8;
          ctx.fillStyle = "#ff961f";
          ctx.fillRect(sx, streamTop, 3, glassH - 4);
          ctx.fillStyle = "#ffd05b";
          const splash = Math.floor(S.t * 18) % 4;
          ctx.fillRect(sx + 1, streamTop + splash * 4, 1, 18);
        }
      };

      // Vykreslení láhve Hanácké vodky (stojící nebo nakloněná při nalévání)
      const drawVodkaBottle = () => {
        const restX = 115;
        const restY = tableFrontY - 11 - 52;
        const pourX = glassX + 25;
        const pourY = glassTop - 22;
        const t = S.vodkaTilt;
        const cx = restX + (pourX - restX) * t;
        const cy = restY + (pourY - restY) * t;
        const ang = -t * 1.24;

        if (t < 0.1) {
          ctx.fillStyle = "rgba(0,0,0,0.16)";
          ctx.fillRect(restX + 2, restY + 52, 16, 3);
        }

        ctx.save();
        ctx.translate(Math.round(cx + 8), Math.round(cy + 26));
        ctx.rotate(ang);
        ctx.translate(-8, -26);

        // Stříbrný uzávěr a modrý proužek na hrdle (Hanácká)
        ctx.fillStyle = "#8d99a6";
        ctx.fillRect(5, 0, 6, 4);
        ctx.fillStyle = "#d9e2ec";
        ctx.fillRect(6, 0, 2, 4);
        ctx.fillStyle = "#1b5699";
        ctx.fillRect(5, 4, 6, 5);
        // Skleněné hrdlo
        ctx.fillStyle = "rgba(220, 238, 248, 0.82)";
        ctx.fillRect(5, 9, 6, 7);
        ctx.fillRect(3, 16, 10, 4);

        // Čiré skleněné tělo láhve
        ctx.fillStyle = "#6c8294";
        ctx.fillRect(1, 20, 14, 32);
        ctx.fillStyle = "#dceef7";
        ctx.fillRect(2, 20, 12, 31);
        // Hladina čiré vodky uvnitř láhve
        ctx.fillStyle = "#eef8fc";
        ctx.fillRect(2, 24, 12, 26);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(3, 21, 2, 29);

        // Etiketa HANÁCKÁ VODKA (tmavě modrá s červeným pruhem a bílým písmem)
        ctx.fillStyle = "#182442";
        ctx.fillRect(2, 29, 12, 14);
        ctx.fillStyle = "#c9343b";
        ctx.fillRect(2, 35, 12, 3);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(3, 31, 10, 2);
        ctx.fillRect(4, 39, 8, 2);
        // Dno láhve
        ctx.fillStyle = "#9ab3c4";
        ctx.fillRect(2, 49, 12, 2);

        ctx.restore();

        // Proud čiré vodky do skleničky
        if (S.phase === "vodka" && S.pouringVodka && t > 0.62) {
          const sx = glassX + 10;
          const streamTop = glassTop - 7;
          ctx.fillStyle = "rgba(210, 242, 255, 0.85)";
          ctx.fillRect(sx, streamTop, 2, glassH - 3);
          ctx.fillStyle = "#ffffff";
          const dropY = Math.floor(S.t * 22) % 6;
          ctx.fillRect(sx, streamTop + dropY * 4, 1, 12);
        }
      };

      // Vykreslení skleničky na stole (pokud z ní zrovna nepijeme zblízka)
      const drawTableGlass = () => {
        ctx.fillStyle = "rgba(0,0,0,0.16)";
        ctx.fillRect(glassX + 2, glassBot, glassW - 1, 3);

        const innerX = glassX + 2;
        const innerW = glassW - 4;
        const innerBot = glassBot - 3;
        const maxInnerH = glassH - 5;

        const totalLevel = clamp01(S.vodka + S.juice);
        const totalH = Math.round(totalLevel * maxInnerH);
        const mixRatio = S.juice > 0 ? clamp01(S.juice / Math.max(0.08, totalLevel)) : 0;

        // Tekutina uvnitř skleničky
        if (totalH > 0) {
          const liqTop = innerBot - totalH;
          if (mixRatio === 0) {
            // Čirá Hanácká vodka
            ctx.fillStyle = "rgba(204, 236, 252, 0.72)";
            ctx.fillRect(innerX, liqTop, innerW, totalH);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(innerX, liqTop, innerW, 1);
          } else {
            // Míchání vodky s pomerančovo-broskvovým džusem
            ctx.fillStyle = mixRatio > 0.35 ? "#f08a1d" : "#f5ac4e";
            ctx.fillRect(innerX, liqTop, innerW, totalH);
            ctx.fillStyle = "#ffad33";
            ctx.fillRect(innerX + 2, liqTop + 1, innerW - 4, Math.max(1, totalH - 3));
            ctx.fillStyle = "#ffd97d";
            ctx.fillRect(innerX, liqTop, innerW, 1);
          }
        }

        // Skleněné stěny a tlusté dno skleničky
        ctx.fillStyle = "rgba(130, 158, 175, 0.7)";
        ctx.fillRect(glassX, glassTop, 2, glassH);
        ctx.fillRect(glassX + glassW - 2, glassTop, 2, glassH);
        ctx.fillRect(glassX, glassBot - 3, glassW, 3);
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.fillRect(glassX + 2, glassTop + 2, 2, glassH - 6);
        ctx.fillRect(glassX, glassTop, glassW, 1);

        // Rysky MIN (25 %) a MAX 3/4 (75 %) během nalévání vodky
        if (S.phase === "vodka") {
          const minY = innerBot - Math.round(MIN_VODKA * maxInnerH);
          const maxY = innerBot - Math.round(MAX_VODKA * maxInnerH);

          // Ryska MIN
          ctx.fillStyle = S.vodka >= MIN_VODKA ? "#367a42" : "#c97a1e";
          ctx.fillRect(glassX - 6, minY, 5, 1);
          ctx.fillRect(glassX + 3, minY, innerW - 2, 1);

          // Ryska 3/4 (MAX)
          ctx.fillStyle = "#c93b3b";
          ctx.fillRect(glassX - 6, maxY, 5, 1);
          ctx.fillRect(glassX + 3, maxY, innerW - 2, 1);
        }
      };

      // Pořadí vykreslení (nakloněná láhev je nad skleničkou)
      if (S.phase !== "drinking") {
        if (S.juiceTilt <= 0.1) drawJuiceCarton();
        if (S.vodkaTilt <= 0.1) drawVodkaBottle();
        drawTableGlass();
        if (S.juiceTilt > 0.1) drawJuiceCarton();
        if (S.vodkaTilt > 0.1) drawVodkaBottle();
      } else {
        // Při pití stojí láhev i džus vzadu na stole a my zvedáme skleničku k sobě
        drawJuiceCarton();
        drawVodkaBottle();

        // Lehké ztmavení pozadí a animace pití z pohledu sedícího hráče
        ctx.fillStyle = "rgba(22, 12, 8, 0.25)";
        ctx.fillRect(0, 0, W, H);

        const p = clamp01(S.drinkT / 2.5);
        const lift = p < 0.22 ? p / 0.22 : p > 0.85 ? (1 - p) / 0.15 : 1;
        const sipProgress = clamp01((p - 0.22) / 0.6);
        // 3 loky
        const steppedSip = Math.floor(sipProgress * 4) / 4;
        const remain = Math.max(0.06, 1 - steppedSip * 0.94);

        const gw = 40;
        const gh = 66;
        const gx = Math.round(W / 2 - gw / 2);
        const gy = Math.round(H - 18 - lift * (gh + 26));
        const tilt = Math.sin(clamp01((p - 0.2) / 0.65) * Math.PI) * 0.34;

        ctx.save();
        ctx.translate(gx + gw / 2, gy + gh / 2);
        ctx.rotate(tilt);
        ctx.translate(-gw / 2, -gh / 2);

        // Tekutina (vodka + džus) ubývající po locích
        const maxLiq = gh - 10;
        const liqH = Math.round(maxLiq * remain);
        ctx.fillStyle = "#f08a1d";
        ctx.fillRect(4, gh - 6 - liqH, gw - 8, liqH);
        ctx.fillStyle = "#ffb63d";
        ctx.fillRect(7, gh - 6 - liqH, gw - 14, Math.max(1, liqH - 3));
        ctx.fillStyle = "#ffe18c";
        ctx.fillRect(4, gh - 6 - liqH, gw - 8, 2);

        // Sklo zblízka
        ctx.fillStyle = "#7a9bb0";
        ctx.fillRect(0, 0, 3, gh);
        ctx.fillRect(gw - 3, 0, 3, gh);
        ctx.fillRect(0, gh - 6, gw, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(4, 4, 3, gh - 12);
        ctx.fillRect(0, 0, gw, 2);

        // Naše ruka v černém rukávu držící skleničku
        ctx.fillStyle = "#f6cfae";
        ctx.fillRect(gw - 2, 22, 10, 18);
        ctx.fillRect(-4, 26, 6, 12);
        ctx.fillStyle = "#262733";
        ctx.fillRect(gw + 6, 20, 26, 24);

        ctx.restore();

        // Hvězdičky motání hlavy kolem skleničky při pití
        const drunk = clamp01((S.vodka - MIN_VODKA) / (MAX_VODKA - MIN_VODKA));
        const starCount = 3 + Math.round(drunk * 5);
        for (let i = 0; i < starCount; i++) {
          const ang = S.t * 3 + (i * Math.PI * 2) / starCount;
          const sx = Math.round(W / 2 + Math.cos(ang) * (28 + (i % 2) * 8));
          const sy = Math.round(gy + 16 + Math.sin(ang) * 12);
          ctx.fillStyle = i % 2 === 0 ? "#ffe27a" : "#ff8fab";
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
    };

    /* ----- KRESLENÍ SCÉNY 2: SLUNEČNICOVÝ UBRUS A ČERNÉ PLÁTNO SHORA ----- */
    const drawPaintingScene = () => {
      const H = S.H;
      const drunk = clamp01((S.vodka - MIN_VODKA) / (MAX_VODKA - MIN_VODKA));

      ctx.save();
      // Jemné houpání celého pohledu při vysoké dávce Hanácké
      if (S.phase === "painting" && drunk > 0.25) {
        const roomTilt = Math.sin(S.t * 1.65) * drunk * 0.035;
        ctx.translate(W / 2, H / 2);
        ctx.rotate(roomTilt);
        ctx.translate(-W / 2, -H / 2);
      }

      ctx.drawImage(tablecloth, 0, 0);

      // Čtvercové černé plátno uprostřed stolu
      const cSize = 90;
      const cx = Math.round(W / 2 - cSize / 2);
      const cy = Math.round(H * 0.46 - cSize / 2);

      // Stín pod plátnem na ubrusu
      ctx.fillStyle = "rgba(24, 15, 8, 0.38)";
      ctx.fillRect(cx + 4, cy + 4, cSize, cSize);

      // Černé plátno s texturou
      ctx.fillStyle = "#0b0c10";
      ctx.fillRect(cx - 1, cy - 1, cSize + 2, cSize + 2);
      ctx.fillStyle = "#161821";
      ctx.fillRect(cx, cy, cSize, cSize);
      ctx.fillStyle = "#1d202b";
      for (let y = cy + 3; y < cy + cSize; y += 4) {
        ctx.fillRect(cx, y, cSize, 1);
      }

      // Jeho větší modrá ruka už natištěná na plátně
      const bw = 42;
      const bh = 39;
      const targetX = W / 2;
      const targetY = Math.round(H * 0.46) + 1;
      ctx.drawImage(
        blueHand,
        Math.round(targetX - bw / 2 - 1),
        Math.round(targetY - bh / 2 - 1),
        bw,
        bh
      );

      // Bílý nápis "A+L" v pravém dolním rohu černého plátna
      const ax = cx + cSize - 17;
      const ay = cy + cSize - 9;
      ctx.fillStyle = "#eef1f7";
      ctx.fillRect(ax, ay + 1, 1, 5);
      ctx.fillRect(ax + 1, ay, 2, 1);
      ctx.fillRect(ax + 3, ay + 1, 1, 5);
      ctx.fillRect(ax + 1, ay + 3, 2, 1);
      ctx.fillRect(ax + 6, ay + 2, 1, 3);
      ctx.fillRect(ax + 5, ay + 3, 3, 1);
      ctx.fillRect(ax + 10, ay, 1, 6);
      ctx.fillRect(ax + 11, ay + 5, 3, 1);

      const pw = 33;
      const ph = 31;

      if (S.phase === "painting") {
        // Jemný pulzující obrys cílového místa uprostřed modré dlaně
        const dist = Math.hypot(S.handX - targetX, S.handY - targetY);
        const isAligned = dist <= HIT_RADIUS;
        ctx.fillStyle = isAligned
          ? "rgba(130, 255, 168, 0.75)"
          : "rgba(210, 140, 255, 0.32)";
        const rx = Math.round(targetX - 8);
        const ry = Math.round(targetY - 8);
        ctx.fillRect(rx, ry, 5, 1);
        ctx.fillRect(rx + 11, ry, 5, 1);
        ctx.fillRect(rx, ry + 15, 5, 1);
        ctx.fillRect(rx + 11, ry + 15, 5, 1);
        ctx.fillRect(rx, ry, 1, 5);
        ctx.fillRect(rx + 15, ry, 1, 5);
        ctx.fillRect(rx, ry + 11, 1, 5);
        ctx.fillRect(rx + 15, ry + 11, 1, 5);

        // Duch ruky (rozmazané dvojité vidění, když sis dala hodně vodky)
        if (drunk > 0.3) {
          ctx.save();
          ctx.globalAlpha = 0.22 + drunk * 0.2;
          ctx.translate(Math.round(S.ghostX), Math.round(S.ghostY));
          ctx.rotate(-S.handAngle * 0.8);
          ctx.drawImage(purpleHover, -Math.round(pw / 2), -Math.round(ph / 2), pw, ph);
          ctx.restore();
        }

        // Stín vznášející se ruky nad plátnem
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.translate(Math.round(S.handX + 4), Math.round(S.handY + 5));
        ctx.rotate(S.handAngle);
        ctx.fillStyle = "#06060a";
        ctx.fillRect(-11, -11, 22, 22);
        ctx.restore();

        // Tvoje vznášející se fialová ruka (která se motá!)
        ctx.save();
        ctx.translate(Math.round(S.handX), Math.round(S.handY));
        ctx.rotate(S.handAngle);
        ctx.drawImage(purpleHover, -Math.round(pw / 2), -Math.round(ph / 2), pw, ph);
        ctx.restore();
      } else {
        // Natištěná fialová ruka na plátně (výhra nebo těsně vedle)
        ctx.save();
        if (S.phase === "miss") ctx.globalAlpha = 0.82;
        ctx.drawImage(
          purpleStamp,
          Math.round(S.stampX - pw / 2),
          Math.round(S.stampY - ph / 2),
          pw,
          ph
        );
        ctx.restore();
      }

      // Barevné jiskřičky po přesném otisku
      for (const sp of S.sparks) {
        ctx.globalAlpha = clamp01(sp.life / sp.max);
        ctx.fillStyle = sp.col;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      if (
        S.phase === "intro" ||
        S.phase === "vodka" ||
        S.phase === "juice" ||
        S.phase === "drinking"
      ) {
        drawRoomDrinkScene();
      } else {
        drawPaintingScene();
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
  }, [month.slug]);

  /* ----- Ovládání na plátně (nalévání + pohyb ruky ve 2D) ----- */
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const canvas = canvasRef.current;
    if (!S || !canvas) return;
    if ((e.target as HTMLElement).closest("a,button")) return;

    if (S.phase === "vodka") {
      e.currentTarget.setPointerCapture(e.pointerId);
      S.pouringVodka = true;
      return;
    }
    if (S.phase === "juice") {
      e.currentTarget.setPointerCapture(e.pointerId);
      S.pouringJuice = true;
      return;
    }
    if (S.phase === "painting") {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        id: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startAnchorX: S.anchorX,
        startAnchorY: S.anchorY,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const d = dragRef.current;
    const canvas = canvasRef.current;
    if (!S || !d || !canvas || d.id !== e.pointerId || S.phase !== "painting") return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = S.H / rect.height;

    S.anchorX = clamp(
      d.startAnchorX + (e.clientX - d.startClientX) * scaleX * 1.15,
      18,
      W - 18
    );
    S.anchorY = clamp(
      d.startAnchorY + (e.clientY - d.startClientY) * scaleY * 1.15,
      40,
      S.H - 56
    );
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    if (S) {
      S.pouringVodka = false;
      S.pouringJuice = false;
    }
    if (dragRef.current?.id === e.pointerId) {
      dragRef.current = null;
    }
  };

  const setPourVodka = (active: boolean) => {
    const S = stateRef.current;
    if (S && S.phase === "vodka") S.pouringVodka = active;
  };

  const setPourJuice = (active: boolean) => {
    const S = stateRef.current;
    if (S && S.phase === "juice") S.pouringJuice = active;
  };

  const startMixing = () => {
    const S = stateRef.current;
    if (!S) return;
    S.vodka = 0;
    S.juice = 0;
    S.pouringVodka = false;
    S.pouringJuice = false;
    S.vodkaTilt = 0;
    S.juiceTilt = 0;
    S.drinkT = 0;
    S.sparks = [];
    S.phase = "vodka";
    setVodkaPct(0);
    setCanFinishVodka(false);
    setHitCap(false);
    setPhase("vodka");
  };

  const goToJuice = () => {
    const S = stateRef.current;
    if (!S || S.vodka < MIN_VODKA) return;
    S.pouringVodka = false;
    S.phase = "juice";
    setPhase("juice");
  };

  const retryCanvasOnly = () => {
    const S = stateRef.current;
    if (!S) return;
    const cy = Math.round(S.H * 0.46);
    S.anchorX = W / 2 + 20;
    S.anchorY = cy + 18;
    S.handX = S.anchorX;
    S.handY = S.anchorY;
    S.phase = "painting";
    setPhase("painting");
  };

  const triggerStamp = () => {
    const S = stateRef.current as (FebState & { attemptStamp?: () => void }) | null;
    S?.attemptStamp?.();
  };

  const wobbleLabel =
    vodkaPct < 25
      ? `Nalej aspoň po rysku MIN (25 %)`
      : vodkaPct < 42
        ? `Lehká špička 🙂 (střední motání)`
        : vodkaPct < 60
          ? `Slušná dávka 🥴 (pořádné motání)`
          : `Pořádná Hanácká! 🔥 (extrémní motání)`;

  return (
    <main className="wood-desk-bg fixed inset-0 flex justify-center overflow-hidden select-none">
      <div
        ref={wrapRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="relative h-full w-full max-w-[480px]"
        style={{ touchAction: "none" }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: "pixelated", objectFit: "contain" }}
        />

        {/* Horní pixel-art lišta */}
        <div className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2">
          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/${month.slug}/`}
              aria-label="Zpět ke kalendáři"
              className="pixel-btn-minimal font-pixel-title pointer-events-auto inline-flex h-8 w-9 items-center justify-center text-sm"
            >
              ←
            </Link>
            <span className="font-pixel-title border-2 border-[#211109] bg-[#5e3b24]/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#fff4d9] shadow-[2px_2px_0_#140a05]">
              {month.name} 🎨
            </span>
            <span className="font-pixel-title min-w-[4.8rem] border-2 border-[#211109] bg-[#f7edd8] px-2 py-1 text-center text-[11px] font-bold tabular-nums text-[#2b190e] shadow-[2px_2px_0_#140a05]">
              🍸 {vodkaPct}%
            </span>
          </div>
        </div>

        {/* Úvodní karta */}
        {phase === "intro" && (
          <div className="absolute inset-0 flex items-end justify-center bg-[#140a05]/45 p-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))]">
            <div className="animate-sheet-up pixel-paper w-full p-4">
              <p className="font-pixel-title text-[10px] uppercase tracking-widest text-[#9e3352]">
                Únor • Naše hra
              </p>
              <h1 className="mt-0.5 text-xl font-bold text-[#2b190e]">
                Vodka & plátno
              </h1>
              <ul className="mt-3 space-y-1.5 text-sm leading-snug text-[#3d2516]">
                <li>
                  🍾 Nejdřív si naleješ <b>Hanáckou vodku</b> (od minima až po 3/4
                  skleničky) a pak doliješ <b>džus</b>.
                </li>
                <li>
                  🥴 Čím víc vodky si naleješ, tím víc se ti pak bude motat ruka!
                </li>
                <li>
                  🖐️ Na černém plátně musíš trefit svoji <b>fialovou ruku</b>{" "}
                  přesně na moji <b>modrou</b>.
                </li>
              </ul>
              <button
                type="button"
                onClick={startMixing}
                className="pixel-btn-play font-pixel-title mt-4 flex w-full min-h-[48px] items-center justify-center text-sm font-bold uppercase tracking-widest"
              >
                Jdeme míchat!
              </button>
            </div>
          </div>
        )}

        {/* Ovládání Fáze 1A: Nalévání Hanácké vodky */}
        {phase === "vodka" && (
          <div className="absolute inset-x-0 bottom-0 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#3d2516]">
                <span>{hitCap ? "Limit 3/4 skleničky! Víc se nevejde." : wobbleLabel}</span>
                <span className="font-pixel-title text-[11px] text-[#8e3333]">
                  {vodkaPct}% / 75%
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={hitCap}
                  onPointerDown={(e) => {
                    if (hitCap) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setPourVodka(true);
                  }}
                  onPointerUp={() => setPourVodka(false)}
                  onPointerCancel={() => setPourVodka(false)}
                  className={`font-pixel-title flex-1 min-h-[46px] px-2.5 py-2.5 text-xs font-bold uppercase tracking-wider ${
                    hitCap
                      ? "border-2 border-[#7d684f] bg-[#cbb899] text-[#6e5941] opacity-65"
                      : "pixel-btn-play"
                  }`}
                >
                  {hitCap ? "🍾 Limit 3/4" : "🍾 Drž a nalévej"}
                </button>

                <button
                  type="button"
                  disabled={!canFinishVodka}
                  onClick={goToJuice}
                  className={`font-pixel-title flex-1 min-h-[46px] px-2.5 py-2.5 text-xs font-bold uppercase tracking-wider ${
                    canFinishVodka
                      ? "pixel-btn-paper"
                      : "cursor-not-allowed border-2 border-[#b59e7a] bg-[#e2d2b5] text-[#947d5b] opacity-55"
                  }`}
                >
                  🧃 Dolít džus →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Ovládání Fáze 1B: Dolévání džusu Happy Day */}
        {phase === "juice" && (
          <div className="absolute inset-x-0 bottom-0 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3">
              <p className="mb-2 text-center text-xs font-semibold text-[#3d2516]">
                Teď dolijeme skleničku džusem Happy Day až nahoru!
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setPourJuice(true);
                }}
                onPointerUp={() => setPourJuice(false)}
                onPointerCancel={() => setPourJuice(false)}
                className="pixel-btn-play font-pixel-title flex w-full min-h-[46px] items-center justify-center px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                🧃 Drž a dolévej džus
              </button>
            </div>
          </div>
        )}

        {/* Fáze 1C: Pití */}
        {phase === "drinking" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            <div className="pixel-paper px-4 py-2 text-center text-xs font-bold text-[#2b190e]">
              Na zdraví! 🍹 Jdeme na plátno…
            </div>
          </div>
        )}

        {/* Ovládání Fáze 2: Míření motající se fialovou rukou a otisk */}
        {phase === "painting" && (
          <div className="absolute inset-x-0 bottom-0 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-2.5">
              <p className="mb-2 text-center text-xs font-semibold text-[#3d2516]">
                Táhni prstem kdekoliv po ubrusu a tref fialovou ruku přesně na modrou!
              </p>
              <button
                type="button"
                onClick={triggerStamp}
                className="pixel-btn-play font-pixel-title flex w-full min-h-[46px] items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-widest"
              >
                <span>🖐️ Otisknout ruku!</span>
              </button>
            </div>
          </div>
        )}

        {/* Netrefeno – možnost hned zkusit otisk znovu nebo přemíchat drink */}
        {phase === "miss" && (
          <div className="animate-fade-in absolute inset-0 flex items-center justify-center bg-[#140a05]/55 p-4">
            <div className="animate-sheet-up pixel-paper w-full p-5 text-center">
              <p className="text-xl font-bold text-[#2b190e]">
                Vedle! Motá se nám ruka 🥴
              </p>
              <p className="mt-1.5 text-sm text-[#5c3e28]">
                Uteklo nám to o kousek – musíme ruce překrýt přesněji!
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={retryCanvasOnly}
                  className="pixel-btn-play font-pixel-title flex-1 whitespace-nowrap px-3 py-3 text-xs font-bold uppercase tracking-wider"
                >
                  Zkusit znovu
                </button>
                <button
                  type="button"
                  onClick={startMixing}
                  className="pixel-btn-paper font-pixel-title flex-1 whitespace-nowrap px-3 py-3 text-xs font-bold uppercase tracking-wider"
                >
                  Nový drink
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Winning screen s naším zarámovaným pixel-art plátnem A+L */}
        {phase === "won" && (
          <div className="animate-fade-in absolute inset-0 flex items-center justify-center bg-[#140a05]/70 p-4">
            <div className="animate-sheet-up pixel-paper flex w-full flex-col items-center p-5 text-center">
              <span className="font-pixel-title border-2 border-[#24130b] bg-[#efe0c0] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#8e3333]">
                Zvládnuto s {vodkaPct} % Hanácké 🍸
              </span>

              <canvas
                ref={winCanvasRef}
                aria-label="Naše hotové černé plátno s modrým a fialovým otiskem ruky A+L"
                className="mt-3.5 h-[168px] w-[168px] shadow-[4px_4px_0_#1a0d06]"
                style={{ imageRendering: "pixelated" }}
              />

              <h2 className="mt-3.5 text-xl font-bold text-[#2b190e]">
                Náš společný otisk 💜💙
              </h2>

              <div className="mt-4 flex w-full gap-2.5">
                <button
                  type="button"
                  onClick={startMixing}
                  className="pixel-btn-paper font-pixel-title flex-1 whitespace-nowrap px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
                >
                  Znovu
                </button>
                <Link
                  href={`/${month.slug}/`}
                  className="pixel-btn-play font-pixel-title flex flex-1 items-center justify-center whitespace-nowrap px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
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
