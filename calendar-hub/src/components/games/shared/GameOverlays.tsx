"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import type { MonthData } from "@/data/months";
import { unlockAchievement } from "@/lib/achievements";
import { useDevUnlocked } from "@/lib/devMode";
import { playSfx, triggerHaptic } from "@/lib/sound";

/* ---------- Obtížnost jednotlivých her (barevně odlišené svítící pixel-art štítky) ---------- */
export type DifficultyTier =
  | "Lehká"
  | "Lehká–střední"
  | "Střední"
  | "Střední–těžká"
  | "Těžká"
  | "Velmi těžká";

export const GAME_DIFFICULTY_BY_SLUG: Record<string, DifficultyTier> = {
  leden: "Střední",
  unor: "Střední",
  brezen: "Lehká",
  duben: "Střední–těžká",
  kveten: "Lehká",
  cerven: "Střední–těžká",
  cervenec: "Velmi těžká",
  srpen: "Střední–těžká",
  zari: "Lehká–střední",
  rijen: "Těžká",
  listopad: "Lehká",
  prosinec: "Těžká",
};

const DIFFICULTY_VISUALS: Record<
  DifficultyTier,
  {
    bg: string;
    border: string;
    text: string;
    dot: string;
    glow: string;
  }
> = {
  Lehká: {
    bg: "#13361f",
    border: "#2fd669",
    text: "#8effb2",
    dot: "#3bf27a",
    glow: "0 0 10px rgba(47, 214, 105, 0.58), inset 0 0 6px rgba(47, 214, 105, 0.24), 2px 2px 0 #1a0f09",
  },
  "Lehká–střední": {
    bg: "#103633",
    border: "#2dd4bf",
    text: "#91fded",
    dot: "#36f7dc",
    glow: "0 0 10px rgba(45, 212, 191, 0.58), inset 0 0 6px rgba(45, 212, 191, 0.24), 2px 2px 0 #1a0f09",
  },
  Střední: {
    bg: "#3b2b0d",
    border: "#f5be2e",
    text: "#ffe68a",
    dot: "#ffd247",
    glow: "0 0 10px rgba(245, 190, 46, 0.6), inset 0 0 6px rgba(245, 190, 46, 0.24), 2px 2px 0 #1a0f09",
  },
  "Střední–těžká": {
    bg: "#3d1e0c",
    border: "#f97316",
    text: "#ffc28a",
    dot: "#ff8833",
    glow: "0 0 10px rgba(249, 115, 22, 0.6), inset 0 0 6px rgba(249, 115, 22, 0.25), 2px 2px 0 #1a0f09",
  },
  Těžká: {
    bg: "#3d1212",
    border: "#ef4444",
    text: "#ffa3a3",
    dot: "#ff5454",
    glow: "0 0 11px rgba(239, 68, 68, 0.64), inset 0 0 6px rgba(239, 68, 68, 0.28), 2px 2px 0 #1a0f09",
  },
  "Velmi těžká": {
    bg: "#380d24",
    border: "#e11d74",
    text: "#ffa3cf",
    dot: "#ff3691",
    glow: "0 0 12px rgba(225, 29, 116, 0.7), inset 0 0 7px rgba(225, 29, 116, 0.32), 2px 2px 0 #1a0f09",
  },
};

export function GameDifficultyBadge({ monthSlug }: { monthSlug: string }) {
  const tier = GAME_DIFFICULTY_BY_SLUG[monthSlug] ?? "Střední";
  const vis = DIFFICULTY_VISUALS[tier];

  return (
    <div
      aria-label={`Obtížnost: ${tier}`}
      style={{
        backgroundColor: vis.bg,
        borderColor: vis.border,
        color: vis.text,
        boxShadow: vis.glow,
      }}
      className="font-pixel-title mt-2 inline-flex items-center gap-1.5 border-2 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
    >
      <span
        aria-hidden="true"
        style={{
          backgroundColor: vis.dot,
          boxShadow: `0 0 6px ${vis.dot}`,
        }}
        className="inline-block h-2 w-2 shrink-0"
      />
      <span>Obtížnost: {tier}</span>
    </div>
  );
}

/* ---------- Plovoucí tlačítko DEV režimu pro přeskočení aktuální fáze ---------- */
export function DevSkipButton({
  onSkip,
  hidden = false,
  className,
}: {
  onSkip: () => void;
  hidden?: boolean;
  className?: string;
}) {
  const devUnlocked = useDevUnlocked();
  if (!devUnlocked || hidden) return null;

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        playSfx("tap");
        onSkip();
      }}
      className={
        className ??
        "font-pixel-title touch-manipulation pointer-events-auto absolute top-[calc(env(safe-area-inset-top)+3.65rem)] right-2.5 z-50 border-2 border-[#211109] bg-[#ffd86b]/95 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#24130b] shadow-[2px_2px_0_#140a05] active:translate-x-[1px] active:translate-y-[1px]"
      }
    >
      DEV: Přeskočit fázi ⏭
    </button>
  );
}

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

/* ---------- Helpery pro uložení rekordu v Nekonečné hře (localStorage) ---------- */
const ENDLESS_KEY_PREFIX = "calendar-endless-best-v1-";
const ENDLESS_CHANGE_EVENT = "calendar-endless-best-change";

export function getEndlessBestScore(monthSlug: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(`${ENDLESS_KEY_PREFIX}${monthSlug}`);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveEndlessBestScore(monthSlug: string, score: number): number {
  const clean = Math.max(0, Math.floor(score));
  const prev = getEndlessBestScore(monthSlug);
  const best = Math.max(prev, clean);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        `${ENDLESS_KEY_PREFIX}${monthSlug}`,
        String(best)
      );
    } catch {
      // Ignorovat chybu úložiště
    }
    window.dispatchEvent(new Event(ENDLESS_CHANGE_EVENT));
  }
  return best;
}

function subscribeEndlessBest(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(ENDLESS_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ENDLESS_CHANGE_EVENT, callback);
  };
}

export function useEndlessBestScore(monthSlug: string): number {
  return useSyncExternalStore(
    subscribeEndlessBest,
    () => getEndlessBestScore(monthSlug),
    () => 0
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
  extraActions,
  showEndless = false,
  onStartEndless,
  endlessBestText,
}: {
  month: MonthData;
  title: string;
  bullets?: ReactNode[];
  startLabel?: string;
  onStart: () => void;
  warningText?: string;
  introText?: ReactNode;
  badge?: ReactNode;
  extraActions?: ReactNode;
  showEndless?: boolean;
  onStartEndless?: () => void;
  endlessBestText?: string;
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
            <GameDifficultyBadge monthSlug={month.slug} />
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

        {showEndless && onStartEndless ? (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  onStart();
                }}
                className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[48px] items-center justify-center px-2.5 text-center text-xs font-bold uppercase tracking-wider"
              >
                {startLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  onStartEndless();
                }}
                className="pixel-btn-paper font-pixel-title touch-manipulation flex min-h-[48px] items-center justify-center px-2.5 text-center text-xs font-bold uppercase tracking-wider text-[#2b190e]"
              >
                Nekonečná hra
              </button>
            </div>
            {endlessBestText && (
              <p className="font-pixel-title mt-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#8e3333]">
                {endlessBestText}
              </p>
            )}
          </div>
        ) : (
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
        )}

        {extraActions}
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
