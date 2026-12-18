"use client";

import Link from "next/link";
import type { MonthData } from "@/data/months";
import { checkMonthUnlocked } from "@/lib/dateLock";
import { useDevUnlocked, useIsClient } from "@/lib/devMode";
import SkatingGame from "@/components/games/SkatingGame";
import FebruaryGame from "@/components/games/FebruaryGame";

// Hry pro jednotlivé měsíce (klíč = slug měsíce)
const GAMES: Record<string, React.ComponentType<{ month: MonthData }>> = {
  leden: SkatingGame,
  unor: FebruaryGame,
};

export default function GamePlaceholder({ month }: { month: MonthData }) {
  const isClient = useIsClient();
  const devUnlocked = useDevUnlocked();

  if (!isClient) {
    return <main className="wood-desk-bg min-h-[100dvh]" />;
  }

  const status = checkMonthUnlocked(month.year, month.monthIndex, devUnlocked);

  if (!status.isUnlocked) {
    return (
      <main className="wood-desk-bg flex min-h-[100dvh] flex-col items-center justify-center px-5 text-center">
        <div className="pixel-paper w-full max-w-sm p-6">
          <p className="font-pixel-title text-xs font-bold uppercase tracking-widest text-[#a63d3d]">
            🔒 Zamčeno
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#2b190e]">
            {month.name} nás teprve čeká
          </h1>
          <p className="mt-2 text-sm text-[#5e422b]">
            Tenhle měsíc se nám odemkne až {status.unlockDateFormatted}.
          </p>
          <Link
            href={`/${month.slug}/`}
            className="pixel-btn-play font-pixel-title mt-6 inline-flex w-full items-center justify-center px-5 py-3 text-xs font-bold uppercase tracking-wider"
          >
            Zpět na {month.name}
          </Link>
        </div>
      </main>
    );
  }

  const Game = GAMES[month.slug];
  if (Game) {
    return <Game month={month} />;
  }

  return (
    <main className="wood-desk-bg flex min-h-[100dvh] flex-col pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <header className="pixel-wood mx-3 mt-3 flex items-center justify-between px-3.5 py-2.5">
        <Link
          href={`/${month.slug}/`}
          className="pixel-btn-minimal font-pixel-title inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase"
        >
          ← Zpět
        </Link>
        <span className="font-pixel-title text-xs font-bold uppercase tracking-wider text-[#fff4d9]">
          {month.name} • Naše hra
        </span>
      </header>

      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 text-center">
        <div className="pixel-paper w-full p-8">
          <p className="font-pixel-title text-[11px] uppercase tracking-widest text-[#7c5c3e]">
            Měsíc {month.number}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#2b190e]">
            Naše hra pro {month.name}
          </h1>
          <p className="mt-2 text-sm text-[#5e422b]">
            Tady nás čeká další společná vzpomínka.
          </p>
        </div>
      </section>
    </main>
  );
}
