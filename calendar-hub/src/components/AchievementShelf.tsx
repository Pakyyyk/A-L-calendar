"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ACHIEVEMENTS,
  type AchievementIconDef,
  useUnlockedAchievements,
} from "@/lib/achievements";
import { playSfx } from "@/lib/sound";

function PixelAchievementIcon({
  icon,
  locked = false,
  sizeClass = "h-8 w-8",
}: {
  icon: AchievementIconDef;
  locked?: boolean;
  sizeClass?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = 16;
    c.height = 16;
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 16, 16);

    icon.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (!ch || ch === ".") continue;
        const col = icon.palette[ch];
        if (!col) continue;
        g.fillStyle = locked ? "#28170d" : col;
        g.fillRect(x, y, 1, 1);
      }
    });
  }, [icon, locked]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={sizeClass}
      style={{ imageRendering: "pixelated" }}
    />
  );
}

const TROPHY_MINI: AchievementIconDef = {
  rows: [
    "................",
    "....kkkkkkkk....",
    "..kkYYYYYYYYkk..",
    ".kYYkYYYYYYkYYk.",
    ".kYYkYYyyYYkYYk.",
    "..kkYYYYYYYYkk..",
    "....kkYYYYkk....",
    "......kYYk......",
    "......kYYk......",
    ".....kYYYYk.....",
    "....kkkkkkkk....",
    "...kbbbbbbbbk...",
    "...kkkkkkkkkk...",
    "................",
    "................",
    "................",
  ],
  palette: {
    k: "#1b100a",
    Y: "#f5c23b",
    y: "#fff2a6",
    b: "#7c4c2b",
  },
};

function getRankTitle(count: number, total: number): string {
  if (count === 0) return "Tady si střádáme naše odznáčky ♥";
  if (count < 4) return "První naše vzpomínky máš doma!";
  if (count < 8) return "Moje nejšikovnější sběratelka ♥";
  if (count < total) return "Už nám chybí jen kousíček roku, lásko!";
  return "Dohrála jsi celý náš rok, lásko! 👑♥";
}

