"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { months, type MonthData } from "@/data/months";
import { events } from "@/data/events";
import { checkMonthUnlocked } from "@/lib/dateLock";
import { useDevUnlocked } from "@/lib/devMode";
import DevToggle from "@/components/DevToggle";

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
  const [isEventsOpen, setIsEventsOpen] = useState(false);
  const devUnlocked = useDevUnlocked();

  // Stav pro plynulé tažení prstem a animaci přechodu mezi kartičkami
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

  useEffect(() => {
    sessionStorage.removeItem(SWIPE_STORAGE_KEY);
    if (prevMonth) router.prefetch(`/${prevMonth.slug}/`);
    if (nextMonth) router.prefetch(`/${nextMonth.slug}/`);
  }, [prevMonth, nextMonth, router]);

  useEffect(() => {
    if (!lockMessage) return;
    const timer = setTimeout(() => setLockMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [lockMessage]);

  useEffect(() => {
    if (!isEventsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsEventsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isEventsOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isZoomed || isEventsOpen || exitDirection) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    isHorizontalSwipeRef.current = null;
    didSwipeRef.current = false;
    setEnterAnim(null);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isZoomed || isEventsOpen || exitDirection) return;

    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    if (isHorizontalSwipeRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      isHorizontalSwipeRef.current = Math.abs(dx) > Math.abs(dy);
    }

    if (!isHorizontalSwipeRef.current) return;

    didSwipeRef.current = true;
    setIsDragging(true);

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

    if (dragX < -SWIPE_THRESHOLD && nextMonth) {
      setExitDirection("left");
      sessionStorage.setItem(SWIPE_STORAGE_KEY, "left");
      setTimeout(() => {
        router.push(`/${nextMonth.slug}/`);
      }, 190);
      return;
    }

    if (dragX > SWIPE_THRESHOLD && prevMonth) {
      setExitDirection("right");
      sessionStorage.setItem(SWIPE_STORAGE_KEY, "right");
      setTimeout(() => {
        router.push(`/${prevMonth.slug}/`);
      }, 190);
      return;
    }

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
    const status = checkMonthUnlocked(month.year, month.monthIndex, devUnlocked);

    if (status.isUnlocked) {
      setLockMessage(null);
      router.push(`/${month.slug}/hra/`);
      return;
    }

    const dayWord =
      status.daysRemaining === 1
        ? "den"
        : status.daysRemaining >= 2 && status.daysRemaining <= 4
          ? "dny"
          : "dní";

    setLockMessage(
      `Ještě není ${month.name.toLowerCase()}! Odemkne se nám ${status.unlockDateFormatted} (za ${status.daysRemaining} ${dayWord}).`
    );

    setIsShaking(false);
    requestAnimationFrame(() => setIsShaking(true));
  };

  const getCardStyle = (): React.CSSProperties => {
    if (exitDirection === "left") {
      return {
        transform: "translateX(-115%) rotate(-3deg)",
        opacity: 0,
        transition: "transform 0.2s steps(6), opacity 0.2s ease-out",
      };
    }

    if (exitDirection === "right") {
      return {
        transform: "translateX(115%) rotate(3deg)",
        opacity: 0,
        transition: "transform 0.2s steps(6), opacity 0.2s ease-out",
      };
    }

    if (dragX !== 0 || isDragging) {
      const rotation = Math.max(-4, Math.min(4, dragX * 0.02));
      const opacity = Math.max(0.55, 1 - Math.abs(dragX) / 420);
      return {
        transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
        opacity,
        transition: isDragging
          ? "none"
          : "transform 0.24s steps(6), opacity 0.24s ease",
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

  const swipeHintOpacity = Math.min(1, Math.max(0, (Math.abs(dragX) - 20) / 65));

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="wood-desk-bg flex h-[100dvh] w-full flex-col overflow-hidden text-[#f7edd8] select-none pt-[env(safe-area-inset-top)] pb-[max(0.85rem,env(safe-area-inset-bottom))]"
      style={{ touchAction: "pan-y" }}
    >
      {/* Dřevěná pixel-art horní lišta */}
      <header className="mx-auto flex h-12 w-full max-w-md shrink-0 items-center justify-between px-3">
        <div className="flex w-16 items-center">
          <Link
            href="/?open=1"
            aria-label="Zpět na naše měsíce"
            className="pixel-btn-minimal font-pixel-title inline-flex h-8 w-9 items-center justify-center text-sm"
          >
            ←
          </Link>
        </div>

        <h1 className="flex items-center gap-2">
          <span
            style={{ backgroundColor: month.stamp }}
            className="font-pixel-title border-2 border-[#211109] px-1.5 py-0.5 text-[10px] font-bold text-[#fff9ef] shadow-[2px_2px_0_#140a05]"
          >
            {month.number}
          </span>
          <span className="font-pixel-title text-sm font-bold uppercase tracking-wider text-[#fff4d9] drop-shadow-[2px_2px_0_#180c06]">
            {month.name}
          </span>
        </h1>

        <div className="flex w-16 items-center justify-end">
          <DevToggle compact />
        </div>
      </header>

      {/* Hlavní část – kartička měsíce na dřevěném stole */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-3 pt-0.5">
        <section className="relative flex min-h-0 flex-1 items-center justify-center">
          {prevMonth && dragX > 20 && (
            <div
              style={{ opacity: swipeHintOpacity }}
              className="pixel-paper font-pixel-title pointer-events-none absolute left-2 z-0 px-2.5 py-1 text-[11px]"
            >
              ← {prevMonth.name}
            </div>
          )}

          {nextMonth && dragX < -20 && (
            <div
              style={{ opacity: swipeHintOpacity }}
              className="pixel-paper font-pixel-title pointer-events-none absolute right-2 z-0 px-2.5 py-1 text-[11px]"
            >
              {nextMonth.name} →
            </div>
          )}

          <div
            style={getCardStyle()}
            onAnimationEnd={() => setEnterAnim(null)}
            className={`relative z-10 flex h-full w-full items-center justify-center will-change-transform ${enterClass}`}
          >
            <button
              type="button"
              onClick={handleImageClick}
              aria-label={`Zvětšit náš kalendář pro ${month.name}`}
              className="flex h-full w-full items-center justify-center focus:outline-none"
            >
              <div className="flex max-h-full max-w-full items-center justify-center border-2 border-[#211109] bg-[#fffaf0] p-1 shadow-[5px_5px_0_#150b05]">
                <img
                  src={month.image}
                  alt={`Náš kalendář A+L – ${month.name}`}
                  draggable={false}
                  className="max-h-[calc(100dvh-13.5rem)] max-w-full object-contain"
                />
              </div>
            </button>
          </div>
        </section>

        {/* Spodní pixel-art tlačítka Hrát + minimalistické Události */}
        <section className="relative mt-2.5 shrink-0">
          {lockMessage && !devUnlocked && (
            <div
              role="alert"
              className="pixel-paper absolute bottom-full left-0 right-0 z-20 mb-2.5 flex items-center gap-2.5 px-3.5 py-2.5 text-xs leading-snug"
            >
              <span
                aria-hidden="true"
                className="font-pixel-title shrink-0 border-2 border-[#24130b] bg-[#d99b38] px-1.5 py-0.5 text-[10px] font-bold text-[#24130b]"
              >
                🔒
              </span>
              <p className="font-medium text-[#2d1b10]">{lockMessage}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handlePlayClick}
            onAnimationEnd={() => setIsShaking(false)}
            className={`pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[50px] items-center justify-center gap-2.5 px-6 py-3 text-sm font-bold uppercase tracking-widest ${
              isShaking ? "animate-shake" : ""
            }`}
          >
            <span aria-hidden="true" className="text-base leading-none">
              ♥
            </span>
            <span>Hrát</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEventsOpen(true)}
            className="pixel-btn-minimal touch-manipulation mt-2 flex w-full min-h-[40px] items-center justify-center gap-2 px-6 py-2 text-sm font-semibold tracking-wider"
          >
            <svg
              className="h-4 w-4 shrink-0 text-[#c9ae8c]"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M4 1h2v2h4V1h2v2h2v12H2V3h2V1zm0 4v2h8V5H4zm0 4v4h8V9H4z" />
            </svg>
            <span>Události</span>
          </button>
        </section>
      </main>

      {/* Pixel-art kartička s našimi událostmi */}
      {isEventsOpen && (
        <div
          onClick={() => setIsEventsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Naše události"
          className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-[#140a05]/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up pixel-paper flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden"
          >
            {/* Dřevěná horní lišta kartičky událostí */}
            <div className=" flex shrink-0 items-center justify-between border-b-2 border-[#24130b] bg-[#5e3b24] px-4 py-3 text-[#fff4d9]">
              <h2 className="font-pixel-title text-xs font-bold uppercase tracking-widest drop-shadow-[1px_1px_0_#1a0d06]">
                Naše události {month.year}
              </h2>
              <button
                type="button"
                onClick={() => setIsEventsOpen(false)}
                aria-label="Zavřít"
                className="pixel-btn-minimal font-pixel-title inline-flex h-7 w-7 items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto px-3.5 py-3">
              {months
                .filter((m) => events.some((ev) => ev.monthIndex === m.monthIndex))
                .map((m) => {
                  const isCurrent = m.monthIndex === month.monthIndex;
                  return (
                    <div key={m.slug} className="mb-3 last:mb-0">
                      <p
                        className={`font-pixel-title px-1 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-widest ${
                          isCurrent ? "text-[#8e3333]" : "text-[#7d5e42]"
                        }`}
                      >
                        {isCurrent ? `▸ ${m.name}` : m.name}
                      </p>
                      <ul className="space-y-1.5">
                        {events
                          .filter((ev) => ev.monthIndex === m.monthIndex)
                          .sort((a, b) => a.day - b.day)
                          .map((ev) => {
                            const isRevealed = ev.monthIndex <= month.monthIndex;
                            return (
                              <li
                                key={`${ev.monthIndex}-${ev.day}-${ev.title}`}
                                className={`flex items-center gap-3 border-2 px-2.5 py-2 ${
                                  isCurrent
                                    ? "border-[#24130b] bg-[#efe0c0] shadow-[2px_2px_0_#cbb48c]"
                                    : "border-[#d8c39f] bg-[#fbf3e2]"
                                }`}
                              >
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center text-lg ${
                                    isRevealed
                                      ? "border-2 border-[#24130b] bg-[#fffaf0]"
                                      : "font-pixel-title border-2 border-dashed border-[#a68d67] bg-[#efe2c6] text-sm font-bold text-[#8a6f4b]"
                                  }`}
                                >
                                  {isRevealed ? ev.emoji : "?"}
                                </span>
                                <span
                                  className={`flex-1 text-sm font-semibold ${
                                    isRevealed
                                      ? "text-[#2b190e]"
                                      : "font-pixel-title tracking-[0.28em] text-[#9c825e]"
                                  }`}
                                >
                                  {isRevealed ? ev.title : "???"}
                                </span>
                                <span className="font-pixel-title shrink-0 text-[11px] tabular-nums text-[#6e5036]">
                                  {isRevealed ? ev.day : "?"}. {ev.monthIndex + 1}.
                                </span>
                              </li>
                            );
                          })}
                      </ul>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen náhled kartičky */}
      {isZoomed && (
        <div
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#140a05]/95 p-3"
        >
          <button
            type="button"
            onClick={() => setIsZoomed(false)}
            className="pixel-btn-minimal font-pixel-title mb-3 self-end px-3.5 py-1.5 text-xs uppercase"
          >
            Zavřít ✕
          </button>
          <div className="border-2 border-[#211109] bg-[#fffaf0] p-1 shadow-[5px_5px_0_#0b0502]">
            <img
              src={month.image}
              alt={`Náš kalendář A+L – ${month.name}`}
              className="max-h-[84dvh] max-w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
