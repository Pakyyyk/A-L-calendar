"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { months } from "@/data/months";
import DevToggle from "@/components/DevToggle";
import AchievementShelf from "@/components/AchievementShelf";

type Stage = "cover" | "opening" | "menu";

const CW = 160;
const OPEN_DURATION = 0.95; // délka animace přiblížení a otočení listů (v sekundách)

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

export default function DeskCalendarHome() {
  const [stage, setStage] = useState<Stage>("cover");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage>("cover");
  const openTRef = useRef(0);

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

    let CH = 284;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      CH = Math.max(240, Math.min(360, Math.round((CW * rect.height) / rect.width)));
      canvas.width = CW;
      canvas.height = CH;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // Prachová zrnka plovoucí ve slunečních paprscích
    const motes: Mote[] = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 19) % CW,
      y: 25 + ((i * 37) % 195),
      vx: 1.4 + (i % 3) * 0.5,
      vy: -0.6 - (i % 4) * 0.25,
      phase: i * 0.8,
      size: i % 5 === 0 ? 2 : 1,
    }));

    // Vykreslí jednu kartičku měsíce (přední nebo otáčející se list)
    const drawCalendarSheet = (
      x: number,
      y: number,
      w: number,
      h: number,
      monthNum: string,
      stampCol: string,
      shade = 0
    ) => {
      // Černý pixel obrys
      ctx.fillStyle = "#22120a";
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

      // Papír (při otáčení listu lehce ztmavne)
      ctx.fillStyle = shade > 0.35 ? "#e3cfa9" : shade > 0.15 ? "#efe0c0" : "#fbf2df";
      ctx.fillRect(x, y, w, h);

      // Světlá hrana papíru nahoře a vlevo
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect(x, y, w, 1);
      ctx.fillRect(x, y, 1, h);

      if (h < 22) return;

      const innerY = y + 4;
      const photoH = Math.max(6, Math.round(h * 0.24));

      // 1. malá fotka (vlevo nahoře) – my dva vedle sebe
      const p1x = x + 4;
      const p1y = innerY;
      const p1w = 24;
      ctx.fillStyle = "#3a2518";
      ctx.fillRect(p1x - 1, p1y - 1, p1w + 2, photoH + 2);
      ctx.fillStyle = "#b9d4e8";
      ctx.fillRect(p1x, p1y, p1w, photoH);
      if (photoH >= 12) {
        // Siluety nás dvou (hnědé vlasy, černé bundy)
        ctx.fillStyle = "#5c341d";
        ctx.fillRect(p1x + 5, p1y + 3, 5, 4);
        ctx.fillStyle = "#f4cba8";
        ctx.fillRect(p1x + 5, p1y + 6, 5, 4);
        ctx.fillStyle = "#282834";
        ctx.fillRect(p1x + 4, p1y + 10, 7, Math.max(2, photoH - 10));

        ctx.fillStyle = "#6e3f24";
        ctx.fillRect(p1x + 13, p1y + 4, 6, 7);
        ctx.fillStyle = "#f4cba8";
        ctx.fillRect(p1x + 14, p1y + 6, 4, 4);
        ctx.fillStyle = "#282834";
        ctx.fillRect(p1x + 13, p1y + 10, 6, Math.max(2, photoH - 10));
      }

      // 2. malá fotka (překrývající vpravo níž) – se srdíčkem
      const p2x = x + 22;
      const p2y = innerY + Math.round(photoH * 0.62);
      const p2w = 30;
      if (p2y + photoH < y + h - 18) {
        ctx.fillStyle = "#3a2518";
        ctx.fillRect(p2x - 1, p2y - 1, p2w + 2, photoH + 2);
        ctx.fillStyle = "#e6b98a";
        ctx.fillRect(p2x, p2y, p2w, photoH);
        // Malé pixel srdíčko uprostřed fotky
        const hx = p2x + 13;
        const hy = p2y + Math.max(2, Math.floor(photoH / 2) - 2);
        ctx.fillStyle = "#d1495b";
        ctx.fillRect(hx, hy, 2, 2);
        ctx.fillRect(hx + 3, hy, 2, 2);
        ctx.fillRect(hx - 1, hy + 1, 7, 2);
        ctx.fillRect(hx + 1, hy + 3, 3, 1);
        ctx.fillRect(hx + 2, hy + 4, 1, 1);
      }

      // Oddělovací linka a hlavička měsíce
      const gridTop = y + Math.round(h * 0.58);
      if (gridTop + 14 < y + h) {
        ctx.fillStyle = "#6b4c35";
        ctx.fillRect(x + 5, gridTop - 5, 16, 2);

        // Barevný štítek čísla měsíce vpravo
        ctx.fillStyle = stampCol;
        ctx.fillRect(x + w - 12, gridTop - 6, 7, 4);
        if (monthNum === "01") {
          ctx.fillStyle = "#fff9ef";
          ctx.fillRect(x + w - 8, gridTop - 5, 1, 2);
        }

        ctx.fillStyle = "#cbb592";
        ctx.fillRect(x + 4, gridTop - 1, w - 8, 1);

        // Miniaturní mřížka dní v kalendáři (7 sloupců × 5 řádků)
        for (let r = 0; r < 5; r++) {
          const ry = gridTop + 2 + r * 4;
          if (ry + 2 > y + h - 3) break;
          for (let c = 0; c < 7; c++) {
            if (r === 0 && c < 3) continue;
            if (r === 4 && c > 4) continue;
            const cx = x + 6 + c * 7;
            // Zvýrazněný 31. leden (výročí) červeným bodem
            const isSpecial = monthNum === "01" && r === 4 && c === 4;
            ctx.fillStyle = isSpecial
              ? "#d1495b"
              : c >= 5
                ? "#c46d5e"
                : "#7c6248";
            ctx.fillRect(cx, ry, 2, isSpecial ? 2 : 1);
          }
        }
      }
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

      const deskY = Math.round(CH * 0.72);
      const blockY = deskY - 6;
      const cardW = 58;
      const cardH = 82;
      const cardX = Math.round(CW / 2 - cardW / 2);
      const cardY = blockY - cardH + 6;

      // Kamera: při otevření se plynule přiblíží přímo na kartičky v bločku
      const zoom = 1 + easeInOut(openP) * 1.75;
      const focusX = CW / 2;
      const focusY = cardY + cardH * 0.48;

      ctx.save();
      ctx.translate(CW / 2, CH / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-focusX - (CW / 2 - focusX) * (1 / zoom), -focusY - (CH / 2 - focusY) * (1 / zoom));

      /* 1. Útulná stěna pokoje v pozadí */
      ctx.fillStyle = "#362116";
      ctx.fillRect(0, 0, CW, deskY);
      // Jemné dřevěné obložení stěny
      for (let x = 8; x < CW; x += 20) {
        ctx.fillStyle = "#2e1b11";
        ctx.fillRect(x, 0, 1, deskY);
        ctx.fillStyle = "#3f271b";
        ctx.fillRect(x + 1, 0, 1, deskY);
      }

      // Okraj slunečného okna vlevo nahoře (zdroj paprsků)
      ctx.fillStyle = "#5c3a23";
      ctx.fillRect(0, 18, 12, 74);
      ctx.fillStyle = "#22120a";
      ctx.fillRect(12, 18, 1, 74);
      ctx.fillRect(0, 92, 14, 2);
      ctx.fillStyle = "#fff2c6";
      ctx.fillRect(0, 22, 8, 30);
      ctx.fillRect(0, 56, 8, 32);
      ctx.fillStyle = "#7a4e30";
      ctx.fillRect(8, 20, 3, 70);

      /* 2. Dřevěný stůl */
      ctx.fillStyle = "#211109";
      ctx.fillRect(0, deskY - 1, CW, 1);
      ctx.fillStyle = "#8a5a36";
      ctx.fillRect(0, deskY, CW, 3);
      ctx.fillStyle = "#5e3b23";
      ctx.fillRect(0, deskY + 3, CW, CH - deskY);

      // Kresba dřeva na stole
      ctx.fillStyle = "#4e301c";
      for (let y = deskY + 9; y < CH; y += 11) {
        ctx.fillRect(0, y, CW, 1);
      }
      ctx.fillStyle = "#6e462b";
      ctx.fillRect(12, deskY + 14, 42, 1);
      ctx.fillRect(96, deskY + 22, 50, 1);
      ctx.fillRect(26, deskY + 34, 68, 1);

      // Sluncem osvětlené místo na desce stolu pod kalendářem
      ctx.fillStyle = "rgba(255, 214, 138, 0.14)";
      ctx.fillRect(28, deskY + 3, 104, 24);
      ctx.fillStyle = "rgba(255, 226, 164, 0.12)";
      ctx.fillRect(40, deskY + 6, 80, 16);

      /* Drobné útulné detaily na stole (rostlinka vlevo, hrneček se srdíčkem vpravo) */
      // Květináček vlevo
      const px = 14;
      const py = deskY - 9;
      ctx.fillStyle = "rgba(20,10,5,0.38)";
      ctx.fillRect(px, py + 11, 13, 2);
      ctx.fillStyle = "#22120a";
      ctx.fillRect(px, py, 11, 11);
      ctx.fillStyle = "#b55c38";
      ctx.fillRect(px + 1, py + 1, 9, 3);
      ctx.fillStyle = "#9c4b2b";
      ctx.fillRect(px + 2, py + 4, 7, 6);
      // Lístky
      ctx.fillStyle = "#4d8a52";
      ctx.fillRect(px + 4, py - 6, 3, 6);
      ctx.fillRect(px + 1, py - 4, 3, 3);
      ctx.fillRect(px + 7, py - 5, 3, 3);
      ctx.fillStyle = "#74b572";
      ctx.fillRect(px + 5, py - 6, 1, 4);
      ctx.fillRect(px + 2, py - 4, 1, 2);

      // Hrneček s teplým čajem vpravo
      const mx = 132;
      const my = deskY - 8;
      ctx.fillStyle = "rgba(20,10,5,0.38)";
      ctx.fillRect(mx, my + 10, 13, 2);
      ctx.fillStyle = "#22120a";
      ctx.fillRect(mx, my, 10, 10);
      ctx.fillRect(mx + 10, my + 2, 3, 6);
      ctx.fillStyle = "#f2e5ce";
      ctx.fillRect(mx + 1, my + 1, 8, 8);
      ctx.fillRect(mx + 10, my + 3, 2, 4);
      ctx.fillStyle = "#5e3b23";
      ctx.fillRect(mx + 10, my + 4, 1, 2);
      // Malé červené srdíčko na hrnečku
      ctx.fillStyle = "#c94e4e";
      ctx.fillRect(mx + 3, my + 4, 1, 1);
      ctx.fillRect(mx + 5, my + 4, 1, 1);
      ctx.fillRect(mx + 3, my + 5, 3, 1);
      ctx.fillRect(mx + 4, my + 6, 1, 1);
      // Jemná pára nad hrnečkem
      const steamShift = Math.round(Math.sin(t * 2.2));
      ctx.fillStyle = "rgba(255, 244, 224, 0.32)";
      ctx.fillRect(mx + 4 + steamShift, my - 4, 1, 2);
      ctx.fillRect(mx + 6 - steamShift, my - 7, 1, 2);

      /* 3. Zadní hrana dřevěného bločku + štos všech 12 měsíčních kartiček */
      const bx = 38;
      const bw = 84;
      const bh = 24;

      // Stín pod dřevěným bločkem
      ctx.fillStyle = "rgba(18, 8, 3, 0.48)";
      ctx.fillRect(bx + 3, blockY + bh - 1, bw + 2, 4);

      // Zadní hrana drážky dřevěného bločku
      ctx.fillStyle = "#22120a";
      ctx.fillRect(bx + 2, blockY - 3, bw - 4, 5);
      ctx.fillStyle = "#6e4427";
      ctx.fillRect(bx + 3, blockY - 2, bw - 6, 3);

      // Štos kartiček všech 12 měsíců zasunutých za sebou v bločku
      const stackColors = ["#b8a07e", "#c5ae8c", "#d2bc9b", "#dfcaa9", "#ecdbb9"];
      for (let i = stackColors.length - 1; i >= 0; i--) {
        const off = (i + 1) * 2;
        const sx = cardX + Math.ceil(off * 0.5);
        const sy = cardY - off;
        ctx.fillStyle = "#22120a";
        ctx.fillRect(sx - 1, sy - 1, cardW + 2, cardH + 2);
        ctx.fillStyle = stackColors[i];
        ctx.fillRect(sx, sy, cardW, cardH);
        // Barevné růžky jednotlivých měsíců vykukující ze štosu
        ctx.fillStyle = months[(i * 2 + 2) % months.length].stamp;
        ctx.fillRect(sx + cardW - 9, sy + 2, 6, 2);
      }

      // Aktuální kartička viditelná vepředu (při animaci se postupně odkrývají další měsíce)
      const flipCount = 4;
      const activeFlipIdx =
        openP > 0 ? Math.min(flipCount - 1, Math.floor(openP * flipCount)) : -1;
      const revealedMonth =
        months[Math.min(months.length - 1, activeFlipIdx + 1)];

      drawCalendarSheet(
        cardX,
        cardY,
        cardW,
        cardH,
        revealedMonth.number,
        revealedMonth.stamp,
        0
      );

      // Animace otáčení listů kalendáře dopředu (při kliknutí)
      if (openP > 0 && activeFlipIdx >= 0) {
        const localP = clamp01(openP * flipCount - activeFlipIdx);
        const flippingMonth = months[activeFlipIdx];
        const pivotY = blockY + 2;

        if (localP < 0.55) {
          // První fáze: list se sklápí dopředu ze stojánku
          const k = localP / 0.55;
          const curH = Math.max(8, Math.round(cardH * Math.cos(k * 1.38)));
          const widen = Math.round(k * 4);
          drawCalendarSheet(
            cardX - widen,
            pivotY - curH,
            cardW + widen * 2,
            curH,
            flippingMonth.number,
            flippingMonth.stamp,
            k * 0.45
          );
        } else {
          // Druhá fáze: otočený list přepadne přes přední hranu bločku dolů
          const k = (localP - 0.55) / 0.45;
          const dropH = Math.round(14 + k * 42);
          const widen = 4 + Math.round(k * 4);
          ctx.globalAlpha = 1 - k * 0.75;
          ctx.fillStyle = "#22120a";
          ctx.fillRect(cardX - widen - 1, pivotY - 1, cardW + widen * 2 + 2, dropH + 2);
          ctx.fillStyle = "#e5d1ac";
          ctx.fillRect(cardX - widen, pivotY, cardW + widen * 2, dropH);
          ctx.fillStyle = "#d5be96";
          ctx.fillRect(cardX - widen + 3, pivotY + 4, cardW + widen * 2 - 6, 2);
          ctx.globalAlpha = 1;
        }
      }

      /* 4. Přední část masivního dřevěného bločku (zakrývá spodní okraj zasunutých kartiček) */
      // Tmavá drážka, ve které kartičky stojí
      ctx.fillStyle = "#1c0e06";
      ctx.fillRect(bx + 5, blockY, bw - 10, 3);

      // Černý pixel obrys přední stěny bločku
      ctx.fillStyle = "#22120a";
      ctx.fillRect(bx, blockY + 2, bw, bh - 2);

      // Sluncem nasvícená horní zkosená hrana dřeva
      ctx.fillStyle = "#c88d55";
      ctx.fillRect(bx + 1, blockY + 3, bw - 2, 3);
      ctx.fillStyle = "#dfab73";
      ctx.fillRect(bx + 2, blockY + 3, Math.round((bw - 4) * 0.65), 1);

      // Čelní stěna dřevěného bločku s kresbou dubového dřeva
      ctx.fillStyle = "#8f5b34";
      ctx.fillRect(bx + 1, blockY + 6, bw - 2, bh - 8);
      ctx.fillStyle = "#774927";
      ctx.fillRect(bx + 1, blockY + bh - 4, bw - 2, 2);
      // Léta dřeva
      ctx.fillStyle = "#7a4b29";
      ctx.fillRect(bx + 5, blockY + 10, 20, 1);
      ctx.fillRect(bx + 58, blockY + 9, 21, 1);
      ctx.fillRect(bx + 8, blockY + 16, 26, 1);
      ctx.fillRect(bx + 52, blockY + 15, 24, 1);
      ctx.fillStyle = "#a56d42";
      ctx.fillRect(bx + 6, blockY + 8, 16, 1);
      ctx.fillRect(bx + 56, blockY + 13, 18, 1);

      // Malý vyřezávaný štítek s pixel srdíčkem uprostřed dřevěného bločku
      const pxMid = Math.round(CW / 2);
      ctx.fillStyle = "#4d2d18";
      ctx.fillRect(pxMid - 9, blockY + 9, 18, 9);
      ctx.fillStyle = "#6b4125";
      ctx.fillRect(pxMid - 8, blockY + 10, 16, 7);
      // Srdíčko vygravírované do dřeva
      ctx.fillStyle = "#e07a68";
      ctx.fillRect(pxMid - 2, blockY + 11, 2, 2);
      ctx.fillRect(pxMid + 1, blockY + 11, 2, 2);
      ctx.fillRect(pxMid - 2, blockY + 12, 5, 2);
      ctx.fillRect(pxMid - 1, blockY + 14, 3, 1);
      ctx.fillRect(pxMid, blockY + 15, 1, 1);

      /* 5. Teplé sluneční paprsky dopadající šikmo shora zleva na kalendář */
      const pulse = 0.88 + 0.12 * Math.sin(t * 1.3);
      const drawBeam = (xTop: number, wTop: number, xBot: number, wBot: number, alpha: number) => {
        ctx.fillStyle = `rgba(255, 226, 152, ${(alpha * pulse).toFixed(3)})`;
        // Kreslíme po 2px pixelových pásech, aby i paprsky měly jemný pixel-art charakter
        for (let y = 0; y < CH; y += 2) {
          const p = y / CH;
          const lx = Math.round(xTop + (xBot - xTop) * p);
          const rx = Math.round(xTop + wTop + (xBot + wBot - (xTop + wTop)) * p);
          ctx.fillRect(lx, y, Math.max(2, rx - lx), 2);
        }
      };

      drawBeam(-8, 34, 34, 86, 0.085);
      drawBeam(2, 18, 52, 48, 0.085);
      drawBeam(18, 14, 88, 34, 0.055);

      // Zlatavá zrnka prachu tančící ve slunečním světle
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > CW - 6 || m.y < 14) {
          m.x = 4 + ((m.x * 13) % 70);
          m.y = 140 + ((m.y * 17) % 80);
        }
        const inSun = m.y > m.x * 0.7 - 15 && m.y < m.x * 1.85 + 65;
        if (!inSun) continue;
        const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + m.phase));
        ctx.fillStyle = `rgba(255, 240, 188, ${twinkle.toFixed(2)})`;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }

      ctx.restore();

      // Teplé prolnutí do otevřeného menu měsíců na konci otočení listů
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
    openTRef.current = 0;
    stageRef.current = "opening";
    setStage("opening");
  };

  const handleCloseToCover = () => {
    if (window.location.search.includes("open=1")) {
      window.history.replaceState(null, "", "/");
    }
    openTRef.current = 0;
    stageRef.current = "cover";
    setStage("cover");
  };

  /* ---------- OTEVŘENÉ PIXEL-ART MENU S MĚSÍCEMA ---------- */
  if (stage === "menu") {
    return (
      <main className="wood-desk-bg min-h-[100dvh] px-3.5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md sm:max-w-2xl">
          {/* Dřevěná hlavička menu */}
          <header className="pixel-wood mb-5 flex items-center justify-between px-3.5 py-2.5">
            <button
              type="button"
              onClick={handleCloseToCover}
              aria-label="Zpět na pohled na kalendář"
              className="pixel-btn-minimal font-pixel-title px-2.5 py-1.5 text-[10px] uppercase tracking-wider"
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

            <span
              aria-hidden="true"
              className="flex h-7 w-14 items-center justify-end pr-1 text-sm text-[#e57a6b]"
            >
              ♥
            </span>
          </header>

          {/* 12 měsíčních kartiček rozložených na dřevěném stole */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {months.map((month, idx) => (
              <Link
                key={month.slug}
                href={`/${month.slug}/`}
                style={{ animationDelay: `${idx * 28}ms` }}
                className="animate-card-deal pixel-paper group relative flex flex-col justify-between p-3.5 transition-transform active:translate-x-[2px] active:translate-y-[2px]"
              >
                <div className="flex items-start justify-between">
                  <span
                    style={{ backgroundColor: month.stamp }}
                    className="font-pixel-title inline-block border-2 border-[#24130b] px-2 py-0.5 text-[11px] font-bold text-[#fff9ef] shadow-[2px_2px_0_#24130b]"
                  >
                    {month.number}
                  </span>

                  {/* Drobný pixel-art motiv mřížky kalendáře v rohu kartičky */}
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
                </div>

                <div className="mt-4 border-t-2 border-dashed border-[#d8c29d] pt-2">
                  <h2 className="text-lg font-bold leading-tight tracking-wide text-[#2b190e]">
                    {month.name}
                  </h2>
                </div>
              </Link>
            ))}
          </section>

          <AchievementShelf />

          <DevToggle />
        </div>
      </main>
    );
  }

  /* ---------- ÚVODNÍ POHLED NA DŘEVĚNÝ KALENDÁŘ SE SLUNEČNÍMI PAPRSKY ---------- */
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

        {/* Nápisy KALENDÁŘ / A + L nahoře a klikni dole (při přiblížení plynule mizí) */}
        <div
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-4 pt-[max(3.2rem,env(safe-area-inset-top))] pb-[max(2.6rem,env(safe-area-inset-bottom))] transition-opacity duration-300 ${
            stage === "opening" ? "opacity-0" : "opacity-100"
          }`}
        >
          <header className="text-center">
            <h1 className="font-pixel-title text-3xl font-bold tracking-[0.14em] text-[#fff4d9] drop-shadow-[3px_3px_0_#1c0f08] sm:text-4xl">
              KALENDÁŘ
            </h1>
            <p className="font-pixel-title mt-2 text-lg font-bold tracking-[0.26em] text-[#f4b39c] drop-shadow-[2px_2px_0_#1c0f08]">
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