export default function AchievementShelf() {
  const unlocked = useUnlockedAchievements();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const unlockedCount = ACHIEVEMENTS.filter((a) =>
    unlocked.includes(a.monthSlug)
  ).length;
  const totalCount = ACHIEVEMENTS.length;
  const pct = Math.round((unlockedCount / totalCount) * 100);

  const selected = ACHIEVEMENTS.find((a) => a.monthSlug === selectedSlug);
  const selectedIsUnlocked = Boolean(
    selected && unlocked.includes(selected.monthSlug)
  );

  return (
    <section
      id="achievementy"
      aria-label="Naše achievementy"
      className="pixel-wood mt-6 p-3.5"
    >
      {/* Hlavička poličky s trofejí a počítadlem */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center border-2 border-[#211109] bg-[#3a2417] shadow-[2px_2px_0_#140a05]">
            <PixelAchievementIcon icon={TROPHY_MINI} sizeClass="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-pixel-title text-xs font-bold uppercase tracking-widest text-[#fff4d9] drop-shadow-[1px_1px_0_#1a0d06]">
              Achievementy
            </h2>
            <p className="text-[11px] font-medium text-[#e6c7a2]">
              {getRankTitle(unlockedCount, totalCount)}
            </p>
          </div>
        </div>

        <span className="font-pixel-title border-2 border-[#211109] bg-[#f7edd8] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#2b190e] shadow-[2px_2px_0_#140a05]">
          {unlockedCount}/{totalCount}
        </span>
      </div>

      {/* Pixel-art ukazatel postupu rokem */}
      <div className="mt-2.5 mb-3.5">
        <div className="h-3 w-full border-2 border-[#211109] bg-[#341f13] p-[1px] shadow-[2px_2px_0_#140a05]">
          <div
            className="h-full bg-gradient-to-r from-[#d99b38] via-[#f0c24b] to-[#e06d53] transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Mřížka 12 odznaků (4 sloupce na mobilu pro pohodlný dotyk, 6 na širším displeji) */}
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
        {ACHIEVEMENTS.map((ach) => {
          const isUnlocked = unlocked.includes(ach.monthSlug);
          const isActive = selectedSlug === ach.monthSlug;

          return (
            <button
              key={ach.monthSlug}
              type="button"
              onClick={() => {
                playSfx("tap");
                setSelectedSlug((cur) =>
                  cur === ach.monthSlug ? null : ach.monthSlug
                );
              }}
              aria-label={
                isUnlocked
                  ? `${ach.monthNumber} ${ach.monthName} – ${ach.title}`
                  : `${ach.monthNumber} ${ach.monthName} – zatím zamčený achievement`
              }
              className={`touch-manipulation relative flex aspect-square flex-col items-center justify-center border-2 p-1.5 transition active:translate-x-[1px] active:translate-y-[1px] ${
                isUnlocked
                  ? "animate-badge-pop border-[#211109] bg-[#fbf2df] shadow-[inset_2px_2px_0_#fffdf7,inset_-2px_-2px_0_#dfc594,3px_3px_0_#160b05]"
                  : "border-dashed border-[#875d3f] bg-[#462b1b] text-[#a6805f] shadow-[inset_1px_1px_0_#593824]"
              } ${isActive ? "ring-2 ring-[#ffd86b]" : ""}`}
            >
              {/* Číslo měsíce v rohu rámečku */}
              <span
                className={`font-pixel-title absolute top-0.5 left-1 text-[9px] leading-none font-bold ${
                  isUnlocked ? "text-[#8c5a2b]" : "text-[#9d7756]"
                }`}
              >
                {ach.monthNumber}
              </span>

              {/* Zlatá hvězdička u odemčeného achievementu */}
              {isUnlocked && (
                <span
                  aria-hidden="true"
                  className="font-pixel-title absolute top-0.5 right-1 text-[9px] leading-none text-[#d98a1e]"
                >
                  ★
                </span>
              )}

              <div className="mt-1 flex items-center justify-center">
                <PixelAchievementIcon
                  icon={ach.icon}
                  locked={!isUnlocked}
                  sizeClass="h-8 w-8"
                />
              </div>

              {!isUnlocked && (
                <span
                  aria-hidden="true"
                  className="font-pixel-title absolute right-1 bottom-0.5 text-[9px] leading-none font-bold text-[#c79d76]"
                >
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Detail rozkliknutého odznaku s nápovědou a přímým odkazem */}
      {selected ? (
        <div className="animate-fade-in pixel-paper mt-3.5 flex items-center gap-3 p-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#211109] ${
              selectedIsUnlocked ? "bg-[#fffaf0]" : "bg-[#523422]"
            }`}
          >
            <PixelAchievementIcon
              icon={selected.icon}
              locked={!selectedIsUnlocked}
              sizeClass="h-9 w-9"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-pixel-title text-[10px] font-bold uppercase tracking-wider text-[#8e3333]">
              {selected.monthNumber} • {selected.monthName}
            </p>
            <p className="truncate text-sm font-bold text-[#2b190e]">
              {selectedIsUnlocked ? selected.title : "Ještě zamčené tajemství 🔒"}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-[#5c3e28]">
              {selectedIsUnlocked ? selected.hint : "???"}
            </p>
          </div>

          <Link
            href={`/${selected.monthSlug}/`}
            className="pixel-btn-play font-pixel-title shrink-0 px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider"
          >
            Tam →
          </Link>
        </div>
      ) : (
        <p className="mt-2.5 text-center text-[11px] text-[#d9ba96]">
          Ťukni na odznáček, lásko – ukážu ti, co nás v něm čeká ♥
        </p>
      )}
    </section>
  );
}
