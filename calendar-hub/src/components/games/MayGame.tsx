"use client";

import { useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  clamp01,
  clientToCanvas,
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
   KVĚTEN – Vaření naší hostiny (pixel art podle public/calendar/05.jpg)
   - Připravujeme: steak, hranolky a náš speciální burger (maso + rozpuštěný sýr
     + opečené krajíce chleba z obou stran – žádná kulatá bulka!).
   - Krok 1: Krájení brambor na hranolky & chleba na krajíce (švihy prstem).
   - Krok 2: Smažení hranolek v oleji (vytáhnout ve zlatavé zóně dřív, než shoří!).
   - Krok 3: Grilování steaku, burgeru se sýrem a opékání krajíců chleba na pánvi
             (hlídat všechny 3 položky a sundat je včas).
   - Krok 4: Naservírovat steak, hranolky a chlebový burger na bílý talíř
             a nalít bílé víno do skleničky (držet tlačítko).
   - JEDINÁ prohra: spálení libovolného jídla!
   - Výhra: Věrná pixel-art kresba pravé horní fotky z 05.jpg + nápis "Kuchařka".
   ===================================================================== */

const W = 160;

type Phase =
  | "intro"
  | "chop"
  | "fry"
  | "grill"
  | "plate"
  | "burnt"
  | "won";

interface GrillSlot {
  id: "steak" | "burger" | "bread";
  label: string;
  cook: number; // 0..1 (0..0.55 syrové, 0.55..0.88 hotové!, >0.96 spálené!)
  speed: number;
  done: boolean;
}

interface SteamPuff {
  x: number;
  y: number;
  vy: number;
  life: number;
  dark: boolean;
}

interface MayState {
  H: number;
  t: number;
  phase: Phase;
  // Krok 1: krájení (0..4 brambora, 4..7 chleba, 7..8 okořenění)
  chopCuts: number;
  slashFlash: number;
  // Krok 2: smažení hranolek
  fryHeat: number; // 0..1 (0.58..0.88 zlatavé, >=1 spálené)
  fryingActive: boolean;
  // Krok 3: grilování 3 položek
  grillSlots: GrillSlot[];
  // Krok 4: servírování & nalévání bílého vína
  platedSteak: boolean;
  platedFries: boolean;
  platedBurger: boolean;
  pouringWine: boolean;
  wineLevel: number; // 0..1
  burntReason: string;
  puffs: SteamPuff[];
}

// Vykreslení pixel-art verze pravé horní fotky z public/calendar/05.jpg na výherní obrazovku
function WinFeastPhotoCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 120;
    c.height = 126;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;

    // 1. Horní pozadí: Luky naproti u bílého stolu v černém tričku Adidas
    g.fillStyle = "#4f4a40";
    g.fillRect(0, 0, 120, 32);
    // Bílá židle vlevo vzadu
    g.fillStyle = "#ece9e1";
    g.fillRect(2, 6, 16, 18);
    // Černé tričko s bílými pruhy na rukávech a malým logem
    g.fillStyle = "#1c1e26";
    g.fillRect(36, 0, 56, 26);
    g.fillStyle = "#f2c6a6";
    g.fillRect(28, 2, 11, 24);
    g.fillRect(88, 12, 10, 16);
    g.fillStyle = "#ffffff";
    g.fillRect(74, 8, 5, 3); // malé logo na hrudi
    g.fillRect(90, 2, 2, 10);

    // 2. Bílý stůl + šedé žebrované prostírání (přesně podle 05.jpg)
    g.fillStyle = "#e8e6e1";
    g.fillRect(0, 26, 120, 100);
    // Šedé proužkované prostírání uprostřed stolu
    g.fillStyle = "#5c5d63";
    g.fillRect(6, 32, 106, 84);
    g.fillStyle = "#70727a";
    for (let x = 8; x < 110; x += 3) {
      g.fillRect(x, 32, 1, 84);
    }

    // Barevný kelímek vlevo nahoře + malý talířek naproti
    g.fillStyle = "#dfd9ce";
    g.fillRect(2, 18, 16, 24);
    g.fillStyle = "#d95b43";
    g.fillRect(4, 24, 9, 10);
    g.fillStyle = "#3f8fc4";
    g.fillRect(8, 28, 7, 8);

    // Jeho talíř vzadu s toustovým burgerem a hranolkami
    g.fillStyle = "#fbfaf7";
    g.fillRect(34, 22, 42, 14);
    g.fillStyle = "#c98b47";
    g.fillRect(39, 21, 14, 10);
    g.fillStyle = "#f2be49";
    g.fillRect(55, 24, 16, 8);

    // 3. Dvě skleničky s bílým vínem (vlevo nahoře a vpravo uprostřed)
    const drawWineGlass = (gx: number, gy: number) => {
      g.fillStyle = "rgba(20,20,25,0.25)";
      g.fillRect(gx + 2, gy + 23, 12, 3);
      // Nožička a podstavec
      g.fillStyle = "#cfd8e3";
      g.fillRect(gx + 6, gy + 15, 2, 8);
      g.fillRect(gx + 3, gy + 22, 8, 2);
      // Kalich sklenky + světle zlatavé bílé víno
      g.fillStyle = "#dfe8f2";
      g.fillRect(gx + 1, gy, 12, 15);
      g.fillStyle = "#f2dc7e";
      g.fillRect(gx + 2, gy + 7, 10, 7);
      g.fillStyle = "#fff1ad";
      g.fillRect(gx + 3, gy + 7, 8, 2);
      g.fillStyle = "#ffffff";
      g.fillRect(gx + 2, gy + 2, 2, 10);
    };
    drawWineGlass(22, 24);
    drawWineGlass(88, 38);

    // 4. Velký bílý kulatý talíř v popředí s naší hostinou (podle 05.jpg)
    pxDisc(g, 56, 96, 38, "#e3e1dc");
    pxDisc(g, 56, 96, 35, "#fcfbf9");
    pxDisc(g, 56, 96, 27, "#f2efe9");

    // A) Nakrájený šťavnatý medium-rare steak (vlevo nahoře na talíři)
    for (let s = 0; s < 5; s++) {
      const sx = 30 + s * 6;
      const sy = 76 - (s % 2) * 2;
      g.fillStyle = "#4a2315";
      g.fillRect(sx, sy, 6, 13);
      g.fillStyle = "#c95f63"; // růžový šťavnatý střed steaku
      g.fillRect(sx + 1, sy + 2, 3, 8);
    }

    // B) Vlnkované zlatavé hranolky (vpravo na talíři)
    for (let f = 0; f < 16; f++) {
      const fx = 58 + (f % 4) * 6 + (f % 2);
      const fy = 77 + Math.floor(f / 4) * 6;
      g.fillStyle = f % 2 === 0 ? "#f2b838" : "#d99921";
      g.fillRect(fx, fy, 8, 4);
      g.fillStyle = "#ffe07d";
      g.fillRect(fx + 1, fy, 5, 1);
    }

    // C) Náš speciální burger v opečených krajících semínkového chleba (vlevo dole na talíři)
    const bx = 28;
    const by = 92;
    // Zelený salátek vykukující dole
    g.fillStyle = "#5ea34e";
    g.fillRect(bx + 14, by + 20, 14, 5);
    // Spodní krajíc chleba + maso + rozteklý čedar
    g.fillStyle = "#592816";
    g.fillRect(bx + 2, by + 15, 24, 5);
    g.fillStyle = "#ffca3a"; // rozpuštěný sýr
    g.fillRect(bx + 3, by + 13, 22, 3);
    // Horní opečený čtvercový krajíc chleba se semínky (žádná kulatá bulka!)
    g.fillStyle = "#8c5124";
    g.fillRect(bx, by, 25, 16);
    g.fillStyle = "#d99b52";
    g.fillRect(bx + 2, by + 2, 21, 12);
    g.fillStyle = "#ba7b36";
    g.fillRect(bx + 5, by + 4, 4, 2);
    g.fillRect(bx + 13, by + 8, 5, 2);
    g.fillRect(bx + 7, by + 10, 3, 2);
    // Semínka v chlebu
    g.fillStyle = "#523015";
    g.fillRect(bx + 4, by + 3, 1, 1);
    g.fillRect(bx + 16, by + 4, 1, 1);
    g.fillRect(bx + 11, by + 7, 1, 1);
    g.fillRect(bx + 19, by + 11, 1, 1);

    // Stříbrná vidlička na pravém okraji talíře
    g.fillStyle = "#9aa1ab";
    g.fillRect(103, 74, 1, 8);
    g.fillRect(105, 74, 1, 8);
    g.fillRect(107, 74, 1, 8);
    g.fillRect(103, 82, 5, 3);
    g.fillRect(105, 85, 3, 26);
  }, []);

  return (
    <canvas
      ref={ref}
      aria-label="Pixel-art hostina – steak, hranolky, burger v opečeném chlebu a víno"
      className="h-[176px] w-[168px] border-2 border-[#211109] shadow-[4px_4px_0_#1a0d06]"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

export default function MayGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<MayState | null>(null);
  const dragRef = useRef<{ id: number; lastX: number; lastY: number } | null>(
    null
  );

  const [phase, setPhase] = useState<Phase>("intro");
  const [chopCountUI, setChopCountUI] = useState(0);
  const [fryZoneUI, setFryZoneUI] = useState<"raw" | "golden" | "danger">("raw");
  const [grillReadyCount, setGrillReadyCount] = useState(0);
  const [platedAllUI, setPlatedAllUI] = useState(false);
  const [burntReasonUI, setBurntReasonUI] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S: MayState = {
      H: 290,
      t: 0,
      phase: "intro",
      chopCuts: 0,
      slashFlash: 0,
      fryHeat: 0,
      fryingActive: false,
      grillSlots: [
        { id: "steak", label: "Steak", cook: 0, speed: 0.12, done: false },
        { id: "burger", label: "Burger + sýr", cook: 0, speed: 0.145, done: false },
        { id: "bread", label: "Krajíce chleba", cook: 0, speed: 0.17, done: false },
      ],
      platedSteak: false,
      platedFries: false,
      platedBurger: false,
      pouringWine: false,
      wineLevel: 0,
      burntReason: "",
      puffs: [],
    };
    stateRef.current = S;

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

    const triggerBurn = (reason: string) => {
      S.burntReason = reason;
      S.phase = "burnt";
      setBurntReasonUI(reason);
      setPhase("burnt");
    };

    let syncT = 0;
    const update = (dt: number) => {
      S.t += dt;
      syncT += dt;
      S.slashFlash = Math.max(0, S.slashFlash - dt * 4);

      if (S.phase === "fry" && S.fryingActive) {
        S.fryHeat += dt * 0.21;
        if (Math.random() < dt * 20) {
          S.puffs.push({
            x: W / 2 + rand(-24, 24),
            y: Math.round(S.H * 0.45) + rand(-10, 10),
            vy: rand(-26, -12),
            life: rand(0.35, 0.7),
            dark: S.fryHeat > 0.88,
          });
        }
        if (syncT > 0.06) {
          syncT = 0;
          setFryZoneUI(
            S.fryHeat >= 0.88 ? "danger" : S.fryHeat >= 0.56 ? "golden" : "raw"
          );
        }
        if (S.fryHeat >= 1) {
          triggerBurn("Nechala jsi nám hranolky v oleji moc dlouho a jsou na uhel! 🔥");
        }
      }

      if (S.phase === "grill") {
        let readyNow = 0;
        for (const slot of S.grillSlots) {
          if (slot.done) continue;
          slot.cook += dt * slot.speed;
          if (slot.cook >= 0.56 && slot.cook < 0.98) readyNow++;
          if (Math.random() < dt * 8) {
            const idx = S.grillSlots.indexOf(slot);
            S.puffs.push({
              x: 36 + idx * 44 + rand(-8, 8),
              y: Math.round(S.H * 0.47) + rand(-6, 6),
              vy: rand(-22, -10),
              life: 0.5,
              dark: slot.cook > 0.86,
            });
          }
          if (slot.cook >= 1) {
            triggerBurn(`${slot.label} jsme nechali na pánvi moc dlouho! 🔥`);
            break;
          }
        }
        if (syncT > 0.08) {
          syncT = 0;
          setGrillReadyCount(readyNow);
        }
      }

      if (S.phase === "plate" && S.pouringWine) {
        if (S.platedSteak && S.platedFries && S.platedBurger) {
          S.wineLevel = clamp01(S.wineLevel + dt * 0.52);
          if (S.wineLevel >= 0.82) {
            S.pouringWine = false;
            S.phase = "won";
            setPhase("won");
          }
        }
      }

      for (const p of S.puffs) {
        p.y += p.vy * dt;
        p.life -= dt;
      }
      S.puffs = S.puffs.filter((p) => p.life > 0);
    };

    const drawKitchenCounter = () => {
      const H = S.H;
      ctx.fillStyle = "#3a2417";
      ctx.fillRect(0, 0, W, H);
      // Kachličky za linkou
      ctx.fillStyle = "#efe8da";
      ctx.fillRect(0, 0, W, 62);
      ctx.fillStyle = "#d5cbb8";
      for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, 62);
      for (let y = 16; y < 62; y += 16) ctx.fillRect(0, y, W, 1);

      // Dřevěná kuchyňská deska
      ctx.fillStyle = "#8a5834";
      ctx.fillRect(0, 62, W, H - 62);
      ctx.fillStyle = "#6b4123";
      ctx.fillRect(0, 62, W, 3);
      for (let y = 78; y < H; y += 18) {
        ctx.fillStyle = "#784a2a";
        ctx.fillRect(0, y, W, 1);
      }
    };

    /* ----- KROK 1: KRÁJENÍ BRAMBOR A CHLEBA ----- */
    const drawChopScene = () => {
      drawKitchenCounter();
      const bx = 18;
      const by = Math.round(S.H * 0.32);
      const bw = W - 36;
      const bh = 86;

      // Dřevěné prkénko
      ctx.fillStyle = "#211109";
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = "#d8b480";
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "#c49e68";
      ctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);

      if (S.chopCuts < 4) {
        // Krájení brambory na vlnkované hranolky
        const cx = W / 2 - 16;
        const cy = by + 26;
        // Nakrájené hranolky vlevo
        for (let i = 0; i < S.chopCuts; i++) {
          ctx.fillStyle = "#f5cf6e";
          ctx.fillRect(bx + 12 + i * 7, cy + 4, 5, 24);
          ctx.fillStyle = "#d9ae4a";
          ctx.fillRect(bx + 12 + i * 7, cy + 4, 1, 24);
        }
        // Zbytek brambory
        const remW = Math.max(10, 34 - S.chopCuts * 6);
        ctx.fillStyle = "#b58548";
        ctx.fillRect(cx + S.chopCuts * 5, cy, remW, 28);
        ctx.fillStyle = "#f2cf7c";
        ctx.fillRect(cx + S.chopCuts * 5 + 2, cy + 2, remW - 4, 24);
      } else {
        // Krájení bochníku semínkového chleba na 2 čtvercové krajíce pro burger!
        const slices = S.chopCuts - 4; // 0..4
        for (let i = 0; i < Math.min(2, slices); i++) {
          const sx = bx + 14 + i * 26;
          const sy = by + 26;
          ctx.fillStyle = "#7a461f";
          ctx.fillRect(sx, sy, 22, 24);
          ctx.fillStyle = "#dfc396";
          ctx.fillRect(sx + 2, sy + 2, 18, 20);
          ctx.fillStyle = "#5c3618";
          ctx.fillRect(sx + 6, sy + 7, 2, 2);
          ctx.fillRect(sx + 13, sy + 14, 2, 2);
        }
        // Bochník chleba vpravo
        ctx.fillStyle = "#7a461f";
        ctx.fillRect(bx + 72, by + 22, 36, 30);
        ctx.fillStyle = "#9e5e2d";
        ctx.fillRect(bx + 74, by + 24, 32, 10);
      }

      // Záblesk švihu nože
      if (S.slashFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${S.slashFlash.toFixed(2)})`;
        pxLine(ctx, W / 2 - 20, by + 8, W / 2 + 16, by + bh - 8, "#ffffff");
      }
    };

    /* ----- KROK 2: SMAŽENÍ HRANOLEK ----- */
    const drawFryScene = () => {
      drawKitchenCounter();
      const cx = W / 2;
      const cy = Math.round(S.H * 0.44);

      // Fritéza / hrnec s horkým olejem
      ctx.fillStyle = "#1a110b";
      ctx.fillRect(cx - 44, cy - 34, 88, 68);
      ctx.fillStyle = "#48515e";
      ctx.fillRect(cx - 42, cy - 32, 84, 64);
      // Olej uvnitř
      ctx.fillStyle = S.fryHeat > 0.88 ? "#8a4b19" : "#e3a62b";
      ctx.fillRect(cx - 36, cy - 26, 72, 52);

      // Bublinky v oleji a barva hranolek podle propečení
      const fryCol =
        S.fryHeat > 0.9
          ? "#3b2010"
          : S.fryHeat >= 0.56
            ? "#f5b82e"
            : "#f7e59e";

      for (let i = 0; i < 12; i++) {
        const fx = cx - 28 + (i % 4) * 15;
        const fy = cy - 18 + Math.floor(i / 4) * 14;
        ctx.fillStyle = fryCol;
        ctx.fillRect(fx, fy, 11, 5);
        if (S.fryingActive && Math.sin(S.t * 14 + i) > 0.2) {
          ctx.fillStyle = "#fff6cc";
          ctx.fillRect(fx + 3, fy - 2, 2, 2);
        }
      }

      // Teploměr / ukazatel zlatavé zóny nahoře nad hrncem
      const bx = 24;
      const by = cy - 52;
      const bw = W - 48;
      ctx.fillStyle = "#1a0f0a";
      ctx.fillRect(bx - 2, by - 2, bw + 4, 12);
      // Syrové (žlutá) | Zlatavé OK (zelená 56..88%) | Spálené (červená 88..100%)
      ctx.fillStyle = "#d4be74";
      ctx.fillRect(bx, by, Math.round(bw * 0.56), 8);
      ctx.fillStyle = "#48a852";
      ctx.fillRect(
        bx + Math.round(bw * 0.56),
        by,
        Math.round(bw * 0.32),
        8
      );
      ctx.fillStyle = "#cf3a3a";
      ctx.fillRect(
        bx + Math.round(bw * 0.88),
        by,
        bw - Math.round(bw * 0.88),
        8
      );

      // Ručička aktuálního smažení
      const markerX = bx + Math.round(clamp01(S.fryHeat) * (bw - 2));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(markerX, by - 3, 3, 14);
    };

    /* ----- KROK 3: GRILOVACÍ PÁNEV (STEAK, BURGER+SÝR, KRAJÍCE CHLEBA) ----- */
    const drawGrillScene = () => {
      drawKitchenCounter();
      const py = Math.round(S.H * 0.44);

      // Velká litinová grilovací pánev
      ctx.fillStyle = "#141418";
      ctx.fillRect(10, py - 38, W - 20, 78);
      ctx.fillStyle = "#292c36";
      ctx.fillRect(13, py - 35, W - 26, 72);
      // Grilovací drážky
      ctx.fillStyle = "#1e2029";
      for (let gy = py - 30; gy < py + 32; gy += 7) {
        ctx.fillRect(16, gy, W - 32, 2);
      }

      S.grillSlots.forEach((slot, idx) => {
        const sx = 18 + idx * 44;
        const sy = py - 16;

        if (!slot.done) {
          // Vykreslení na pánvi
          const isHot = slot.cook >= 0.56;
          const isDanger = slot.cook >= 0.85;

          if (slot.id === "steak") {
            ctx.fillStyle = isDanger
              ? "#2b160c"
              : isHot
                ? "#6e341d"
                : "#c9595f";
            ctx.fillRect(sx + 4, sy + 4, 28, 22);
            ctx.fillStyle = isHot ? "#4a1f0f" : "#e88b90";
            ctx.fillRect(sx + 8, sy + 8, 20, 3);
            ctx.fillRect(sx + 8, sy + 15, 20, 3);
          } else if (slot.id === "burger") {
            ctx.fillStyle = isDanger
              ? "#26130a"
              : isHot
                ? "#5c2b17"
                : "#bd4f54";
            ctx.fillRect(sx + 5, sy + 5, 26, 22);
            // Plátek rozpuštěného sýra nahoře jakmile se maso zatahuje!
            if (slot.cook >= 0.35) {
              ctx.fillStyle = isDanger ? "#9c6319" : "#ffd23f";
              ctx.fillRect(sx + 7, sy + 7, 22, 16);
            }
          } else {
            // Dva čtvercové krajíce chleba (žádná bulka!)
            const breadOuter = isDanger
              ? "#2b170b"
              : isHot
                ? "#8c5124"
                : "#b07c4f";
            const breadInner = isDanger
              ? "#3d2110"
              : isHot
                ? "#d99b52"
                : "#e8d2ad";
            [0, 14].forEach((dy) => {
              ctx.fillStyle = breadOuter;
              ctx.fillRect(sx + 5, sy + dy, 26, 13);
              ctx.fillStyle = breadInner;
              ctx.fillRect(sx + 7, sy + dy + 2, 22, 9);
            });
          }

          // Mini ukazatel nad každou položkou
          const barW = 34;
          const barY = py - 30;
          ctx.fillStyle = "#0e0f14";
          ctx.fillRect(sx + 1, barY - 1, barW + 2, 6);
          ctx.fillStyle = isDanger
            ? "#e03a3a"
            : isHot
              ? "#4ec45a"
              : "#e6c34e";
          ctx.fillRect(
            sx + 2,
            barY,
            Math.round(clamp01(slot.cook) * barW),
            4
          );

          // Zelená fajfka "KLEPNI!" když je akorát
          if (isHot) {
            ctx.fillStyle = isDanger ? "#ff4d4d" : "#4ec45a";
            ctx.fillRect(sx + 11, sy + 30, 14, 7);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(sx + 15, sy + 33, 2, 2);
            ctx.fillRect(sx + 17, sy + 34, 2, 2);
            ctx.fillRect(sx + 19, sy + 32, 2, 2);
          }
        } else {
          // Sundáno z pánve -> hotovo ✓
          ctx.fillStyle = "rgba(80, 200, 95, 0.25)";
          ctx.fillRect(sx + 6, sy + 6, 24, 18);
          ctx.fillStyle = "#6be077";
          ctx.fillRect(sx + 14, sy + 14, 2, 3);
          ctx.fillRect(sx + 16, sy + 16, 2, 2);
          ctx.fillRect(sx + 18, sy + 12, 2, 4);
        }
      });
    };

    /* ----- KROK 4: SERVÍROVÁNÍ NA TALÍŘ & NALÉVÁNÍ VÍNA ----- */
    const drawPlateScene = () => {
      drawKitchenCounter();
      const plateX = 56;
      const plateY = Math.round(S.H * 0.48);

      // Bílý kulatý talíř
      pxDisc(ctx, plateX, plateY, 39, "#cfc9be");
      pxDisc(ctx, plateX, plateY, 36, "#fcfbf7");
      pxDisc(ctx, plateX, plateY, 27, "#f0ece4");

      // Naservírovaný nakrájený steak
      if (S.platedSteak) {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = "#592816";
          ctx.fillRect(plateX - 24 + i * 6, plateY - 22, 5, 13);
          ctx.fillStyle = "#cf6368";
          ctx.fillRect(plateX - 23 + i * 6, plateY - 20, 3, 9);
        }
      }

      // Naservírované hranolky
      if (S.platedFries) {
        for (let i = 0; i < 12; i++) {
          ctx.fillStyle = i % 2 === 0 ? "#f2b838" : "#d99820";
          ctx.fillRect(
            plateX + 2 + (i % 3) * 7,
            plateY - 18 + Math.floor(i / 3) * 6,
            8,
            4
          );
        }
      }

      // Naservírovaný burger v opečených krajících chleba se sýrem
      if (S.platedBurger) {
        const bx = plateX - 24;
        const by = plateY + 1;
        ctx.fillStyle = "#592816";
        ctx.fillRect(bx + 2, by + 13, 22, 5);
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(bx + 3, by + 11, 20, 3);
        ctx.fillStyle = "#8c5124";
        ctx.fillRect(bx, by, 24, 13);
        ctx.fillStyle = "#d99b52";
        ctx.fillRect(bx + 2, by + 2, 20, 9);
      }

      // Sklenička na bílé víno vpravo
      const gx = 118;
      const gy = plateY - 24;
      ctx.fillStyle = "#d4e0eb";
      ctx.fillRect(gx + 8, gy + 24, 2, 15);
      ctx.fillRect(gx + 3, gy + 38, 12, 2);
      ctx.fillStyle = "rgba(215, 232, 245, 0.85)";
      ctx.fillRect(gx, gy, 18, 24);
      ctx.fillStyle = "#8a5834";
      ctx.fillRect(gx + 2, gy + 2, 14, 20);

      // Hladina bílého vína
      const wh = Math.round(S.wineLevel * 18);
      if (wh > 0) {
        ctx.fillStyle = "#f2dc79";
        ctx.fillRect(gx + 2, gy + 22 - wh, 14, wh);
        ctx.fillStyle = "#fff4b8";
        ctx.fillRect(gx + 2, gy + 22 - wh, 14, 2);
      }

      // Ryska nalití vína
      ctx.fillStyle = "#58c462";
      ctx.fillRect(gx - 3, gy + 7, 3, 1);

      // Proud bílého vína při držení
      if (S.pouringWine) {
        ctx.fillStyle = "#2b4f28";
        ctx.fillRect(gx + 9, gy - 20, 16, 12);
        ctx.fillStyle = "#f5e38c";
        ctx.fillRect(gx + 8, gy - 10, 2, 30);
      }
    };

    const render = () => {
      ctx.imageSmoothingEnabled = false;
      if (S.phase === "intro" || S.phase === "chop") drawChopScene();
      else if (S.phase === "fry") drawFryScene();
      else if (S.phase === "grill" || S.phase === "burnt") drawGrillScene();
      else drawPlateScene();

      for (const p of S.puffs) {
        ctx.fillStyle = p.dark
          ? "rgba(40, 32, 28, 0.7)"
          : "rgba(255, 248, 235, 0.55)";
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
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

  const registerChopCut = () => {
    const S = stateRef.current;
    if (!S || S.phase !== "chop") return;
    S.chopCuts += 1;
    S.slashFlash = 0.9;
    setChopCountUI(S.chopCuts);
    playSfx("tap");
    triggerHaptic(15);

    if (S.chopCuts >= 7) {
      S.phase = "fry";
      S.fryHeat = 0;
      S.fryingActive = true;
      setFryZoneUI("raw");
      setPhase("fry");
      playSfx("good");
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const canvas = canvasRef.current;
    if (!S || !canvas) return;
    if ((e.target as HTMLElement).closest("a,button")) return;

    const pt = clientToCanvas(canvas, e.clientX, e.clientY);

    if (S.phase === "chop") {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { id: e.pointerId, lastX: pt.x, lastY: pt.y };
      return;
    }

    if (S.phase === "grill") {
      // Klepnutí přímo na hotovou položku na pánvi
      S.grillSlots.forEach((slot, idx) => {
        if (slot.done) return;
        const sx = 18 + idx * 44;
        if (pt.x >= sx && pt.x <= sx + 40 && slot.cook >= 0.56) {
          slot.done = true;
          playSfx("good");
          triggerHaptic(20);
        }
      });
      if (S.grillSlots.every((s) => s.done)) {
        S.phase = "plate";
        setPhase("plate");
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const S = stateRef.current;
    const d = dragRef.current;
    const canvas = canvasRef.current;
    if (!S || !d || !canvas || d.id !== e.pointerId) return;

    const pt = clientToCanvas(canvas, e.clientX, e.clientY);
    if (S.phase === "chop" && Math.hypot(pt.x - d.lastX, pt.y - d.lastY) > 22) {
      d.lastX = pt.x;
      d.lastY = pt.y;
      registerChopCut();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id === e.pointerId) dragRef.current = null;
  };

  const pullFriesOut = () => {
    const S = stateRef.current;
    if (!S || S.phase !== "fry") return;
    if (S.fryHeat < 0.56) {
      // Ještě syrové – krátké upozornění zvukem, ale nespálily se!
      playSfx("tap");
      return;
    }
    S.fryingActive = false;
    S.phase = "grill";
    setPhase("grill");
    playSfx("good");
    triggerHaptic(25);
  };

  const takeReadyGrillItems = () => {
    const S = stateRef.current;
    if (!S || S.phase !== "grill") return;
    let took = false;
    S.grillSlots = S.grillSlots.map((slot) => {
      if (!slot.done && slot.cook >= 0.56) {
        took = true;
        return { ...slot, done: true };
      }
      return slot;
    });
    if (took) {
      playSfx("good");
      triggerHaptic(20);
    }
    if (S.grillSlots.every((s) => s.done)) {
      S.phase = "plate";
      setPhase("plate");
    }
  };

  const plateNextItem = () => {
    const S = stateRef.current;
    if (!S || S.phase !== "plate") return;
    playSfx("tap");
    triggerHaptic(15);
    if (!S.platedSteak) S.platedSteak = true;
    else if (!S.platedFries) S.platedFries = true;
    else if (!S.platedBurger) {
      S.platedBurger = true;
      setPlatedAllUI(true);
    }
  };

  const startGame = () => {
    const S = stateRef.current;
    if (!S) return;
    S.chopCuts = 0;
    S.fryHeat = 0;
    S.fryingActive = false;
    S.grillSlots = [
      { id: "steak", label: "Steak", cook: 0, speed: 0.125, done: false },
      { id: "burger", label: "Burger + sýr", cook: 0, speed: 0.15, done: false },
      { id: "bread", label: "Krajíce chleba", cook: 0, speed: 0.175, done: false },
    ];
    S.platedSteak = false;
    S.platedFries = false;
    S.platedBurger = false;
    S.pouringWine = false;
    S.wineLevel = 0;
    S.burntReason = "";
    S.puffs = [];
    S.phase = "chop";

    setChopCountUI(0);
    setFryZoneUI("raw");
    setGrillReadyCount(0);
    setPlatedAllUI(false);
    setBurntReasonUI("");
    setPhase("chop");
  };

  const handleDevSkip = () => {
    const S = stateRef.current;
    if (!S) return;
    if (S.phase === "intro" || S.phase === "burnt") {
      startGame();
      return;
    }
    if (S.phase === "chop") {
      if (S.chopCuts < 4) {
        S.chopCuts = 4;
        setChopCountUI(4);
      } else {
        S.chopCuts = 7;
        setChopCountUI(7);
        S.phase = "fry";
        S.fryHeat = 0.68;
        S.fryingActive = true;
        setFryZoneUI("golden");
        setPhase("fry");
      }
      return;
    }
    if (S.phase === "fry") {
      S.fryingActive = false;
      S.phase = "grill";
      setPhase("grill");
      return;
    }
    if (S.phase === "grill") {
      S.grillSlots = S.grillSlots.map((slot) => ({
        ...slot,
        cook: 0.72,
        done: true,
      }));
      setGrillReadyCount(0);
      S.phase = "plate";
      setPhase("plate");
      return;
    }
    if (S.phase === "plate") {
      if (!S.platedSteak || !S.platedFries || !S.platedBurger) {
        S.platedSteak = true;
        S.platedFries = true;
        S.platedBurger = true;
        setPlatedAllUI(true);
      } else {
        S.pouringWine = false;
        S.wineLevel = 0.9;
        S.phase = "won";
        setPhase("won");
      }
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
          icon="🍷"
          stat={
            phase === "chop"
              ? "1/4 Krájení"
              : phase === "fry"
                ? "2/4 Hranolky"
                : phase === "grill"
                  ? "3/4 Gril"
                  : phase === "plate"
                    ? "4/4 Talíř"
                    : "Hostina"
          }
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Naše květnová hostina 🥩🍷"
            bullets={[
              "🔪 Nejdřív nakrájej brambory na hranolky a chleba na krajíce na náš burger.",
              "🍟 Usmaž hranolky krásně dozlatova a vytáhni je.",
              "🍳 Na pánvi ugriluj steak, burger se sýrem a opeč chleba – hlavně to nespál :)",
              "🍷 Naservíruj vše na talíř a nalij vínko ♥",
            ]}
            startLabel="Jdeme si uvařit!"
            onStart={startGame}
          />
        )}

        {phase === "chop" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                {chopCountUI < 4
                  ? `Švihej prstem přes prkénko a nakrájej nám hranolky (${chopCountUI}/4)`
                  : `A teď nám nakrájej krajíce chleba na burger (${chopCountUI - 4}/3)`}
              </p>
              <button
                type="button"
                onClick={registerChopCut}
                className="pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[45px] items-center justify-center text-xs font-bold uppercase tracking-wider"
              >
                🔪 Krájet!
              </button>
            </div>
          </div>
        )}

        {phase === "fry" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                {fryZoneUI === "raw"
                  ? "Počkej chvilku, až se nám hranolky usmaží do zelené zóny…"
                  : fryZoneUI === "golden"
                    ? "TEĎ, LÁSKO! Jsou krásně zlatavé a křupavé!"
                    : "POZOR! Rychle je vyndej, než nám shoří!"}
              </p>
              <button
                type="button"
                onClick={pullFriesOut}
                className={`font-pixel-title touch-manipulation flex w-full min-h-[46px] items-center justify-center text-xs font-bold uppercase tracking-wider ${
                  fryZoneUI === "raw" ? "pixel-btn-paper opacity-75" : "pixel-btn-play"
                }`}
              >
                {fryZoneUI === "raw" ? "⏳ Ještě se nám smaží…" : "🍟 Vyndat zlatavé hranolky!"}
              </button>
            </div>
          </div>
        )}

        {phase === "grill" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                Hlídej nám pánev a klepni na jídlo hned, jak naskočí zelený proužek!
              </p>
              <button
                type="button"
                onClick={takeReadyGrillItems}
                className={`font-pixel-title touch-manipulation flex w-full min-h-[46px] items-center justify-center text-xs font-bold uppercase tracking-wider ${
                  grillReadyCount > 0 ? "pixel-btn-play" : "pixel-btn-paper opacity-70"
                }`}
              >
                {grillReadyCount > 0
                  ? `🍽️ Sundat hotové z pánve (${grillReadyCount})`
                  : "🔥 Grilujeme… hlídej pánev!"}
              </button>
            </div>
          </div>
        )}

        {phase === "plate" && (
          <div className="absolute inset-x-0 bottom-0 z-30 p-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper p-3 text-center">
              {!platedAllUI ? (
                <>
                  <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                    Naskládej nám steak, hranolky i náš chlebový burger na talíř!
                  </p>
                  <button
                    type="button"
                    onClick={plateNextItem}
                    className="pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[46px] items-center justify-center text-xs font-bold uppercase tracking-wider"
                  >
                    🍽️ Dát na talíř
                  </button>
                </>
              ) : (
                <>
                  <p className="mb-2 text-xs font-semibold text-[#3d2516]">
                    A teď podrž tlačítko a nalij nám k večeři bílé vínko 🍷
                  </p>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      if (stateRef.current) stateRef.current.pouringWine = true;
                    }}
                    onPointerUp={() => {
                      if (stateRef.current) stateRef.current.pouringWine = false;
                    }}
                    onPointerCancel={() => {
                      if (stateRef.current) stateRef.current.pouringWine = false;
                    }}
                    className="pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[46px] items-center justify-center text-xs font-bold uppercase tracking-wider"
                  >
                    🍷 Drž a nalévej nám víno
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {phase === "burnt" && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText="🔥"
            title="Lásko, trošku jsme to přismahli! 🔥"
            subtitle={
              burntReasonUI ||
              "Nevadí, zkus to znovu!"
            }
            onRetry={startGame}
          />
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText="Hostina pro nás dva 🥩🍟🍷"
            visual={<WinFeastPhotoCanvas />}
            title="Kuchařka! 👩‍🍳"
            subtitle="NEJLEPŠÍ KUCHAŘKA 😌❤️"
            onRetry={startGame}
          />
        )}
      </div>
    </main>
  );
}
