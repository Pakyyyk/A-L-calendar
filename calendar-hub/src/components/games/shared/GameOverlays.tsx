"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import type { MonthData } from "@/data/months";
import { unlockAchievement } from "@/lib/achievements";
import { playSfx, triggerHaptic } from "@/lib/sound";

/* ---------- Sjednocená horní pixel-art lišta pro minihry ---------- */
export function GameTopBar({
  month,
  icon,
  stat,
  progress,
  progressColor = "#d45555",
}: {
  month: MonthData;
  icon?: string;
  stat?: ReactNode;
  progress?: number; // 0..1
  progressColor?: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 px-3 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/${month.slug}/`}
          aria-label="Zpět ke kalendáři"
          className="pixel-btn-minimal font-pixel-title pointer-events-auto inline-flex h-8 w-9 items-center justify-center text-sm"
        >
          ←
        </Link>
        <span className="font-pixel-title border-2 border-[#211109] bg-[#5e3b24]/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#fff4d9] shadow-[2px_2px_0_#140a05]">
          {month.name}
          {icon ? ` ${icon}` : ""}
        </span>
        {stat !== undefined ? (
          <span className="font-pixel-title min-w-[4.8rem] border-2 border-[#211109] bg-[#f7edd8] px-2 py-1 text-center text-[11px] font-bold tabular-nums text-[#2b190e] shadow-[2px_2px_0_#140a05]">
            {stat}
          </span>
        ) : (
          <span className="w-9" />
        )}
      </div>

      {typeof progress === "number" && (
        <div className="mt-2 h-2.5 w-full border-2 border-[#211109] bg-[#362116] p-[1px] shadow-[2px_2px_0_#140a05]">
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${Math.max(0, Math.min(100, progress * 100))}%`,
              backgroundColor: progressColor,
            }}
          />
        </div>
      )}
    </div>
  );
}

/* ---------- Sjednocená úvodní karta minihry s volitelným žlutým varováním ---------- */
export function GameIntroCard({
  month,
  title,
  bullets,
  startLabel = "Jdeme na to!",
  onStart,
  warningText,
  introText,
  badge,
}: {
  month: MonthData;
  title: string;
  bullets?: ReactNode[];
  startLabel?: string;
  onStart: () => void;
  warningText?: string;
  introText?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-[#140a05]/55 p-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))]">
      <div className="animate-sheet-up pixel-paper max-h-[85dvh] w-full overflow-y-auto p-4">
        {warningText && (
          <div
            role="alert"
            className="pixel-warning mb-3 flex items-start gap-2.5 p-3 text-xs leading-snug"
          >
            <span
              aria-hidden="true"
              className="font-pixel-title shrink-0 border-2 border-[#24130b] bg-[#f2b705] px-1.5 py-0.5 text-xs font-bold text-[#24130b]"
            >
              !
            </span>
            <p className="font-bold text-[#2b1808]">{warningText}</p>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#d6bf98] pb-2.5">
          <div>
            <p className="font-pixel-title text-[10px] uppercase tracking-widest text-[#8e3333]">
              {month.name} • Naše hra
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-[#2b190e]">{title}</h1>
          </div>
          {badge}
        </div>

        {introText && (
          <div className="mt-3 text-sm leading-relaxed text-[#3d2516]">
            {introText}
          </div>
        )}

        {bullets && bullets.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm leading-snug text-[#3d2516]">
            {bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => {
            playSfx("tap");
            onStart();
          }}
          className="pixel-btn-play font-pixel-title touch-manipulation mt-4 flex w-full min-h-[48px] items-center justify-center text-sm font-bold uppercase tracking-widest"
        >
          {startLabel}
        </button>
      </div>
    </div>
  );
}

/* ---------- Sjednocená Win / Lose karta (s automatickým odemčením achievementu) ---------- */
export function GameEndOverlay({
  month,
  variant,
  title,
  subtitle,
  badgeText,
  visual,
  retryLabel,
  onRetry,
  bottomAnchored = false,
}: {
  month: MonthData;
  variant: "win" | "lose";
  title: string;
  subtitle?: ReactNode;
  badgeText?: string;
  visual?: ReactNode;
  retryLabel?: string;
  onRetry: () => void;
  bottomAnchored?: boolean;
}) {
  useEffect(() => {
    if (variant === "win") {
      unlockAchievement(month.slug);
      playSfx("win");
      triggerHaptic([25, 40, 35]);
    } else {
      playSfx("bad");
      triggerHaptic(70);
    }
  }, [month.slug, variant]);

  const containerClass = bottomAnchored
    ? "animate-fade-in absolute inset-x-0 bottom-0 z-40 flex justify-center p-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))]"
    : "animate-fade-in absolute inset-0 z-40 flex items-center justify-center bg-[#140a05]/65 p-4";

  return (
    <div className={containerClass}>
      <div className="animate-sheet-up pixel-paper flex w-full flex-col items-center p-4 text-center">
        {badgeText && (
          <span className="font-pixel-title mb-2.5 border-2 border-[#24130b] bg-[#efe0c0] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#8e3333]">
            {badgeText}
          </span>
        )}

        {visual && <div className="mb-3">{visual}</div>}

        <h2 className="text-xl font-bold leading-snug text-[#2b190e]">
          {title}
        </h2>

        {subtitle && (
          <div className="mt-1.5 text-sm font-medium text-[#5c3e28]">
            {subtitle}
          </div>
        )}

        <div className="mt-4 flex w-full gap-2.5">
          <button
            type="button"
            onClick={() => {
              playSfx("tap");
              onRetry();
            }}
            className={`${
              variant === "win" ? "pixel-btn-paper" : "pixel-btn-play"
            } font-pixel-title touch-manipulation flex-1 whitespace-nowrap px-3 py-2.5 text-xs font-bold uppercase tracking-wider`}
          >
            {retryLabel ?? (variant === "win" ? "Znovu" : "Zkusit znovu")}
          </button>
          <Link
            href={`/${month.slug}/`}
            className={`${
              variant === "win" ? "pixel-btn-play" : "pixel-btn-paper"
            } font-pixel-title touch-manipulation flex flex-1 items-center justify-center whitespace-nowrap px-3 py-2.5 text-xs font-bold uppercase tracking-wider`}
          >
            Ke kalendáři
          </Link>
        </div>
      </div>
    </div>
  );
}
