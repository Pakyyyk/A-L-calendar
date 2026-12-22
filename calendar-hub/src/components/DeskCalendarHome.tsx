"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { months } from "@/data/months";
import { events, useCustomEvents } from "@/data/events";
import { ACHIEVEMENTS, useUnlockedAchievements } from "@/lib/achievements";
import { playSfx, setSoundMuted, useSoundMuted } from "@/lib/sound";
import {
  BOY_FRONT,
  BOY_PAL,
  GIRL_FRONT,
  GIRL_PAL,
  getSprite,
  pxLine,
} from "@/components/games/shared/pixelArt";
import DevToggle from "@/components/DevToggle";
import AchievementShelf from "@/components/AchievementShelf";

type Stage = "cover" | "opening" | "menu";

const CW = 180;
const OPEN_DURATION = 0.92; // délka animace přiblížení a otočení listů (v sekundách)

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
}

interface MemorySpotlight {
  emoji: string;
  label: string;
  subtitle: string;
  monthSlug: string;
  monthName: string;
}

// Drobné bitmapové písmo pro nápis "Leden" a "01" přímo na lednové kartičce (01.jpg)
const LEDEN_BITMAP = [
  "1000.000.001.000.000",
  "1000.111.001.111.110",
  "1000.111.111.111.101",
  "1000.100.101.100.101",
  "1111.011.111.011.101",
];

const ZERO_ONE_BITMAP = [
  "111.010",
  "101.110",
  "101.010",
  "101.010",
  "111.111",
];

