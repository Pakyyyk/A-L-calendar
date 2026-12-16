import Link from "next/link";
import { months } from "@/data/months";

export default function HomePage() {
  return (
    <main className="min-h-[100dvh] bg-neutral-950 px-4 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-white">
      <div className="mx-auto max-w-md sm:max-w-2xl">
        <header className="mb-7 text-center">
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-rose-400">
            Kalendář 2027
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight">
            A + L
          </h1>
          <p className="mt-1.5 text-sm text-neutral-400">
            Vyber měsíc nebo přilož telefon k NFC kartě.
          </p>
        </header>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {months.map((month) => (
            <Link
              key={month.slug}
              href={`/${month.slug}`}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 p-4 transition active:scale-[0.97]"
            >
              <div
                className={`mb-4 h-1.5 w-10 rounded-full bg-gradient-to-r ${month.accent}`}
              />
              <span className="block font-mono text-xs text-neutral-500">
                {month.number}
              </span>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-white">
                {month.name}
              </h2>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}