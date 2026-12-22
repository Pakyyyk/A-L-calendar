"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { months, type MonthData } from "@/data/months";
import {
  CURATED_EVENT_EMOJIS,
  addCustomEvent,
  deleteCustomEvent,
  events,
  getDaysInMonth,
  useCustomEvents,
} from "@/data/events";
import { checkMonthUnlocked } from "@/lib/dateLock";
import { useDevUnlocked } from "@/lib/devMode";
import { playSfx, triggerHaptic } from "@/lib/sound";
import DevToggle from "@/components/DevToggle";

interface MonthCardViewProps {
  month: MonthData;
  prevMonth?: MonthData | null;
  nextMonth?: MonthData | null;
}

const SWIPE_DISTANCE_THRESHOLD = 56;
const SWIPE_VELOCITY_THRESHOLD = 0.36; // px / ms pro rychlý švih prstem
const TRANSITION_MS = 250;

export default function MonthCardView({ month }: MonthCardViewProps) {
  const router = useRouter();
  const devUnlocked = useDevUnlocked();
  const customEvents = useCustomEvents();

  const [activeIndex, setActiveIndex] = useState(month.monthIndex);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [isEventsOpen, setIsEventsOpen] = useState(false);

  // Formulář pro přidání vlastní události
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newDay, setNewDay] = useState<number>(1);
  const [newTitle, setNewTitle] = useState("");
  const [selectedEmoji, setSelectedEmoji] = useState("❤️");
  const [customEmojiInput, setCustomEmojiInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Stav pro plynulé přetahování kartiček prstem (i myší)
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnappingBack, setIsSnappingBack] = useState(false);
  const [exitDir, setExitDir] = useState<"left" | "right" | null>(null);

  const pointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    lockedAxis: "x" | "y" | null;
  } | null>(null);

  const currentMonth = months[activeIndex] ?? month;
  const prevMonth = activeIndex > 0 ? months[activeIndex - 1] : null;
  const nextMonth =
    activeIndex < months.length - 1 ? months[activeIndex + 1] : null;

  const maxDayInMonth = getDaysInMonth(
    currentMonth.year,
    currentMonth.monthIndex
  );

  // Aktualizace URL a titulku při přelistování na jiný měsíc + přednačtení hry
  useEffect(() => {
    const targetPath = `/${currentMonth.slug}/`;
    if (
      typeof window !== "undefined" &&
      window.location.pathname !== targetPath
    ) {
      window.history.replaceState(null, "", targetPath);
    }
    if (typeof document !== "undefined") {
      document.title = `${currentMonth.name} ${currentMonth.year} | Kalendář A+L`;
    }
    router.prefetch(`/${currentMonth.slug}/hra/`);
  }, [currentMonth, router]);

  // Přednačtení obrázků sousedních měsíců, aby bylo přelistování okamžité
  useEffect(() => {
    [prevMonth, nextMonth].forEach((m) => {
      if (!m) return;
      const img = new window.Image();
      img.src = m.image;
    });
  }, [prevMonth, nextMonth]);

  useEffect(() => {
    if (!lockMessage) return;
    const timer = setTimeout(() => setLockMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [lockMessage]);

  const triggerMonthSwipe = useCallback(
    (direction: "left" | "right") => {
      if (exitDir) return;
      if (direction === "left" && !nextMonth) return;
      if (direction === "right" && !prevMonth) return;

      playSfx("flip");
      setIsDragging(false);
      setIsSnappingBack(false);
      setExitDir(direction);
      setLockMessage(null);

      setTimeout(() => {
        setActiveIndex((idx) =>
          direction === "left"
            ? Math.min(months.length - 1, idx + 1)
            : Math.max(0, idx - 1)
        );
        setExitDir(null);
        setDragX(0);
      }, TRANSITION_MS);
    },
    [exitDir, nextMonth, prevMonth]
  );

  // Podpora šipek na klávesnici a Escape pro zavření událostí
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isEventsOpen) {
        if (e.key === "Escape") setIsEventsOpen(false);
        return;
      }
      if (e.key === "ArrowLeft") triggerMonthSwipe("right");
      if (e.key === "ArrowRight") triggerMonthSwipe("left");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isEventsOpen, triggerMonthSwipe]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEventsOpen || exitDir) return;
    if ((e.target as HTMLElement).closest("a,button,[role='dialog']")) return;
    setIsSnappingBack(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    pointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: now,
      velocityX: 0,
      lockedAxis: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId || isEventsOpen || exitDir) return;

    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;

    if (p.lockedAxis === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      p.lockedAxis = Math.abs(dx) >= Math.abs(dy) * 0.8 ? "x" : "y";
    }

    if (p.lockedAxis !== "x") return;

    const now = performance.now();
    const dt = Math.max(1, now - p.lastTime);
    p.velocityX = (e.clientX - p.lastX) / dt;
    p.lastX = e.clientX;
    p.lastTime = now;

    setIsDragging(true);

    // Pružný odpor na prvním (Leden) a posledním (Prosinec) měsíci
    const isEdgeBlocked = (dx > 0 && !prevMonth) || (dx < 0 && !nextMonth);
    setDragX(isEdgeBlocked ? dx * 0.22 : dx);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    pointerRef.current = null;

    if (p.lockedAxis !== "x" || exitDir) {
      setIsDragging(false);
      setDragX(0);
      return;
    }

    setIsDragging(false);

    const wantsNext =
      (dragX < -SWIPE_DISTANCE_THRESHOLD ||
        (dragX < -22 && p.velocityX < -SWIPE_VELOCITY_THRESHOLD)) &&
      nextMonth;
    const wantsPrev =
      (dragX > SWIPE_DISTANCE_THRESHOLD ||
        (dragX > 22 && p.velocityX > SWIPE_VELOCITY_THRESHOLD)) &&
      prevMonth;

    if (wantsNext) {
      triggerMonthSwipe("left");
      return;
    }
    if (wantsPrev) {
      triggerMonthSwipe("right");
      return;
    }

    // Nedotažený swipe -> plynulý návrat na střed
    setIsSnappingBack(true);
    setDragX(0);
  };

  const handlePlayClick = () => {
    const status = checkMonthUnlocked(
      currentMonth.year,
      currentMonth.monthIndex,
      devUnlocked
    );

    if (status.isUnlocked) {
      playSfx("tap");
      setLockMessage(null);
      router.push(`/${currentMonth.slug}/hra/`);
      return;
    }

    playSfx("bad");
    triggerHaptic(40);
    const dayWord =
      status.daysRemaining === 1
        ? "den"
        : status.daysRemaining >= 2 && status.daysRemaining <= 4
          ? "dny"
          : "dní";

    setLockMessage(
      `Ještě není ${currentMonth.name.toLowerCase()}, lásko! Tenhle měsíc se nám odemkne ${status.unlockDateFormatted} (za ${status.daysRemaining} ${dayWord}).`
    );

    setIsShaking(false);
    requestAnimationFrame(() => setIsShaking(true));
  };

  const openAddForm = () => {
    playSfx("tap");
    setNewDay((d) => Math.max(1, Math.min(maxDayInMonth, d)));
    setFormError(null);
    setIsAddOpen(true);
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const finalEmoji = (customEmojiInput.trim() || selectedEmoji).trim();
    const finalTitle = newTitle.trim();

    if (!Number.isFinite(newDay) || newDay < 1 || newDay > maxDayInMonth) {
      setFormError(`Lásko, vyber den od 1 do ${maxDayInMonth}.`);
      return;
    }
    if (!finalTitle) {
      setFormError("Napiš mi tam, o jakou naši událost jde ♥");
      return;
    }
    if (!finalEmoji) {
      setFormError("Vyber k tomu aspoň jednoho smajlíka 😊");
      return;
    }

    const saved = addCustomEvent({
      day: newDay,
      monthIndex: currentMonth.monthIndex,
      title: finalTitle,
      emoji: finalEmoji,
    });

    if (saved) {
      playSfx("event");
      triggerHaptic(20);
      setNewTitle("");
      setCustomEmojiInput("");
      setFormError(null);
      setIsAddOpen(false);
    }
  };

  const handleDeleteCustom = (id: string) => {
    playSfx("tap");
    triggerHaptic(15);
    deleteCustomEvent(id);
  };

  // Která sousední kartička vykukuje zespodu během swipu
  const peekDirection: "left" | "right" | null =
    exitDir ?? (dragX < -4 ? "left" : dragX > 4 ? "right" : null);
  const incomingMonth =
    peekDirection === "left"
      ? nextMonth
      : peekDirection === "right"
        ? prevMonth
        : null;

  const headerMonth = exitDir && incomingMonth ? incomingMonth : currentMonth;
  const headerIndex = headerMonth.monthIndex;

  const swipeProgress = exitDir ? 1 : Math.min(1, Math.abs(dragX) / 210);

  const getTopCardStyle = (): React.CSSProperties => {
    if (exitDir === "left") {
      return {
        transform: "translate3d(-118%, 6px, 0) rotate(-7deg)",
        opacity: 0,
        transition: `transform ${TRANSITION_MS}ms cubic-bezier(0.32, 0.72, 0, 1), opacity ${TRANSITION_MS}ms ease-out`,
      };
    }
    if (exitDir === "right") {
      return {
        transform: "translate3d(118%, 6px, 0) rotate(7deg)",
        opacity: 0,
        transition: `transform ${TRANSITION_MS}ms cubic-bezier(0.32, 0.72, 0, 1), opacity ${TRANSITION_MS}ms ease-out`,
      };
    }
    if (dragX !== 0 || isDragging) {
      const rot = Math.max(-7, Math.min(7, dragX * 0.032));
      const liftY = -Math.min(6, Math.abs(dragX) * 0.03);
      return {
        transform: `translate3d(${dragX}px, ${liftY}px, 0) rotate(${rot}deg)`,
        transition: "none",
      };
    }
    return {
      transform: "translate3d(0, 0, 0) rotate(0deg)",
      transition: isSnappingBack
        ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
        : "none",
    };
  };

  const getUnderCardStyle = (): React.CSSProperties => {
    const scale = 0.93 + 0.07 * swipeProgress;
    const shiftX =
      peekDirection === "left"
        ? (1 - swipeProgress) * 18
        : peekDirection === "right"
          ? -(1 - swipeProgress) * 18
          : 0;
    const tilt =
      peekDirection === "left"
        ? (1 - swipeProgress) * 2
        : peekDirection === "right"
          ? -(1 - swipeProgress) * 2
          : 0;
    return {
      transform: `translate3d(${shiftX}px, ${(1 - swipeProgress) * 6}px, 0) scale(${scale}) rotate(${tilt}deg)`,
      opacity: 0.65 + 0.35 * swipeProgress,
      transition: isDragging
        ? "none"
        : `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${TRANSITION_MS}ms ease`,
    };
  };

  const swipeHintOpacity = Math.min(
    1,
    Math.max(0, (Math.abs(dragX) - 18) / 55)
  );

  const allMergedEvents = useMemo(
    () => [...events, ...customEvents],
    [customEvents]
  );

  // Události v aktuálním měsíci (nahoře odhalené) a všechny ostatní (dole)
  const currentMonthEvents = useMemo(
    () =>
      allMergedEvents
        .filter((ev) => ev.monthIndex === currentMonth.monthIndex)
        .sort((a, b) => a.day - b.day),
    [allMergedEvents, currentMonth.monthIndex]
  );

  const otherMonthsEvents = useMemo(
    () =>
      allMergedEvents
        .filter((ev) => ev.monthIndex !== currentMonth.monthIndex)
        .sort((a, b) => a.monthIndex - b.monthIndex || a.day - b.day),
    [allMergedEvents, currentMonth.monthIndex]
  );

  const activeEmojiPreview = (customEmojiInput.trim() || selectedEmoji).trim();

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      className="wood-desk-bg flex h-[100dvh] w-full flex-col overflow-hidden text-[#f7edd8] select-none pt-[env(safe-area-inset-top)] pb-[max(0.85rem,env(safe-area-inset-bottom))]"
      style={{ touchAction: "none" }}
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
            style={{ backgroundColor: headerMonth.stamp }}
            className="font-pixel-title border-2 border-[#211109] px-1.5 py-0.5 text-[10px] font-bold text-[#fff9ef] shadow-[2px_2px_0_#140a05]"
          >
            {headerMonth.number}
          </span>
          <span className="font-pixel-title text-sm font-bold uppercase tracking-wider text-[#fff4d9] drop-shadow-[2px_2px_0_#180c06]">
            {headerMonth.name}
          </span>
        </h1>

        <div className="flex w-16 items-center justify-end">
          <DevToggle compact />
        </div>
      </header>

      {/* Hlavní část – štos měsíčních kartiček s animací přelistování swipem */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-3 pt-0.5">
        <section className="relative flex min-h-0 flex-1 cursor-grab items-center justify-center active:cursor-grabbing">
          {prevMonth && dragX > 18 && !exitDir && (
            <div
              style={{ opacity: swipeHintOpacity }}
              className="pixel-paper font-pixel-title pointer-events-none absolute top-2 left-2 z-30 px-2.5 py-1 text-[11px]"
            >
              ← {prevMonth.name}
            </div>
          )}

          {nextMonth && dragX < -18 && !exitDir && (
            <div
              style={{ opacity: swipeHintOpacity }}
              className="pixel-paper font-pixel-title pointer-events-none absolute top-2 right-2 z-30 px-2.5 py-1 text-[11px]"
            >
              {nextMonth.name} →
            </div>
          )}

          {incomingMonth && (
            <div
              key={`under-${incomingMonth.slug}`}
              style={getUnderCardStyle()}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center will-change-transform"
            >
              <div className="flex max-h-full max-w-full items-center justify-center border-2 border-[#211109] bg-[#fffaf0] p-1 shadow-[4px_4px_0_#d8c29d,6px_6px_0_#211109]">
                <img
                  src={incomingMonth.image}
                  alt=""
                  draggable={false}
                  className={`${
                    incomingMonth.slug === "brezen"
                      ? "max-h-[calc(100dvh-18.2rem)]"
                      : "max-h-[calc(100dvh-14.2rem)]"
                  } max-w-full object-contain`}
                />
              </div>
            </div>
          )}

          <div
            key={`top-${currentMonth.slug}`}
            style={getTopCardStyle()}
            onTransitionEnd={() => setIsSnappingBack(false)}
            className="relative z-10 flex h-full w-full items-center justify-center will-change-transform"
          >
            <div className="relative flex max-h-full max-w-full items-center justify-center border-2 border-[#211109] bg-[#fffaf0] p-1 shadow-[4px_4px_0_#d8c29d,6px_6px_0_#211109]">
              <img
                src={currentMonth.image}
                alt={`Náš kalendář A+L – ${currentMonth.name}`}
                draggable={false}
                className={`pointer-events-none ${
                  currentMonth.slug === "brezen"
                    ? "max-h-[calc(100dvh-18.2rem)]"
                    : "max-h-[calc(100dvh-14.2rem)]"
                } max-w-full object-contain`}
              />
            </div>
          </div>
        </section>

        {/* Tečky 12 měsíců pro přehled při swipování */}
        <div
          aria-hidden="true"
          className="mt-2 flex shrink-0 items-center justify-center gap-1.5"
        >
          {months.map((m, idx) => (
            <span
              key={m.slug}
              style={
                idx === headerIndex ? { backgroundColor: m.stamp } : undefined
              }
              className={`h-1.5 transition-all ${
                idx === headerIndex
                  ? "w-4 border border-[#1a0d06]"
                  : "w-1.5 bg-[#6e4c34]/60"
              }`}
            />
          ))}
        </div>

        {/* Spodní pixel-art tlačítka Hrát + Události */}
        <section className="relative mt-2 shrink-0">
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

          {currentMonth.slug === "brezen" && (
            <div
              role="alert"
              className="pixel-warning mb-2 flex items-start gap-2.5 p-3 text-xs leading-snug"
            >
              <span
                aria-hidden="true"
                className="font-pixel-title shrink-0 border-2 border-[#24130b] bg-[#f2b705] px-1.5 py-0.5 text-xs font-bold text-[#24130b]"
              >
                !
              </span>
              <p className="font-bold text-[#2b1808]">
                tahle hra má náš osobní obsah – raději ji nehraj před rodiči 😄
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handlePlayClick}
            onAnimationEnd={() => setIsShaking(false)}
            className={`pixel-btn-play font-pixel-title touch-manipulation flex w-full min-h-[48px] items-center justify-center gap-2.5 px-6 py-2.5 text-sm font-bold uppercase tracking-widest ${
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
            onClick={() => {
              playSfx("tap");
              setIsAddOpen(false);
              setFormError(null);
              setIsEventsOpen(true);
            }}
            className="pixel-btn-minimal touch-manipulation mt-2 flex w-full min-h-[38px] items-center justify-center gap-2 px-6 py-1.5 text-sm font-semibold tracking-wider"
          >
            <svg
              className="h-4 w-4 shrink-0 text-[#c9ae8c]"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M4 1h2v2h4V1h2v2h2v12H2V3h2V1zm0 4v2h8V5H4zm0 4v4h8V9H4z" />
            </svg>
            <span>
              Události
              {currentMonthEvents.length > 0
                ? ` (${currentMonthEvents.length})`
                : ""}
            </span>
          </button>
        </section>
      </main>

      {/* Pixel-art kartička s událostmi + přidávání vlastních událostí s emoji */}
      {isEventsOpen && (
        <div
          onClick={() => setIsEventsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Naše události"
          style={{ touchAction: "auto" }}
          className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-[#140a05]/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up pixel-paper flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden"
          >
            <div className="flex shrink-0 items-center justify-between border-b-2 border-[#24130b] bg-[#5e3b24] px-4 py-3 text-[#fff4d9]">
              <h2 className="font-pixel-title text-xs font-bold uppercase tracking-widest drop-shadow-[1px_1px_0_#1a0d06]">
                Naše události • {currentMonth.name}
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

            <div
              className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3"
              style={{ touchAction: "pan-y" }}
            >
              {/* 1. VRCH: Události v tomhle měsíci + tlačítko Přidat */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="font-pixel-title px-1 text-[10px] font-bold uppercase tracking-widest text-[#8e3333]">
                    ▸ {currentMonth.name}
                  </p>

                  {!isAddOpen && (
                    <button
                      type="button"
                      onClick={openAddForm}
                      className="pixel-btn-play font-pixel-title px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                    >
                      + Přidat naši událost
                    </button>
                  )}
                </div>

                {/* Formulář pro přidání vlastní události */}
                {isAddOpen && (
                  <form
                    onSubmit={handleCreateEvent}
                    className="mb-3 border-2 border-[#24130b] bg-[#fbf3e2] p-3 shadow-[3px_3px_0_#cbb48c]"
                  >
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="font-pixel-title text-[10px] font-bold uppercase tracking-wider text-[#5e3b24]">
                        Zapiš nám novou událost ({currentMonth.name})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddOpen(false);
                          setFormError(null);
                        }}
                        className="font-pixel-title text-[10px] font-bold text-[#8e3333]"
                      >
                        Zrušit ✕
                      </button>
                    </div>

                    {/* 1) Den v měsíci */}
                    <div className="mb-2.5">
                      <label className="font-pixel-title mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#4d311d]">
                        1. Který den to je? (1–{maxDayInMonth})
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setNewDay((d) => Math.max(1, d - 1))
                          }
                          className="pixel-btn-paper font-pixel-title h-9 w-9 text-sm font-bold"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={maxDayInMonth}
                          value={newDay}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!Number.isNaN(val)) {
                              setNewDay(
                                Math.max(1, Math.min(maxDayInMonth, val))
                              );
                            }
                          }}
                          className="font-pixel-title h-9 w-16 border-2 border-[#24130b] bg-[#fffaf0] text-center text-sm font-bold text-[#2b190e] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewDay((d) => Math.min(maxDayInMonth, d + 1))
                          }
                          className="pixel-btn-paper font-pixel-title h-9 w-9 text-sm font-bold"
                        >
                          +
                        </button>
                        <span className="font-pixel-title text-xs text-[#6e5036]">
                          . {currentMonth.monthIndex + 1}. {currentMonth.year}
                        </span>
                      </div>
                    </div>

                    {/* 2) Název / popis události */}
                    <div className="mb-2.5">
                      <label className="font-pixel-title mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#4d311d]">
                        2. Co spolu máme v plánu (nebo jsme zažili)?
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Např. Naše rande, výlet, oslava..."
                        className="w-full border-2 border-[#24130b] bg-[#fffaf0] px-2.5 py-2 text-sm font-medium text-[#2b190e] placeholder:text-[#a68d6d] focus:outline-none"
                      />
                    </div>

                    {/* 3) Výběr emoji + možnost napsat vlastní */}
                    <div className="mb-2.5">
                      <div className="mb-1 flex items-center justify-between">
                        <label className="font-pixel-title text-[10px] font-bold uppercase tracking-wider text-[#4d311d]">
                          3. Vyber k tomu smajlíka
                        </label>
                        <span className="inline-flex items-center gap-1 border border-[#c9b18a] bg-[#fffaf0] px-2 py-0.5 text-xs font-semibold text-[#4d311d]">
                          Vybráno: <span className="text-base">{activeEmojiPreview || "❓"}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-8 gap-1 border-2 border-[#c9b18a] bg-[#efe2c6] p-1.5">
                        {CURATED_EVENT_EMOJIS.map((emo) => {
                          const isChosen =
                            !customEmojiInput.trim() && selectedEmoji === emo;
                          return (
                            <button
                              key={emo}
                              type="button"
                              onClick={() => {
                                playSfx("tap");
                                setSelectedEmoji(emo);
                                setCustomEmojiInput("");
                              }}
                              className={`flex h-9 items-center justify-center border text-lg transition ${
                                isChosen
                                  ? "border-[#24130b] bg-[#fffaf0] shadow-[2px_2px_0_#24130b]"
                                  : "border-transparent hover:bg-[#fbf3e2]"
                              }`}
                            >
                              {emo}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-xs font-medium text-[#5c3e28]">
                          Nebo tam dej jakýkoliv jiný:
                        </span>
                        <input
                          type="text"
                          maxLength={8}
                          value={customEmojiInput}
                          onChange={(e) => setCustomEmojiInput(e.target.value)}
                          placeholder="😊"
                          aria-label="Vlastní emoji"
                          className="h-9 w-16 border-2 border-[#24130b] bg-[#fffaf0] text-center text-base focus:outline-none"
                        />
                      </div>
                    </div>

                    {formError && (
                      <p className="mb-2 border-2 border-[#8e3333] bg-[#fde2e2] px-2.5 py-1.5 text-xs font-semibold text-[#7a1f1f]">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="pixel-btn-play font-pixel-title flex w-full min-h-[42px] items-center justify-center text-xs font-bold uppercase tracking-widest"
                    >
                      Zapsat do našeho kalendáře ♥
                    </button>
                  </form>
                )}

                {currentMonthEvents.length > 0 ? (
                  <ul className="space-y-1.5">
                    {currentMonthEvents.map((ev, idx) => (
                      <li
                        key={
                          ev.id ??
                          `cur-${ev.monthIndex}-${ev.day}-${ev.title}-${idx}`
                        }
                        className="flex items-center gap-2.5 border-2 border-[#24130b] bg-[#efe0c0] px-2.5 py-2 shadow-[2px_2px_0_#cbb48c]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#24130b] bg-[#fffaf0] text-lg">
                          {ev.emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-[#2b190e]">
                            {ev.title}
                          </p>
                          {ev.isCustom && (
                            <span className="font-pixel-title text-[9px] uppercase tracking-wider text-[#8e4b33]">
                              zapsala jsi ty ♥
                            </span>
                          )}
                        </div>
                        <span className="font-pixel-title shrink-0 text-[11px] tabular-nums text-[#6e5036]">
                          {ev.day}. {ev.monthIndex + 1}.
                        </span>
                        {ev.isCustom && ev.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustom(ev.id!)}
                            aria-label={`Smazat událost ${ev.title}`}
                            title="Smazat vlastní událost"
                            className="pixel-btn-paper font-pixel-title ml-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center text-[11px] font-bold text-[#8e3333]"
                          >
                            ✕
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="border-2 border-[#24130b] bg-[#efe0c0] px-3 py-2.5 text-xs font-medium text-[#5c3e28] shadow-[2px_2px_0_#cbb48c]">
                    Tady zatím nemáme nic zapsaného – klidně nám sem hned něco
                    přidej, lásko ♥
                  </div>
                )}
              </div>

              {/* 2. SPODEK: Všechny ostatní události s otazníky (vlastní události jsou vidět i s možností přehledu) */}
              {otherMonthsEvents.length > 0 && (
                <div className="mt-4 border-t-2 border-dashed border-[#c9b18a] pt-3">
                  <p className="font-pixel-title px-1 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-[#7d5e42]">
                    Další naše události v roce ({otherMonthsEvents.length})
                  </p>
                  <ul className="space-y-1.5">
                    {otherMonthsEvents.map((ev, idx) =>
                      ev.isCustom ? (
                        <li
                          key={ev.id ?? `other-cust-${idx}`}
                          className="flex items-center gap-2.5 border-2 border-[#c9b18a] bg-[#fbf3e2] px-2.5 py-2"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#7d5e42] bg-[#fffaf0] text-base">
                            {ev.emoji}
                          </span>
                          <span className="flex-1 truncate text-xs font-semibold text-[#3d2516]">
                            {ev.title}
                          </span>
                          <span className="font-pixel-title shrink-0 text-[10px] tabular-nums text-[#7d5e42]">
                            {ev.day}. {ev.monthIndex + 1}.
                          </span>
                        </li>
                      ) : (
                        <li
                          key={`masked-${ev.monthIndex}-${ev.day}-${ev.title}-${idx}`}
                          className="flex items-center gap-3 border-2 border-[#d8c39f] bg-[#fbf3e2] px-2.5 py-2"
                        >
                          <span className="font-pixel-title flex h-9 w-9 shrink-0 items-center justify-center border-2 border-dashed border-[#a68d67] bg-[#efe2c6] text-sm font-bold text-[#8a6f4b]">
                            ?
                          </span>
                          <span className="font-pixel-title flex-1 text-sm tracking-[0.28em] text-[#9c825e]">
                            ???
                          </span>
                          <span className="font-pixel-title shrink-0 text-[11px] tabular-nums text-[#8a6f4b]">
                            ?. ?.
                          </span>
                        </li>
                      )
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