export default function DeskCalendarHome() {
  const [stage, setStage] = useState<Stage>("cover");
  const [spotlight, setSpotlight] = useState<MemorySpotlight | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuScrollRef = useRef<HTMLElement>(null);
  const stageRef = useRef<Stage>("cover");
  const openTRef = useRef(0);

  const unlocked = useUnlockedAchievements();
  const customEvents = useCustomEvents();
  const soundMuted = useSoundMuted();

  const allEvents = useMemo(
    () => [...events, ...customEvents],
    [customEvents]
  );

  // Aktuální měsíc podle kalendáře v telefonu (0..11)
  const currentCalendarMonth = useMemo(() => {
    const idx = new Date().getMonth();
    return months[idx] ?? months[0];
  }, []);

  // Pokud se vracíme z konkrétního měsíce (/?open=1), rovnou ukážeme otevřené menu měsíců
  useEffect(() => {
    if (window.location.search.includes("open=1")) {
      stageRef.current = "menu";
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStage("menu");
    }
  }, []);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    if (stage === "menu") return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let CH = 320;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      CH = Math.max(
        270,
        Math.min(390, Math.round((CW * rect.height) / rect.width))
      );
      canvas.width = CW;
      canvas.height = CH;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // Jemná zlatavá zrnka prachu ve slunečním světle
    const motes: Mote[] = Array.from({ length: 16 }, (_, i) => ({
      x: (i * 23) % CW,
      y: 35 + ((i * 41) % 190),
      vx: 1.1 + (i % 3) * 0.4,
      vy: -0.45 - (i % 3) * 0.2,
      phase: i * 0.9,
      size: 1,
    }));

    const girlJanSprite = getSprite("home-jan-girl-front", GIRL_FRONT, GIRL_PAL);
    const boyJanSprite = getSprite("home-jan-boy-front", BOY_FRONT, BOY_PAL);
    const boyJanWhiteTeeSprite = getSprite("home-jan-boy-front-tee", BOY_FRONT, {
      ...BOY_PAL,
      r: "#f5f6fa",
    });

    const drawBitmapGlyph = (
      rows: string[],
      ox: number,
      oy: number,
      color: string
    ) => {
      ctx.fillStyle = color;
      rows.forEach((r, ry) => {
        for (let rx = 0; rx < r.length; rx++) {
          if (r[rx] === "1") ctx.fillRect(ox + rx, oy + ry, 1, 1);
        }
      });
    };

    // Věrné pixel-art vykreslení naší lednové stránky (public/calendar/01.jpg)
    const drawJanuaryCard = (
      x: number,
      y: number,
      w: number,
      h: number,
      shade = 0
    ) => {
      // Ostrý pixelový obrys kartičky
      ctx.fillStyle = "#1f1109";
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

      // Čistě bílý fotopapír (jako skutečný vytištěný kalendář 01.jpg)
      ctx.fillStyle =
        shade > 0.35 ? "#e6dfd2" : shade > 0.15 ? "#f2ece0" : "#fcfbf7";
      ctx.fillRect(x, y, w, h);

      // Jemný odlesk levé a horní hrany papíru
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x, y, w, 1);
      ctx.fillRect(x, y, 1, h);

      if (h < 40) return;

      /* --- 1. HORNÍ LEVÁ FOTKA Z 01.JPG (my dva venku před sgrafitovou fasádou) --- */
      const p1x = x + 5;
      const p1y = y + 5;
      const p1w = 43;
      const p1h = 27;

      // Zaoblený rámeček fotky 1
      ctx.fillStyle = "#d9d4cb";
      ctx.fillRect(p1x, p1y, p1w, p1h);
      // Světlá omítka domu vlevo + sgrafitová hnědo-krémová fasáda vpravo
      ctx.fillStyle = "#cfd7df";
      ctx.fillRect(p1x + 1, p1y + 1, 17, p1h - 2);
      ctx.fillStyle = "#b5aba0";
      ctx.fillRect(p1x + 4, p1y + 2, 2, 5);
      ctx.fillRect(p1x + 10, p1y + 2, 2, 5);

      // Sgrafitová psaníčka na fasádě za ní
      ctx.fillStyle = "#dfd5c7";
      ctx.fillRect(p1x + 18, p1y + 1, p1w - 19, p1h - 2);
      ctx.fillStyle = "#7d4f3e";
      for (let gy = p1y + 2; gy < p1y + p1h - 2; gy += 4) {
        for (let gx = p1x + 19; gx < p1x + p1w - 2; gx += 5) {
          ctx.fillRect(gx, gy, 3, 2);
          ctx.fillStyle = "#9e6b56";
          ctx.fillRect(gx + 1, gy + 2, 2, 1);
          ctx.fillStyle = "#7d4f3e";
        }
      }
      // Teple svítící okno v pravém horním rohu fotky 1
      ctx.fillStyle = "#e6eef5";
      ctx.fillRect(p1x + 31, p1y + 1, 7, 7);
      ctx.fillStyle = "#ffbe4f";
      ctx.fillRect(p1x + 33, p1y + 1, 4, 6);
      ctx.fillStyle = "#ffe596";
      ctx.fillRect(p1x + 34, p1y + 2, 2, 4);

      // My dva na fotce 1 ve stejném pixel-art stylu postaviček jako v lednové hře (SkatingGame.tsx)
      ctx.save();
      ctx.beginPath();
      ctx.rect(p1x + 1, p1y + 1, p1w - 2, p1h - 2);
      ctx.clip();

      const b1x = p1x + 7;
      const b1y = p1y + 7; // řádek 1 spritu začíná na p1y + 8 (18 px do p1y + 26, bez nožů bruslí)
      const g1x = p1x + 20;
      const g1y = p1y + 9; // Adélka o kousek nižší vedle něj, stejně jako na 01.jpg i v lednové hře

      ctx.drawImage(boyJanSprite, 0, 0, 10, 19, b1x, b1y, 10, 19);
      ctx.drawImage(girlJanSprite, 0, 0, 10, 17, g1x, g1y, 10, 17);

      // Spojené paže mezi námi jako v lednové hře
      pxLine(ctx, b1x + 9, b1y + 11, b1x + 11, b1y + 13, "#0f0c16");
      pxLine(ctx, b1x + 9, b1y + 12, b1x + 11, b1y + 14, BOY_PAL.J);
      pxLine(ctx, g1x, g1y + 10, b1x + 12, b1y + 13, "#0f0c16");
      pxLine(ctx, g1x, g1y + 11, b1x + 12, b1y + 14, GIRL_PAL.J);
      ctx.fillStyle = "#f6cfae";
      ctx.fillRect(b1x + 11, b1y + 13, 2, 2);
      ctx.restore();

      /* --- 2. PŘEKRÝVAJÍCÍ PRAVÁ DOLNÍ FOTKA Z 01.JPG (držíme se za ruce před cihlovou zdí s nápisem) --- */
      const p2x = x + 31;
      const p2y = y + 27;
      const p2w = 42;
      const p2h = 27;

      // Cihlové pozadí + prosklený vchod vpravo
      ctx.fillStyle = "#9e5a3c";
      ctx.fillRect(p2x, p2y, p2w, p2h);
      ctx.fillStyle = "#85472d";
      for (let by = p2y + 2; by < p2y + p2h; by += 3) {
        ctx.fillRect(p2x, by, 28, 1);
      }
      // Prosklené dveře vpravo vzadu
      ctx.fillStyle = "#303a45";
      ctx.fillRect(p2x + 27, p2y, 15, 18);
      ctx.fillStyle = "#8fb0c7";
      ctx.fillRect(p2x + 29, p2y + 1, 12, 14);
      // Svítící bílý šikmý neonový nápis nahoře uprostřed
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(p2x + 19, p2y + 5, 3, 2);
      ctx.fillRect(p2x + 22, p2y + 4, 3, 2);
      ctx.fillRect(p2x + 25, p2y + 2, 4, 2);
      ctx.fillRect(p2x + 29, p2y + 1, 3, 2);

      // My dva na fotce 2 (stejné pixel-art sprity z lednové hry + naše spojené ruce uprostřed)
      ctx.save();
      ctx.beginPath();
      ctx.rect(p2x + 1, p2y + 1, p2w - 2, p2h - 2);
      ctx.clip();

      const b2x = p2x + 4;
      const b2y = p2y + 7;
      const g2x = p2x + 27;
      const g2y = p2y + 9;

      ctx.drawImage(boyJanWhiteTeeSprite, 0, 0, 10, 19, b2x, b2y, 10, 19);
      ctx.drawImage(girlJanSprite, 0, 0, 10, 17, g2x, g2y, 10, 17);

      // Paže v černých bundách směřující k našim spojeným rukám uprostřed
      pxLine(ctx, b2x + 9, b2y + 11, p2x + 18, p2y + 19, "#0f0c16");
      pxLine(ctx, b2x + 9, b2y + 12, p2x + 18, p2y + 20, BOY_PAL.J);
      pxLine(ctx, g2x, g2y + 10, p2x + 22, p2y + 19, "#0f0c16");
      pxLine(ctx, g2x, g2y + 11, p2x + 22, p2y + 20, GIRL_PAL.J);

      // Naše spojené ruce v popředí uprostřed fotky 2 s pixelovým obrysem
      ctx.fillStyle = "#0f0c16";
      ctx.fillRect(p2x + 17, p2y + 17, 7, 6);
      ctx.fillStyle = "#f6cfae";
      ctx.fillRect(p2x + 18, p2y + 18, 5, 4);
      ctx.fillStyle = "#dfa887";
      ctx.fillRect(p2x + 19, p2y + 18, 1, 2);
      ctx.fillRect(p2x + 21, p2y + 18, 1, 2);
      ctx.restore();

      // Zaoblení rohů obou fotek 1px bílým papírem
      ctx.fillStyle = "#fcfbf7";
      ctx.fillRect(p1x, p1y, 1, 1);
      ctx.fillRect(p1x + p1w - 1, p1y, 1, 1);
      ctx.fillRect(p1x, p1y + p1h - 1, 1, 1);
      ctx.fillRect(p2x, p2y, 1, 1);
      ctx.fillRect(p2x + p2w - 1, p2y, 1, 1);
      ctx.fillRect(p2x, p2y + p2h - 1, 1, 1);
      ctx.fillRect(p2x + p2w - 1, p2y + p2h - 1, 1, 1);

      /* --- 3. SPODNÍ KALENDÁŘNÍ ČÁST Z 01.JPG ("Leden", "01" a mřížka 31 dní) --- */
      const headerY = y + 60;
      if (headerY + 42 < y + h) {
        // Nápis "Leden" vlevo a "01" vpravo
        drawBitmapGlyph(LEDEN_BITMAP, x + 7, headerY, "#221d1a");
        drawBitmapGlyph(ZERO_ONE_BITMAP, x + w - 14, headerY, "#8c5c42");

        // Tenká tmavá linka pod názvem měsíce
        const ruleY = headerY + 7;
        ctx.fillStyle = "#3b302a";
        ctx.fillRect(x + 6, ruleY, w - 12, 1);

        // Záhlaví dnů PO ÚT ST ČT PÁ SO NE
        const colLeft = x + 8;
        const colStep = 9;
        for (let c = 0; c < 7; c++) {
          ctx.fillStyle = c >= 5 ? "#a35f43" : "#756c65";
          ctx.fillRect(colLeft + c * colStep + 2, ruleY + 3, 3, 1);
        }

        // Jemné linky tabulky a 5 týdnů ledna (1. 1. začíná v pátek = sloupec 4, 31. 1. = neděle)
        const gridStartY = ruleY + 6;
        const rowStep = 6;
        ctx.fillStyle = "#ece6dc";
        for (let r = 0; r <= 5; r++) {
          ctx.fillRect(x + 6, gridStartY + r * rowStep, w - 12, 1);
        }
        for (let c = 1; c < 7; c++) {
          ctx.fillRect(colLeft + c * colStep - 1, gridStartY, 1, 5 * rowStep);
        }

        for (let r = 0; r < 5; r++) {
          const ry = gridStartY + r * rowStep + 2;
          for (let c = 0; c < 7; c++) {
            if (r === 0 && c < 4) continue; // 1. leden je v pátek (sloupec 4)
            const cx = colLeft + c * colStep + 2;
            const isAnniversary = r === 4 && c === 6; // 31. leden
            ctx.fillStyle = isAnniversary
              ? "#c94e4e"
              : c >= 5
                ? "#a86448"
                : "#3b332e";
            ctx.fillRect(cx, ry, r >= 1 && c <= 3 ? 3 : 2, 2);
          }
        }
      }
    };

    // Zjednodušené stránky dalších měsíců viditelné jen zlomek sekundy během animace listování
    const drawFlippingMonthCard = (
      x: number,
      y: number,
      w: number,
      h: number,
      monthNum: string,
      stampCol: string,
      shade = 0
    ) => {
      if (monthNum === "01") {
        drawJanuaryCard(x, y, w, h, shade);
        return;
      }

      ctx.fillStyle = "#1f1109";
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle =
        shade > 0.35 ? "#e3dcd0" : shade > 0.15 ? "#efe9de" : "#fcfbf7";
      ctx.fillRect(x, y, w, h);

      if (h < 28) return;
      const ph = Math.max(8, Math.round(h * 0.24));
      ctx.fillStyle = "#9ab8d4";
      ctx.fillRect(x + 6, y + 6, 36, ph);
      ctx.fillStyle = "#e2b494";
      ctx.fillRect(x + 30, y + 6 + Math.round(ph * 0.65), 38, ph);

      const ruleY = y + Math.round(h * 0.62);
      if (ruleY + 12 < y + h) {
        ctx.fillStyle = "#2b231e";
        ctx.fillRect(x + 7, ruleY - 5, 18, 3);
        ctx.fillStyle = stampCol;
        ctx.fillRect(x + w - 13, ruleY - 5, 6, 3);
        ctx.fillStyle = "#3b302a";
        ctx.fillRect(x + 6, ruleY, w - 12, 1);
      }
    };

    // Pixel-art červená růže v minimalistické skleněné vázičce (vlevo na stole)
    const drawRedRoseProp = (rx: number, deskY: number) => {
      // Stín na stole
      ctx.fillStyle = "rgba(18, 8, 3, 0.38)";
      ctx.fillRect(rx - 1, deskY + 1, 11, 2);

      // Úzká čirá vázička s vodou
      const vy = deskY - 12;
      ctx.fillStyle = "#1f1109";
      ctx.fillRect(rx + 1, vy, 7, 13);
      ctx.fillStyle = "#cce3f0";
      ctx.fillRect(rx + 2, vy + 1, 5, 11);
      ctx.fillStyle = "#93bed6";
      ctx.fillRect(rx + 2, vy + 5, 5, 7);
      // Stonek uvnitř i nad vázičkou
      ctx.fillStyle = "#2e6330";
      ctx.fillRect(rx + 4, vy + 2, 1, 10);
      ctx.fillStyle = "#3b7d3c";
      ctx.fillRect(rx + 4, vy - 12, 2, 12);
      // Odlesk skla vázičky
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(rx + 2, vy + 2, 1, 9);

      // Zelené lístky růže
      ctx.fillStyle = "#254d26";
      ctx.fillRect(rx + 1, vy - 6, 3, 3);
      ctx.fillRect(rx + 6, vy - 8, 3, 3);
      ctx.fillStyle = "#529e52";
      ctx.fillRect(rx + 1, vy - 6, 3, 2);
      ctx.fillRect(rx + 6, vy - 8, 3, 2);

      // Květ sytě rudé pixel-art růže
      const bx = rx + 1;
      const by = vy - 19;
      ctx.fillStyle = "#1f1109";
      ctx.fillRect(bx, by + 1, 8, 6);
      ctx.fillRect(bx + 1, by, 6, 8);
      // Kalich
      ctx.fillStyle = "#3b7d3c";
      ctx.fillRect(bx + 2, by + 7, 4, 1);
      // Okvětní lístky růže (vrstvená rudá)
      ctx.fillStyle = "#871423";
      ctx.fillRect(bx + 1, by + 1, 6, 6);
      ctx.fillStyle = "#c9243b";
      ctx.fillRect(bx + 1, by + 1, 6, 4);
      ctx.fillRect(bx + 2, by + 5, 4, 1);
      ctx.fillStyle = "#f24e64";
      ctx.fillRect(bx + 2, by + 1, 2, 2);
      ctx.fillRect(bx + 5, by + 2, 1, 2);
      ctx.fillStyle = "#ff8fa0";
      ctx.fillRect(bx + 2, by + 1, 1, 1);
    };

    // Pixel-art modrý karton Hochwald Eiskaffee (Tetra Pak krabice vpravo na stole)
    const drawEiskaffeeProp = (ex: number, deskY: number) => {
      const cw = 13;
      const ch = 22;
      const cy = deskY - ch + 1;

      // Stín pod krabicí na stole
      ctx.fillStyle = "rgba(18, 8, 3, 0.42)";
      ctx.fillRect(ex - 1, deskY + 1, cw + 3, 2);

      // Bílé šroubovací víčko nahoře na Tetra Pak kartonu
      ctx.fillStyle = "#1f1109";
      ctx.fillRect(ex + 2, cy - 3, 5, 3);
      ctx.fillStyle = "#f5f9ff";
      ctx.fillRect(ex + 3, cy - 2, 3, 2);
      ctx.fillStyle = "#cbdcf0";
      ctx.fillRect(ex + 5, cy - 2, 1, 2);

      // Horní šikmý sklad Tetra Pak krabice
      ctx.fillStyle = "#1f1109";
      ctx.fillRect(ex + 1, cy - 1, cw - 2, 2);
      ctx.fillRect(ex, cy, cw, ch);

      // Horní světle modrá plocha kartonu (přeložený vršek)
      ctx.fillStyle = "#6bb5f5";
      ctx.fillRect(ex + 1, cy, cw - 2, 2);

      // Pravá 3D boční hrana krabice (tmavší královská modrá)
      ctx.fillStyle = "#0f3f82";
      ctx.fillRect(ex + cw - 3, cy + 2, 2, ch - 3);

      // Hlavní přední stěna modrého kartonu Hochwald Eiskaffee
      const fw = cw - 4; // 9px šířka čelní etikety
      ctx.fillStyle = "#175bb5";
      ctx.fillRect(ex + 1, cy + 2, fw, ch - 3);

      // Světle modrý ledový přechod v horní části etikety + jemný lesk hrany
      ctx.fillStyle = "#3a89e6";
      ctx.fillRect(ex + 1, cy + 2, fw, 5);
      ctx.fillStyle = "#82c5ff";
      ctx.fillRect(ex + 1, cy + 2, 1, ch - 3);

      // Drobné červeno-bílé logo Hochwald nahoře uprostřed
      ctx.fillStyle = "#d42c34";
      ctx.fillRect(ex + 4, cy + 3, 3, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ex + 5, cy + 3, 1, 1);

      // Výrazný bílý pruh nápisu "EISKAFFEE" s modro-tmavým písmem
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ex + 1, cy + 7, fw, 4);
      ctx.fillStyle = "#1554a6";
      ctx.fillRect(ex + 2, cy + 8, 2, 2);
      ctx.fillStyle = "#1f1612";
      ctx.fillRect(ex + 5, cy + 8, 4, 2);

      // Obrázek sklenice ledové kávy se šlehačkou na spodní polovině modrého kartonu
      // Krémová šlehačka nahoře na obrázku
      ctx.fillStyle = "#fff6e5";
      ctx.fillRect(ex + 4, cy + 12, 3, 2);
      ctx.fillRect(ex + 3, cy + 13, 5, 1);
      // Vrstvená ledová káva (espresso + mléčná káva)
      ctx.fillStyle = "#5c3016";
      ctx.fillRect(ex + 3, cy + 14, 5, 3);
      ctx.fillStyle = "#9c6338";
      ctx.fillRect(ex + 3, cy + 17, 5, 2);
      ctx.fillStyle = "#e6cfa8";
      ctx.fillRect(ex + 4, cy + 15, 2, 1);
      // Světle modrý podstavec skleničky / ledový akcent dole
      ctx.fillStyle = "#bfe3ff";
      ctx.fillRect(ex + 3, cy + 19, 5, 1);
    };

    let t = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      let openP = 0;
      if (stageRef.current === "opening") {
        openTRef.current += dt;
        openP = clamp01(openTRef.current / OPEN_DURATION);
        if (openP >= 1) {
          stageRef.current = "menu";
          setStage("menu");
          return;
        }
      }

      ctx.imageSmoothingEnabled = false;

      const deskY = Math.round(CH * 0.75);
      // Realistický menší a užší dřevěný stojánek než samotné fotokartičky!
      const cardW = 78;
      const cardH = 110;
      const cardX = Math.round(CW / 2 - cardW / 2);

      const bw = 46; // výrazně užší než kartička (78px)
      const bh = 10; // nízký minimalistický dřevěný bloček
      const bx = Math.round(CW / 2 - bw / 2);
      const blockY = deskY - bh + 2;
      const cardY = blockY - cardH + 3;

      const zoom = 1 + easeInOut(openP) * 1.68;
      const focusX = CW / 2;
      const focusY = cardY + cardH * 0.48;

      ctx.save();
      ctx.translate(CW / 2, CH / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(
        -focusX - (CW / 2 - focusX) * (1 / zoom),
        -focusY - (CH / 2 - focusY) * (1 / zoom)
      );

      /* 1. Čistá minimalistická teplá stěna v pozadí */
      ctx.fillStyle = "#301d13";
      ctx.fillRect(0, 0, CW, deskY);
      ctx.fillStyle = "#372217";
      ctx.fillRect(0, 0, CW, Math.round(deskY * 0.55));

      /* 2. Minimalistická deska dřevěného stolu */
      ctx.fillStyle = "#1d0f08";
      ctx.fillRect(0, deskY - 1, CW, 1);
      ctx.fillStyle = "#8a5a36";
      ctx.fillRect(0, deskY, CW, 3);
      ctx.fillStyle = "#5c3a22";
      ctx.fillRect(0, deskY + 3, CW, CH - deskY);

      ctx.fillStyle = "#4d2f1b";
      for (let y = deskY + 11; y < CH; y += 13) {
        ctx.fillRect(0, y, CW, 1);
      }

      // Teplé světlo na stole přímo pod kalendářem
      ctx.fillStyle = "rgba(255, 218, 148, 0.11)";
      ctx.fillRect(36, deskY + 3, 108, 20);

      /* 3. Minimalistické doplňky: rudá růže vlevo & Eiskaffee vpravo */
      drawRedRoseProp(19, deskY);
      drawEiskaffeeProp(149, deskY);

      /* 4. Kompaktní realistický dřevěný stojánek + štos 12 kartiček */
      // Stín pod kartičkou a malým dřevěným stojánkem
      ctx.fillStyle = "rgba(16, 7, 3, 0.45)";
      ctx.fillRect(bx - 4, blockY + bh, bw + 10, 3);

      // Zadní hrana malého dřevěného stojánku
      ctx.fillStyle = "#1f1109";
      ctx.fillRect(bx + 1, blockY - 2, bw - 2, 3);
      ctx.fillStyle = "#6e4427";
      ctx.fillRect(bx + 2, blockY - 1, bw - 4, 2);

      // Úhledný štos zbylých 11 bílých kartiček za lednem
      const stackShades = ["#cfc6b8", "#ddd5c7", "#ebe4d8"];
      for (let i = stackShades.length - 1; i >= 0; i--) {
        const off = i + 1;
        const sx = cardX + off;
        const sy = cardY - off * 2;
        ctx.fillStyle = "#1f1109";
        ctx.fillRect(sx - 1, sy - 1, cardW + 2, cardH + 2);
        ctx.fillStyle = stackShades[i];
        ctx.fillRect(sx, sy, cardW, cardH);
      }

      // Hlavní přední kartička (Leden = věrný pixel-art 01.jpg)
      const flipCount = 4;
      const activeFlipIdx =
        openP > 0 ? Math.min(flipCount - 1, Math.floor(openP * flipCount)) : -1;
      const revealedMonth =
        months[Math.min(months.length - 1, activeFlipIdx + 1)];

      drawFlippingMonthCard(
        cardX,
        cardY,
        cardW,
        cardH,
        revealedMonth.number,
        revealedMonth.stamp,
        0
      );

      // Plynulé sklopení listů při kliknutí na kalendář
      if (openP > 0 && activeFlipIdx >= 0) {
        const localP = clamp01(openP * flipCount - activeFlipIdx);
        const flippingMonth = months[activeFlipIdx];
        const pivotY = blockY + 2;

        if (localP < 0.55) {
          const k = localP / 0.55;
          const curH = Math.max(10, Math.round(cardH * Math.cos(k * 1.38)));
          const widen = Math.round(k * 4);
          drawFlippingMonthCard(
            cardX - widen,
            pivotY - curH,
            cardW + widen * 2,
            curH,
            flippingMonth.number,
            flippingMonth.stamp,
            k * 0.45
          );
        } else {
          const k = (localP - 0.55) / 0.45;
          const dropH = Math.round(14 + k * 44);
          const widen = 4 + Math.round(k * 4);
          ctx.globalAlpha = 1 - k * 0.75;
          ctx.fillStyle = "#1f1109";
          ctx.fillRect(
            cardX - widen - 1,
            pivotY - 1,
            cardW + widen * 2 + 2,
            dropH + 2
          );
          ctx.fillStyle = "#ece3d2";
          ctx.fillRect(cardX - widen, pivotY, cardW + widen * 2, dropH);
          ctx.globalAlpha = 1;
        }
      }

      /* Přední hrana malého dřevěného stojánku (výrazně menší než samotná kartička!) */
      ctx.fillStyle = "#1b0d06";
      ctx.fillRect(bx + 2, blockY, bw - 4, 2);

      ctx.fillStyle = "#1f1109";
      ctx.fillRect(bx, blockY + 1, bw, bh - 1);

      // Světlá dubová horní hrana stojánku
      ctx.fillStyle = "#d49a62";
      ctx.fillRect(bx + 1, blockY + 2, bw - 2, 2);
      // Čelo stojánku s jemnou kresbou dřeva
      ctx.fillStyle = "#96613a";
      ctx.fillRect(bx + 1, blockY + 4, bw - 2, bh - 5);
      ctx.fillStyle = "#7a4c2a";
      ctx.fillRect(bx + 4, blockY + 6, 11, 1);
      ctx.fillRect(bx + bw - 16, blockY + 7, 12, 1);

      // Drobné vygravírované srdíčko uprostřed malého dřevěného stojánku
      const midX = Math.round(CW / 2);
      ctx.fillStyle = "#e07263";
      ctx.fillRect(midX - 1, blockY + 5, 1, 1);
      ctx.fillRect(midX + 1, blockY + 5, 1, 1);
      ctx.fillRect(midX - 1, blockY + 6, 3, 1);
      ctx.fillRect(midX, blockY + 7, 1, 1);

      /* 5. Jemný sluneční paprsek shora zleva */
      const pulse = 0.9 + 0.1 * Math.sin(t * 1.2);
      ctx.fillStyle = `rgba(255, 228, 160, ${(0.065 * pulse).toFixed(3)})`;
      for (let y = 0; y < CH; y += 2) {
        const p = y / CH;
        const lx = Math.round(12 + 34 * p);
        const rx = Math.round(62 + 86 * p);
        ctx.fillRect(lx, y, rx - lx, 2);
      }

      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > CW - 6 || m.y < 14) {
          m.x = 10 + ((m.x * 13) % 70);
          m.y = 160 + ((m.y * 17) % 80);
        }
        const twinkle =
          0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.2 + m.phase));
        ctx.fillStyle = `rgba(255, 240, 192, ${twinkle.toFixed(2)})`;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }

      ctx.restore();

      if (openP > 0.72) {
        const fade = clamp01((openP - 0.72) / 0.28);
        ctx.fillStyle = `rgba(43, 27, 18, ${fade.toFixed(3)})`;
        ctx.fillRect(0, 0, CW, CH);
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [stage]);

  const handleOpenCalendar = () => {
    if (stage !== "cover") return;
    playSfx("flip");
    openTRef.current = 0;
    stageRef.current = "opening";
    setStage("opening");
  };

  const handleCloseToCover = () => {
    playSfx("tap");
    if (window.location.search.includes("open=1")) {
      window.history.replaceState(null, "", "/");
    }
    openTRef.current = 0;
    stageRef.current = "cover";
    setStage("cover");
  };

  const scrollToAchievements = () => {
    playSfx("tap");
    const el = document.getElementById("achievementy");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const pickRandomMemory = () => {
    playSfx("event");
    const pool: MemorySpotlight[] = [];

    // Vlastní události + odemčené achievementy + lednové/aktuální vzpomínky
    const nowMonthIdx = new Date().getMonth();
    allEvents.forEach((ev) => {
      const m = months[ev.monthIndex];
      if (!m) return;
      if (ev.isCustom || ev.monthIndex <= nowMonthIdx || unlocked.includes(m.slug)) {
        pool.push({
          emoji: ev.emoji,
          label: ev.title,
          subtitle: `${ev.day}. ${ev.monthIndex + 1}. • ${m.name}`,
          monthSlug: m.slug,
          monthName: m.name,
        });
      }
    });

    ACHIEVEMENTS.forEach((ach) => {
      if (unlocked.includes(ach.monthSlug)) {
        pool.push({
          emoji: "🏆",
          label: ach.title,
          subtitle: `Splněná hra • ${ach.monthName}`,
          monthSlug: ach.monthSlug,
          monthName: ach.monthName,
        });
      }
    });

    if (pool.length === 0) {
      const jan = months[0];
      setSpotlight({
        emoji: "❤️",
        label: "Začátek našeho kalendáře A + L",
        subtitle: "Leden • Tady to u nás začalo ♥",
        monthSlug: jan.slug,
        monthName: jan.name,
      });
      return;
    }

    const picked = pool[Math.floor(Math.random() * pool.length)];
    setSpotlight(picked);
  };

  /* ---------- OTEVŘENÉ PIXEL-ART MENU S MĚSÍCEMA (S PLYNULÝM MOBILNÍM SCROLLOVÁNÍM) ---------- */
  if (stage === "menu") {
    return (
      <main
        ref={menuScrollRef}
        style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}
        className="wood-desk-bg fixed inset-0 h-[100dvh] w-full overflow-y-auto overflow-x-hidden overscroll-y-contain px-3.5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(3.5rem,calc(env(safe-area-inset-bottom)+1.5rem))]"
      >
        <div className="mx-auto max-w-md pb-6 sm:max-w-2xl">
          {/* Dřevěná hlavička menu */}
          <header className="pixel-wood mb-3.5 flex items-center justify-between gap-2 px-3 py-2.5">
            <button
              type="button"
              onClick={handleCloseToCover}
              aria-label="Zpět na pohled na kalendář"
              className="pixel-btn-minimal font-pixel-title touch-manipulation px-2.5 py-1.5 text-[10px] uppercase tracking-wider"
            >
              ← Stojánek
            </button>

            <div className="text-center">
              <h1 className="font-pixel-title text-sm font-bold tracking-widest text-[#fff3d6] drop-shadow-[2px_2px_0_#1a0d06]">
                KALENDÁŘ
              </h1>
              <p className="font-pixel-title mt-0.5 text-[10px] tracking-[0.22em] text-[#f0b49e]">
                A + L • 2027
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !soundMuted;
                  setSoundMuted(next);
                  if (!next) playSfx("tap");
                }}
                aria-label={soundMuted ? "Zapnout zvuky" : "Vypnout zvuky"}
                title={soundMuted ? "Zapnout retro zvuky" : "Vypnout retro zvuky"}
                className="pixel-btn-minimal font-pixel-title touch-manipulation inline-flex h-7 w-7 items-center justify-center text-xs"
              >
                {soundMuted ? "🔇" : "🔊"}
              </button>

              <button
                type="button"
                onClick={scrollToAchievements}
                aria-label="Přejít dolů na achievementy"
                title="Achievementy"
                className="pixel-btn-minimal font-pixel-title touch-manipulation inline-flex h-7 items-center gap-1 px-2 text-[10px] font-bold text-[#ffd86b]"
              >
                <span>★</span>
                <span>{unlocked.length}</span>
              </button>
            </div>
          </header>

          {/* Rychlá lišta: Aktuální měsíc + Náhodná vzpomínka */}
          <div className="mb-4 flex gap-2">
            <Link
              href={`/${currentCalendarMonth.slug}/`}
              onClick={() => playSfx("tap")}
              className="pixel-btn-minimal font-pixel-title touch-manipulation flex flex-1 items-center justify-center gap-1.5 px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider"
            >
              <span>📅</span>
              <span>Náš dnešní měsíc ({currentCalendarMonth.name})</span>
            </Link>
            <button
              type="button"
              onClick={pickRandomMemory}
              className="pixel-btn-minimal font-pixel-title touch-manipulation flex items-center justify-center gap-1.5 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#f5d7a1]"
            >
              <span>🎲</span>
              <span>Vzpomínka ♥</span>
            </button>
          </div>

          {/* Kartička náhodné vzpomínky */}
          {spotlight && (
            <div className="animate-sheet-up pixel-paper mb-4 flex items-center gap-3 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#24130b] bg-[#fffaf0] text-xl">
                {spotlight.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-pixel-title text-[9px] font-bold uppercase tracking-widest text-[#8e3333]">
                  {spotlight.subtitle}
                </p>
                <p className="truncate text-sm font-bold text-[#2b190e]">
                  {spotlight.label}
                </p>
              </div>
              <Link
                href={`/${spotlight.monthSlug}/`}
                className="pixel-btn-play font-pixel-title shrink-0 px-2.5 py-1.5 text-[10px] font-bold uppercase"
              >
                Otevřít
              </Link>
              <button
                type="button"
                onClick={() => setSpotlight(null)}
                aria-label="Zavřít vzpomínku"
                className="font-pixel-title px-1 text-xs font-bold text-[#7d5e42]"
              >
                ✕
              </button>
            </div>
          )}

          {/* 12 měsíčních kartiček rozložených na dřevěném stole */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {months.map((month, idx) => {
              const hasAchievement = unlocked.includes(month.slug);
              const monthEventCount = allEvents.filter(
                (e) => e.monthIndex === month.monthIndex
              ).length;

              return (
                <Link
                  key={month.slug}
                  href={`/${month.slug}/`}
                  onClick={() => playSfx("tap")}
                  style={{ animationDelay: `${idx * 24}ms` }}
                  className="animate-card-deal pixel-paper touch-manipulation group relative flex flex-col justify-between p-3.5 transition-transform active:translate-x-[2px] active:translate-y-[2px]"
                >
                  <div className="flex items-start justify-between">
                    <span
                      style={{ backgroundColor: month.stamp }}
                      className="font-pixel-title inline-block border-2 border-[#24130b] px-2 py-0.5 text-[11px] font-bold text-[#fff9ef] shadow-[2px_2px_0_#24130b]"
                    >
                      {month.number}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {monthEventCount > 0 && (
                        <span
                          title={`${monthEventCount} událostí`}
                          className="font-pixel-title border border-[#a88f6a] bg-[#efe0c0] px-1.5 py-0.5 text-[9px] font-bold text-[#5c3e28]"
                        >
                          ♥ {monthEventCount}
                        </span>
                      )}
                      {hasAchievement ? (
                        <span
                          title="Hra dohrána!"
                          className="font-pixel-title border border-[#24130b] bg-[#f5c23b] px-1.5 py-0.5 text-[9px] font-bold text-[#24130b]"
                        >
                          ★
                        </span>
                      ) : (
                        <div
                          aria-hidden="true"
                          className="grid grid-cols-4 gap-[2px] pt-1 opacity-45"
                        >
                          {Array.from({ length: 8 }).map((_, dotIdx) => (
                            <span
                              key={dotIdx}
                              className={`h-[3px] w-[3px] ${
                                dotIdx === 7 ? "bg-[#c94e4e]" : "bg-[#6e4c34]"
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 border-t-2 border-dashed border-[#d8c29d] pt-2">
                    <h2 className="text-lg font-bold leading-tight tracking-wide text-[#2b190e]">
                      {month.name}
                    </h2>
                  </div>
                </Link>
              );
            })}
          </section>

          <AchievementShelf />

          <DevToggle />
        </div>
      </main>
    );
  }

  /* ---------- ÚVODNÍ MINIMALISTICKÝ POHLED NA NÁŠ STOLNÍ KALENDÁŘ ---------- */
  return (
    <main
      onClick={handleOpenCalendar}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleOpenCalendar();
      }}
      aria-label="Otevřít náš kalendář A + L"
      className="fixed inset-0 flex cursor-pointer justify-center overflow-hidden bg-[#22140c] select-none focus:outline-none"
    >
      <div ref={wrapRef} className="relative h-full w-full max-w-[480px]">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: "pixelated" }}
        />

        {/* Nápisy KALENDÁŘ / A + L nahoře a klikni dole */}
        <div
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-4 pt-[max(2.6rem,env(safe-area-inset-top))] pb-[max(2.2rem,env(safe-area-inset-bottom))] transition-opacity duration-300 ${
            stage === "opening" ? "opacity-0" : "opacity-100"
          }`}
        >
          <header className="text-center">
            <h1 className="font-pixel-title text-3xl font-bold tracking-[0.14em] text-[#fff4d9] drop-shadow-[3px_3px_0_#1c0f08] sm:text-4xl">
              KALENDÁŘ
            </h1>
            <p className="font-pixel-title mt-1.5 text-lg font-bold tracking-[0.26em] text-[#f4b39c] drop-shadow-[2px_2px_0_#1c0f08]">
              A + L
            </p>
          </header>

          <p className="font-pixel-title animate-click-blink border-2 border-[#6e4a33] bg-[#2e1c12]/90 px-4 py-1.5 text-xs tracking-[0.24em] text-[#f7e5c4] shadow-[3px_3px_0_#140a05]">
            klikni
          </p>
        </div>
      </div>
    </main>
  );
}
