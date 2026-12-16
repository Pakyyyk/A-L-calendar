"use client";

import Link from "next/link";
import type { MonthData } from "@/data/months";
import { checkMonthUnlocked } from "@/lib/dateLock";

export default function GamePlaceholder({ month }: { month: MonthData }) {
  const status = checkMonthUnlocked(month.year, month.monthIndex);

  // Pojistka, kdyby někdo zadal URL /mesic/hra ručně předem
  if (!status.isUnlocked) {
    return (
      <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-neutral-950 px-5 text-center text-white">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-neutral-900 p-6">
          <p className="text-sm font-mono text-amber-400">ZAMČENO</p>
          <h1 className="mt-2 text-2xl font-bold">{month.name} ještě nenastal</h1>
          <p className="mt-2 text-sm text-neutral-400">
            Tato hra se odemkne až {status.unlockDateFormatted}.
          </p>
          <Link
            href={`/${month.slug}`}
            className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-black active:scale-95 transition"
          >
            Zpět na {month.name}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-[100dvh] flex-col bg-neutral-950 text-white pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <Link
          href={`/${month.slug}`}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/10 bg-neutral-900 px-3.5 text-sm font-medium text-neutral-200 active:scale-95 transition"
        >
          ← Zpět na kalendář
        </Link>
        <span className="text-sm font-semibold">{month.name} • Hra</span>
      </header>

      {/* SEM POZDĚJI PŘIDÁŠ HRY PRO JEDNOTLIVÉ MĚSÍCE */}
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 text-center">
        <div className="w-full rounded-3xl border border-dashed border-white/15 bg-neutral-900/60 p-8">
          <p className="text-xs font-mono uppercase tracking-widest text-neutral-400">
            Měsíc {month.number}
          </p>
          <h1 className="mt-2 text-2xl font-bold">Hra pro {month.name}</h1>
          <p className="mt-2 text-sm text-neutral-400">
            Tady bude tvoje minihra. Zatím připraveno prázdné místo.
          </p>
        </div>
      </section>
    </main>
  );
}