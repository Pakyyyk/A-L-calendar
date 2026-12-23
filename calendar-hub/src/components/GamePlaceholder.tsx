"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import type { MonthData } from "@/data/months";
import { checkMonthUnlocked } from "@/lib/dateLock";
import SkatingGame from "@/components/games/SkatingGame";
import FebruaryGame from "@/components/games/FebruaryGame";
import MarchGame from "@/components/games/MarchGame";
import AprilGame from "@/components/games/AprilGame";
import MayGame from "@/components/games/MayGame";
import JuneGame from "@/components/games/JuneGame";
import JulyGame from "@/components/games/JulyGame";
import AugustGame from "@/components/games/AugustGame";
import SeptemberGame from "@/components/games/SeptemberGame";
import OctoberGame from "@/components/games/OctoberGame";
import NovemberGame from "@/components/games/NovemberGame";
import DecemberGame from "@/components/games/DecemberGame";

// Kompletní mapa všech 12 měsíčních her (01 Leden – 12 Prosinec)
const GAMES: Record<string, React.ComponentType<{ month: MonthData }>> = {
  leden: SkatingGame,
  unor: FebruaryGame,
  brezen: MarchGame,
  duben: AprilGame,
  kveten: MayGame,
  cerven: JuneGame,
  cervenec: JulyGame,
  srpen: AugustGame,
  zari: SeptemberGame,
  rijen: OctoberGame,
  listopad: NovemberGame,
  prosinec: DecemberGame,
};

const noopSubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

export default function MonthGameRouter({ month }: { month: MonthData }) {
  const isClient = useIsClient();

  if (!isClient) {
    return <main className="wood-desk-bg min-h-[100dvh]" />;
  }

  const status = checkMonthUnlocked(month.year, month.monthIndex);

  if (!status.isUnlocked) {
    return (
      <main className="wood-desk-bg flex min-h-[100dvh] flex-col items-center justify-center px-5 text-center">
        <div className="pixel-paper w-full max-w-sm p-6">
          <p className="font-pixel-title text-xs font-bold uppercase tracking-widest text-[#a63d3d]">
            🔒 Ještě zamčeno
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#2b190e]">
            Na {month.name.toLowerCase()} si ještě počkáme ♥
          </h1>
          <p className="mt-2 text-sm text-[#5e422b]">
            Tenhle měsíc se nám otevře až {status.unlockDateFormatted}, lásko.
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

  const Game = GAMES[month.slug] ?? SkatingGame;
  return <Game month={month} />;
}
