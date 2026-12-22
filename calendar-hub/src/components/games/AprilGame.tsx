"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { APRIL_PHOTOS, type AprilPhotoItem } from "@/data/aprilPhotos";
import { playSfx, triggerHaptic } from "@/lib/sound";
import { shuffleArray } from "@/components/games/shared/pixelArt";
import {
  DevSkipButton,
  GameEndOverlay,
  GameIntroCard,
  GameTopBar,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   DUBEN – Tinder-style Photo Swipe Kvíz ("Je z dubna, nebo ne?")
   - Swipe DOPRAVA (→) = fotka JE z dubna (isApril: true)
   - Swipe DOLEVA  (←) = fotka NENÍ z dubna (isApril: false)
   - Živá počítadla ✓ (správně) a ✗ (špatně), animace po každém swipu
   - Vždy zamíchá balíček při načtení i při každém restartu
   - Prohra po 2 chybách (2× ✗), výhra: "Už celkem historie, co?"
   ===================================================================== */

type Phase = "intro" | "playing" | "lost" | "won";

const SWIPE_SNAP_PX = 68;
const MAX_WRONG = 2;

interface FeedbackFlash {
  id: number;
  correct: boolean;
  label: string;
}

export default function AprilGame({ month }: { month: MonthData }) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [deck, setDeck] = useState<AprilPhotoItem[]>(() =>
    shuffleArray(APRIL_PHOTOS)
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);

  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flyDir, setFlyDir] = useState<"left" | "right" | null>(null);
  const [feedback, setFeedback] = useState<FeedbackFlash | null>(null);

  const pointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastT: number;
    vx: number;
  } | null>(null);
  const flashIdRef = useRef(0);
  const swipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
    };
  }, []);

  const resetAndStart = useCallback(() => {
    if (swipeTimerRef.current) {
      clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
    setDeck(shuffleArray(APRIL_PHOTOS));
    setCardIndex(0);
    setCorrectCount(0);
    setWrongCount(0);
    setDragX(0);
    setDragY(0);
    setIsDragging(false);
    setFlyDir(null);
    setFeedback(null);
    setPhase("playing");
  }, []);

  const currentCard = deck[cardIndex];
  const nextCard = deck[cardIndex + 1];

  const commitChoice = useCallback(
    (guessedIsApril: boolean) => {
      if (phase !== "playing" || flyDir || !currentCard) return;

      const isCorrect = currentCard.isApril === guessedIsApril;
      const dir: "left" | "right" = guessedIsApril ? "right" : "left";
      setFlyDir(dir);
      setIsDragging(false);

      flashIdRef.current += 1;
      const fid = flashIdRef.current;

      if (isCorrect) {
        playSfx("good");
        triggerHaptic(18);
        setFeedback({
          id: fid,
          correct: true,
          label: currentCard.isApril
            ? "✓ Přesně tak!"
            : "✓ Jo! Tahle z dubna nebyla",
        });
      } else {
        playSfx("bad");
        triggerHaptic(65);
        setFeedback({
          id: fid,
          correct: false,
          label: currentCard.isApril
            ? "✗ Kdepak lásko, tahle byla z dubna!"
            : "✗ Tahle z dubna nebyla",
        });
      }

      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextWrong = wrongCount + (isCorrect ? 0 : 1);

      setCorrectCount(nextCorrect);
      setWrongCount(nextWrong);

      swipeTimerRef.current = setTimeout(() => {
        swipeTimerRef.current = null;
        setFlyDir(null);
        setDragX(0);
        setDragY(0);

        if (nextWrong >= MAX_WRONG) {
          setPhase("lost");
          return;
        }

        if (cardIndex + 1 >= deck.length) {
          setPhase("won");
          return;
        }

        setCardIndex((i) => i + 1);
      }, 240);
    },
    [cardIndex, correctCount, currentCard, deck.length, flyDir, phase, wrongCount]
  );

  const handleDevSkip = () => {
    if (swipeTimerRef.current) {
      clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
    setFlyDir(null);
    setIsDragging(false);
    setDragX(0);
    setDragY(0);

    if (phase === "intro" || phase === "lost") {
      resetAndStart();
      return;
    }
    if (phase === "playing") {
      setCorrectCount((c) => c + 1);
      if (cardIndex + 1 >= deck.length) {
        setPhase("won");
      } else {
        setCardIndex((i) => i + 1);
      }
    }
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== "playing" || flyDir || !currentCard) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    pointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastT: performance.now(),
      vx: 0,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId || phase !== "playing" || flyDir) return;
    const now = performance.now();
    const dt = Math.max(1, now - p.lastT);
    p.vx = (e.clientX - p.lastX) / dt;
    p.lastX = e.clientX;
    p.lastT = now;
    setDragX(e.clientX - p.startX);
    setDragY((e.clientY - p.startY) * 0.35);
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    pointerRef.current = null;
    setIsDragging(false);

    if (dragX > SWIPE_SNAP_PX || (dragX > 26 && p.vx > 0.42)) {
      commitChoice(true);
      return;
    }
    if (dragX < -SWIPE_SNAP_PX || (dragX < -26 && p.vx < -0.42)) {
      commitChoice(false);
      return;
    }

    setDragX(0);
    setDragY(0);
  };

  const cardStyle = (): React.CSSProperties => {
    if (flyDir === "right") {
      return {
        transform: "translate3d(135%, 14px, 0) rotate(14deg)",
        opacity: 0,
        transition: "transform 230ms ease-out, opacity 220ms ease-out",
      };
    }
    if (flyDir === "left") {
      return {
        transform: "translate3d(-135%, 14px, 0) rotate(-14deg)",
        opacity: 0,
        transition: "transform 230ms ease-out, opacity 220ms ease-out",
      };
    }
    const rot = Math.max(-14, Math.min(14, dragX * 0.055));
    return {
      transform: `translate3d(${dragX}px, ${dragY}px, 0) rotate(${rot}deg)`,
      transition: isDragging
        ? "none"
        : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
    };
  };

  const rightStampOpacity =
    flyDir === "right" ? 1 : Math.min(1, Math.max(0, (dragX - 18) / 65));
  const leftStampOpacity =
    flyDir === "left" ? 1 : Math.min(1, Math.max(0, (-dragX - 18) / 65));

  return (
    <main className="wood-desk-bg fixed inset-0 flex justify-center overflow-hidden select-none">
      <div
        className="relative flex h-full w-full max-w-[480px] flex-col"
        style={{ touchAction: "none" }}
      >
        <GameTopBar
          month={month}
          icon="📸"
          stat={`${Math.min(deck.length, cardIndex + 1)}/${deck.length}`}
          progress={
            phase !== "intro"
              ? Math.min(1, cardIndex / Math.max(1, deck.length))
              : undefined
          }
          progressColor="#4e8c64"
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {/* Živá počítadla ✓ správně a ✗ špatně */}
        <div className="mt-16 flex shrink-0 items-center justify-center gap-3 px-4 pt-[env(safe-area-inset-top)]">
          <div className="font-pixel-title flex items-center gap-1.5 border-2 border-[#211109] bg-[#dff2e1] px-3 py-1 text-xs font-bold text-[#1e5c29] shadow-[2px_2px_0_#140a05]">
            <span>✓</span>
            <span>{correctCount}</span>
          </div>
          <div className="font-pixel-title flex items-center gap-1.5 border-2 border-[#211109] bg-[#fce0e0] px-3 py-1 text-xs font-bold text-[#8e2222] shadow-[2px_2px_0_#140a05]">
            <span>✗</span>
            <span>
              {wrongCount}/{MAX_WRONG}
            </span>
          </div>
        </div>

        {/* Animovaná zpětná vazba po každém swipu */}
        <div className="flex h-9 shrink-0 items-center justify-center px-4">
          {feedback && (
            <div
              key={feedback.id}
              className={`animate-badge-pop font-pixel-title border-2 border-[#211109] px-3 py-1 text-[11px] font-bold shadow-[2px_2px_0_#140a05] ${
                feedback.correct
                  ? "bg-[#4f9c5b] text-[#fffaf0]"
                  : "bg-[#c94444] text-[#fffaf0]"
              }`}
            >
              {feedback.label}
            </div>
          )}
        </div>

        {/* Balíček Tinder kartiček */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-5 py-2">
          {/* Spodní připravená kartička */}
          {nextCard && phase === "playing" && (
            <div
              aria-hidden="true"
              className="pixel-paper pointer-events-none absolute w-[calc(100%-3rem)] max-w-[330px] scale-[0.94] translate-y-2 p-3 opacity-70"
            >
              <div className="aspect-[4/4] w-full overflow-hidden border-2 border-[#24130b] bg-[#2c1d13]">
                <img
                  src={nextCard.src}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover"
                  style={{ imageRendering: "pixelated" }}
                />
              </div>
              <div className="mt-2.5 h-5" />
            </div>
          )}

          {/* Aktivní swipovací kartička */}
          {currentCard && (phase === "playing" || phase === "intro") && (
            <div
              key={`${cardIndex}-${currentCard.src}`}
              onPointerDown={handleCardPointerDown}
              onPointerMove={handleCardPointerMove}
              onPointerUp={handleCardPointerUp}
              onPointerCancel={handleCardPointerUp}
              style={cardStyle()}
              className="pixel-paper relative z-10 w-full max-w-[330px] cursor-grab p-3 active:cursor-grabbing"
            >
              {/* Razítko DUBEN ✓ (vpravo) */}
              <div
                style={{ opacity: rightStampOpacity }}
                className="font-pixel-title pointer-events-none absolute top-6 left-5 z-20 -rotate-12 border-2 border-[#174d20] bg-[#4ea858] px-2.5 py-1 text-xs font-bold uppercase text-[#fffaf0] shadow-[2px_2px_0_#140a05]"
              >
                ✓ Z dubna
              </div>

              {/* Razítko NENÍ Z DUBNA ✗ (vlevo) */}
              <div
                style={{ opacity: leftStampOpacity }}
                className="font-pixel-title pointer-events-none absolute top-6 right-5 z-20 rotate-12 border-2 border-[#5c1616] bg-[#cf4444] px-2.5 py-1 text-xs font-bold uppercase text-[#fffaf0] shadow-[2px_2px_0_#140a05]"
              >
                ✗ Jiný měsíc
              </div>

              <div className="aspect-[4/4] w-full overflow-hidden border-2 border-[#24130b] bg-[#2c1d13]">
                <img
                  src={currentCard.src}
                  alt={currentCard.caption ?? "Fotka z našeho kvízu"}
                  draggable={false}
                  className="pointer-events-none h-full w-full object-cover"
                  style={{ imageRendering: "pixelated" }}
                />
              </div>

              <div className="mt-2.5 flex min-h-[2.2rem] items-center justify-center text-center">
                <p className="text-xs font-semibold text-[#3d2516]">
                  {currentCard.caption ?? "🤔"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Spodní dotyková tlačítka Doleva / Doprava */}
        {phase === "playing" && (
          <div className="shrink-0 px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => commitChoice(false)}
                className="pixel-btn-paper font-pixel-title touch-manipulation flex min-h-[48px] flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-[#8e2828]"
              >
                <span>←</span>
                <span>Není z dubna</span>
              </button>
              <button
                type="button"
                onClick={() => commitChoice(true)}
                className="pixel-btn-play font-pixel-title touch-manipulation flex min-h-[48px] flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                <span>Je z dubna</span>
                <span>→</span>
              </button>
            </div>
          </div>
        )}

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Náš dubnový fotokvíz 📸"
            bullets={[
              "✅ Schválně, jak dobře si pamatuješ naše fotky?",
              "👉 Swipni DOPRAVA, když je fotka z dubna.",
              "👈 Swipni DOLEVA, když je z jiného měsíce.",
              "⚠️ Jakmile uděláš 2 chyby, tak hraješ odznova.",
            ]}
            startLabel="Zamíchej mi fotky!"
            onStart={resetAndStart}
          />
        )}

        {phase === "lost" && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText={`Skóre: ✓ ${correctCount} • ✗ ${wrongCount}`}
            title="Ajaj, dvě chybičky! 📷"
            subtitle="Trochu se ti ty naše měsíce pomíchaly, zkus to znovu"
            retryLabel="Zkusit znovu"
            onRetry={resetAndStart}
          />
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText={`Správně ✓ ${correctCount} • Chyby ✗ ${wrongCount}`}
            title="Čas běží rychle, když se člověk dobře baví! ⏱️"
            onRetry={resetAndStart}
          />
        )}
      </div>
    </main>
  );
}
