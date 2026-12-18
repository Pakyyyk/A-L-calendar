"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACHIEVEMENTS,
  type AchievementIconDef,
  useUnlockedAchievements,
} from "@/lib/achievements";

function PixelAchievementIcon({ icon }: { icon: AchievementIconDef }) {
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
        const col = icon.palette[row[x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    });
  }, [icon]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-8 w-8"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

export default function AchievementShelf() {
  const unlocked = useUnlockedAchievements();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const unlockedCount = ACHIEVEMENTS.filter(
    (a) => a.icon && unlocked.includes(a.monthSlug)
  ).length;

  const selected = ACHIEVEMENTS.find((a) => a.monthSlug === selectedSlug);
  const selectedIsUnlocked = Boolean(
    selected?.icon && selected && unlocked.includes(selected.monthSlug)
  );

  return (
    <section
      aria-label="Naše achievementy"
      className="pixel-wood mt-6 p-3.5"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-pixel-title text-xs font-bold uppercase tracking-widest text-[#fff4d9] drop-shadow-[1px_1px_0_#1a0d06]">
          Achievementy
        </h2>
        <span className="font-pixel-title border-2 border-[#211109] bg-[#3a2417] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#f0cfa8]">
          {unlockedCount}/{ACHIEVEMENTS.length}
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2">
        {ACHIEVEMENTS.map((ach) => {
          const isUnlocked = Boolean(
            ach.icon && unlocked.includes(ach.monthSlug)
          );
          const isActive = selectedSlug === ach.monthSlug;

          return (
            <button
              key={ach.monthSlug}
              type="button"
              onClick={() =>
                setSelectedSlug((cur) =>
                  cur === ach.monthSlug ? null : ach.monthSlug
                )
              }
              aria-label={
                isUnlocked
                  ? `${ach.monthNumber} ${ach.monthName} – ${ach.title}`
                  : `${ach.monthNumber} ${ach.monthName} – zatím zamčený achievement`
              }
              className={`relative flex aspect-square flex-col items-center justify-center border-2 transition active:translate-x-[1px] active:translate-y-[1px] ${
                isUnlocked
                  ? "border-[#211109] bg-[#f7edd8] shadow-[2px_2px_0_#160b05]"
                  : "border-dashed border-[#82593c] bg-[#462b1b] text-[#a6805f]"
              } ${isActive ? "ring-2 ring-[#f4b39c]" : ""}`}
            >
              {isUnlocked && ach.icon ? (
                <PixelAchievementIcon icon={ach.icon} />
              ) : (
                <span className="font-pixel-title text-base font-bold">?</span>
              )}
            </button>
          );
        })}
      </div>

      {selected && (
        <p className="mt-2.5 border-t border-[#7a5033] pt-2 text-center text-xs text-[#f5dfc2]">
          {selectedIsUnlocked ? (
            <>
              <b className="text-[#fff6e3]">
                {selected.monthNumber} {selected.monthName}:
              </b>{" "}
              {selected.title}
            </>
          ) : (
            <>
              <b className="text-[#e3c39d]">
                {selected.monthNumber} {selected.monthName}:
              </b>{" "}
              ??? (odemkne se po dohrání hry)
            </>
          )}
        </p>
      )}
    </section>
  );
}
