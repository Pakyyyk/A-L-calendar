"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MonthData } from "@/data/months";
import { checkMonthUnlocked } from "@/lib/dateLock";

interface MonthCardViewProps {
  month: MonthData;
  prevMonth: MonthData | null;
  nextMonth: MonthData | null;
}

const SWIPE_THRESHOLD = 75;
const SWIPE_STORAGE_KEY = "calendar-swipe-dir";

export default function MonthCardView({
  month,
  prevMonth,
  nextMonth,
}: MonthCardViewProps) {
  const router = useRouter();

  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  // Stav pro plynulé tažení prstem a animaci přechodu
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<"left" | "right" | null>(
    null
  );
  const [enterAnim, setEnterAnim] = useState<"left" | "right" | null>(() => {
    if (typeof window === "undefined") return null;
    const saved = sessionStorage.getItem(SWIPE_STORAGE_KEY);
    return saved === "left" || saved === "right" ? saved : null;
  });

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);
  const didSwipeRef = useRef(false);

  // Vyčistí uložený směr po načtení a přednačte sousední měsíce, aby byl swipe okamžitý
  useEffect(() => {
    sessionStorage.removeItem(SWIPE_STORAGE_KEY);
    if (prevMonth) router.prefetch(`/${prevMonth.slug}`);
    if (nextMonth) router.prefetch(`/${nextMonth.slug}`);
  }, [prevMonth, nextMonth, router]);

  // Automatické skrytí hlášky o zamčení po 4 sekundách
  useEffect(() => {
    if (!lockMessage) return;
    const timer = setTimeout(() => setLockMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [lockMessage]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isZoomed || exitDirection) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    isHorizontalSwipeRef.current = null;
    didSwipeRef.current = false;
    setEnterAnim(null);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isZoomed || exitDirection) return;

    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    // Rozpoznáme, jestli uživatel táhne do strany nebo vertikálně
    if (isHorizontalSwipeRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      isHorizontalSwipeRef.current = Math.abs(dx) > Math.abs(dy);
    }

    if (!isHorizontalSwipeRef.current) return;

    didSwipeRef.current = true;
    setIsDragging(true);

    // Gumový odpor, pokud už není další/předchozí měsíc
    const isBlocked = (dx > 0 && !prevMonth) || (dx < 0 && !nextMonth);
    setDragX(isBlocked ? dx * 0.22 : dx);
  };

  const handleTouchEnd = () => {
    if (!isHorizontalSwipeRef.current || exitDirection) {
      touchStartRef.current = null;
      isHorizontalSwipeRef.current = null;
      return;
    }

    setIsDragging(false);
    touchStartRef.current = null;
    isHorizontalSwipeRef.current = null;

    // Swipe doleva -> další měsíc
    if (dragX < -SWIPE_THRESHOLD && nextMonth) {
      setExitDirection("left");
      sessionStorage.setItem(SWIPE_STORAGE_KEY, "left");
      setTimeout(() => {
        router.push(`/${nextMonth.slug}`);
      }, 190);
      return;
    }

    // Swipe doprava -> předchozí měsíc
    if (dragX > SWIPE_THRESHOLD && prevMonth) {
      setExitDirection("right");
      sessionStorage.setItem(SWIPE_STORAGE_KEY, "right");
      setTimeout(() => {
        router.push(`/${prevMonth.slug}`);
      }, 190);
      return;
    }

    // Nedotažený swipe -> plynulý návrat zpět na střed
    setDragX(0);
  };

  const handleImageClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    setIsZoomed(true);
  };

  const handlePlayClick = () => {
    const status = checkMonthUnlocked(month.year, month.monthIndex);

    if (status.isUnlocked) {
      router.push(`/${month.slug}/hra`);
      return;
    }

    const dayWord =
      status.daysRemaining === 1
        ? "den"
        : status.daysRemaining >= 2 && status.daysRemaining <= 4
          ? "dny"
          : "dní";

    setLockMessage(
      `Ještě není ${month.name.toLowerCase()}! Odemkne se ${status.unlockDateFormatted} (za ${status.daysRemaining} ${dayWord}).`
    );

    setIsShaking(false);
    requestAnimationFrame(() => setIsShaking(true));
  };

  // Výpočet transformace karty při tažení nebo odjezdu
  const getCardStyle = (): React.CSSProperties => {
    if (exitDirection === "left") {
      return {
        transform: "translateX(-115%) rotate(-4deg)",
        opacity: 0,
        transition: "transform 0.2s cubic-bezier(0.4, 0, 1, 1), opacity 0.2s ease-out",
      };
    }

    if (exitDirection === "right") {
      return {
        transform: "translateX(115%) rotate(4deg)",
        opacity: 0,
        transition: "transform 0.2s cubic-bezier(0.4, 0, 1, 1), opacity 0.2s ease-out",
      };
    }

    if (dragX !== 0 || isDragging) {
      const rotation = Math.max(-5, Math.min(5, dragX * 0.02));
      const opacity = Math.max(0.55, 1 - Math.abs(dragX) / 420);
      return {
        transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
        opacity,
        transition: isDragging
          ? "none"
          : "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease",
      };
    }

    return {};
  };

  const enterClass =
    enterAnim === "left"
      ? "animate-slide-in-right"
      : enterAnim === "right"
        ? "animate-slide-in-left"
        : "";

  // Jemná nápověda na okraji displeje, která se objeví jen během swipu
  const swipeHintOpacity = Math.min(1, Math.max(0, (Math.abs(dragX) - 20) / 65));

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-neutral-950 text-white select-none pb-[max(0.85rem,env(safe-area-inset-bottom))]"
      style={{ touchAction: "pan-y" }}
    >
      {/* Kompaktní horní lišta – jen zpět a název měsíce */}
      <header className="flex h-11 shrink-0 items-center justify-between px-3">
        <Link
          href="/"
          aria-label="Zpět na přehled měsíců"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900/90 text-neutral-300 border border-white/10 active:scale-90 transition"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>

        <h1 className="text-sm font-semibold tracking-wide text-neutral-100">
          {month.name}
        </h1>

        <div className="flex h-8 w-8 items-center justify-center">
          <span
            className={`h-2 w-2 rounded-full bg-gradient-to-r ${month.accent}`}
          />
        </div>
      </header>

      {/* Hlavní část – maximální prostor pro kalendář */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-2.5 pt-0.5">
        {/* Plocha kalendáře s animací swipu */}
        <section className="relative flex min-h-0 flex-1 items-center justify-center">
          {/* Indikátor předchozího měsíce (viditelný jen při tažení doprava) */}
          {prevMonth && dragX > 20 && (
            <div
              style={{ opacity: swipeHintOpacity }}
              className="pointer-events-none absolute left-2 z-0 rounded-full border border-white/15 bg-neutral-900/90 px-3 py-1.5 text-xs font-medium text-neutral-200 backdrop-blur-sm"
            >
              ← {prevMonth.name}
            </div>
          )}

          {/* Indikátor dalšího měsíce (viditelný jen při tažení doleva) */}
          {nextMonth && dragX < -20 && (
            <div
              style={{ opacity: swipeHintOpacity }}
              className="pointer-events-none absolute right-2 z-0 rounded-full border border-white/15 bg-neutral-900/90 px-3 py-1.5 text-xs font-medium text-neutral-200 backdrop-blur-sm"
            >
              {nextMonth.name} →
            </div>
          )}

          {/* Samotná karta kalendáře */}
          <div
            style={getCardStyle()}
            onAnimationEnd={() => setEnterAnim(null)}
            className={`relative z-10 flex h-full w-full items-center justify-center will-change-transform ${enterClass}`}
          >
            <button
              type="button"
              onClick={handleImageClick}
              aria-label={`Zvětšit kalendář pro ${month.name}`}
              className="flex h-full w-full items-center justify-center focus:outline-none"
            >
              <img
                src={month.image}
                alt={`Kalendář A+L – ${month.name}`}
                draggable={false}
                className="max-h-full max-w-full rounded-2xl border border-white/10 bg-white object-contain shadow-2xl shadow-black/60"
              />
            </button>
          </div>
        </section>

        {/* Spodní sekce – jen tlačítko Hrát + případná plovoucí hláška o zamčení */}
        <section className="relative mt-2.5 shrink-0">
          {lockMessage && (
            <div
              role="alert"
              className="absolute bottom-full left-0 right-0 z-20 mb-2 flex items-center gap-2 rounded-2xl border border-amber-400/30 bg-neutral-900/95 px-3.5 py-2.5 text-xs leading-snug text-amber-200 shadow-xl backdrop-blur-md"
            >
              <svg
                className="h-4 w-4 shrink-0 text-amber-300"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <p>{lockMessage}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handlePlayClick}
            onAnimationEnd={() => setIsShaking(false)}
            className={`touch-manipulation flex w-full min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r ${month.accent} px-6 py-3 text-base font-bold tracking-wide text-white shadow-lg shadow-black/40 transition active:scale-[0.97] ${
              isShaking ? "animate-shake" : ""
            }`}
          >
            <svg
              className="h-5 w-5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="6" x2="10" y1="11" y2="11" />
              <line x1="8" x2="8" y1="9" y2="13" />
              <line x1="15" x2="15.01" y1="12" y2="12" />
              <line x1="18" x2="18.01" y1="10" y2="10" />
              <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
            </svg>
            <span>Hrát</span>
          </button>
        </section>
      </main>

      {/* Fullscreen náhled po ťuknutí na kalendář */}
      {isZoomed && (
        <div
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-2 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setIsZoomed(false)}
            className="mb-2 self-end rounded-full border border-white/20 bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white"
          >
            Zavřít ✕
          </button>
          <img
            src={month.image}
            alt={`Kalendář A+L – ${month.name}`}
            className="max-h-[88dvh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}