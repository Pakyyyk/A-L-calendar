"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MonthData } from "@/data/months";
import { useUnlockedAchievements } from "@/lib/achievements";
import { useDevUnlocked } from "@/lib/devMode";
import { playSfx, triggerHaptic } from "@/lib/sound";
import {
  BOY_BACK,
  BOY_PAL,
  GIRL_BACK,
  GIRL_PAL,
  clamp,
  clamp01,
  getSprite,
  rand,
  randInt,
} from "@/components/games/shared/pixelArt";
import {
  DevSkipButton,
  GameEndOverlay,
  GameIntroCard,
  GameTopBar,
  saveEndlessBestScore,
  useEndlessBestScore,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   ČERVENEC – Cesta na kole do večerky & nákup s rozpočtem (pixel art)
   Dvoufázová hra s CHECKPOINTEM mezi fázemi:
   1. Fáze (~2 minuty = 120 s):
      - 4 jízdní pruhy: 2 levé pruhy jedou v protisměru, 2 pravé pruhy
        jedou stejným směrem jako my!
      - Subway Surfers ovládání: švihnutím doleva/doprava plynule přejíždíme
        mezi 4 pruhy – já jedu na kole přímo před tebou a oba se hýbeme
        v jedné přímce úplně stejně!
   2. Plynulá pixel-art animace příjezdu a vstupu do "VEČERKY".
   3. Fáze (CHECKPOINT!): Nákup podle našeho seznamu s omezeným rozpočtem.
   4. Výhra: "Jedem si udělat mňamku do karavanu!"
   ===================================================================== */

const W = 160;
const BIKE_DURATION_SEC = 120; // ~2 minuty jízdy do večerky
const ROAD_L = 16;
const ROAD_R = 144; // šířka silnice 128 px -> 4 pruhy po 32 px!
const LANE_CENTERS = [32, 64, 96, 128] as const;
const BUDGET_LIMIT = 370; // 8 povinných položek stojí přesně 355 Kč!

type Phase =
  | "intro"
  | "biking"
  | "bikeCrash"
  | "enteringStore"
  | "shopping"
  | "shopFail"
  | "won";

interface ShopItem {
  id: string;
  name: string;
  emoji: string;
  price: number;
  required: boolean;
}

const SHOP_ITEMS: ShopItem[] = [
  { id: "ryze", name: "rýže", emoji: "🍚", price: 35, required: true },
  { id: "monster1", name: "Monster White (1/4)", emoji: "⚡", price: 38, required: false },
  { id: "smetana", name: "smetana", emoji: "🥛", price: 32, required: true },
  { id: "kureci", name: "kuřecí maso", emoji: "🍗", price: 119, required: true },
  { id: "monster2", name: "Monster Mango (2/4)", emoji: "⚡", price: 38, required: false },
  { id: "paprika", name: "sladká paprika", emoji: "🌶️", price: 24, required: true },
  { id: "makeup", name: "makeup", emoji: "💄", price: 129, required: false },
  { id: "protlak", name: "rajčatový protlak", emoji: "🥫", price: 26, required: true },
  { id: "monster3", name: "Monster Pink (3/4)", emoji: "⚡", price: 38, required: false },
  { id: "kari", name: "kari", emoji: "🍛", price: 25, required: true },
  { id: "bonbony", name: "bonbony", emoji: "🍬", price: 34, required: false },
  { id: "maslo", name: "máslo", emoji: "🧈", price: 59, required: true },
  { id: "monster4", name: "Monster Green (4/4)", emoji: "⚡", price: 38, required: false },
  { id: "eiskaffee", name: "eiskaffee", emoji: "🧋", price: 35, required: true },
  { id: "bramburky", name: "brambůrky", emoji: "🥔", price: 39, required: false },
];

const REQUIRED_LIST = SHOP_ITEMS.filter((i) => i.required);

interface Car {
  lane: number; // 0, 1 = protisměr; 2, 3 = náš směr
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  oncoming: boolean;
  color: string;
}

const CAR_COLORS = ["#cf3e3e", "#3b78c4", "#e0a92b", "#4f9e5e", "#eae6dc", "#7a52ab"];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

export default function JulyGame({ month }: { month: MonthData }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const swipeRef = useRef<{
    id: number;
    anchorX: number;
    anchorY: number;
    swiped: boolean;
  } | null>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [timeLeftUI, setTimeLeftUI] = useState(BIKE_DURATION_SEC);
  const [isEndless, setIsEndless] = useState(false);
  const [endlessDistUI, setEndlessDistUI] = useState(0);
  const [basket, setBasket] = useState<string[]>([]);
  const [shopFailReason, setShopFailReason] = useState("");
  const [showListModal, setShowListModal] = useState(false);

  const endlessBestUI = useEndlessBestScore(month.slug);
  const unlocked = useUnlockedAchievements();
  const devUnlocked = useDevUnlocked();
  const canPlayEndless = unlocked.includes(month.slug) || devUnlocked;

  const gameRef = useRef({
    H: 290,
    t: 0,
    phase: "intro" as Phase,
    endless: false,
    distance: 0,
    elapsed: 0,
    scroll: 0,
    laneIndex: 2, // začínáme v pravém vnitřním pruhu (náš směr!)
    currentX: LANE_CENTERS[2] as number,
    velX: 0,
    cars: [] as Car[],
    spawnT: 0.85,
    enterT: 0,
  });

  const shiftLane = (delta: -1 | 1) => {
    const G = gameRef.current;
    if (G.phase !== "biking") return;
    const next = clamp(G.laneIndex + delta, 0, 3);
    if (next !== G.laneIndex) {
      G.laneIndex = next;
      playSfx("tap");
      triggerHaptic(10);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const G = gameRef.current;
    const girlBack = getSprite("july-girl-back", GIRL_BACK, GIRL_PAL);
    const boyBack = getSprite("july-boy-back", BOY_BACK, BOY_PAL);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      const H = Math.max(
        245,
        Math.min(400, Math.round((W * rect.height) / rect.width))
      );
      canvas.width = W;
      canvas.height = H;
      G.H = H;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || G.phase !== "biking") return;
      if (e.key === "ArrowLeft" || e.key === "a") shiftLane(-1);
      if (e.key === "ArrowRight" || e.key === "d") shiftLane(1);
    };
    window.addEventListener("keydown", onKey);

    const spawnCar = () => {
      // Vždy necháme bezpečný průjezd (v nekonečném módu při vysoké rychlosti povolíme až 3 obsazené pruhy ze 4)
      const maxBusy = G.endless && G.elapsed > 35 ? 3 : 2;
      const busyLanes = new Set(
        G.cars.filter((c) => c.y < 84).map((c) => c.lane)
      );
      if (busyLanes.size >= maxBusy) return;

      const available = [0, 1, 2, 3].filter((l) => !busyLanes.has(l));
      if (available.length === 0) return;
      const lane = available[randInt(available.length)];
      const oncoming = lane < 2; // Levé 2 pruhy (0, 1) = protisměr; pravé 2 pruhy (2, 3) = náš směr!
      const speedMult = G.endless
        ? 1 + Math.min(1.6, G.elapsed * 0.012)
        : 1;

      G.cars.push({
        lane,
        x: LANE_CENTERS[lane],
        y: -32,
        w: 16,
        h: 26,
        speed: (oncoming ? rand(76, 98) : rand(34, 48)) * speedMult,
        oncoming,
        color: CAR_COLORS[randInt(CAR_COLORS.length)],
      });
    };

    let uiAcc = 0;
    const update = (dt: number) => {
      G.t += dt;

      if (G.phase === "biking") {
        // Subway Surfers super-plynulé pružné přejetí mezi pruhy!
        const targetX = LANE_CENTERS[G.laneIndex];
        const prevX = G.currentX;
        const alpha = 1 - Math.exp(-22 * dt);
        G.currentX = prevX + (targetX - prevX) * alpha;
        G.velX = (G.currentX - prevX) / Math.max(0.001, dt);

        G.elapsed += dt;
        const progress = clamp01(G.elapsed / BIKE_DURATION_SEC);
        const roadSpeed = G.endless
          ? 68 + G.elapsed * 1.35
          : 66 + progress * 18;
        G.scroll += roadSpeed * dt;
        G.distance = Math.floor(G.scroll * 0.25);

        if (G.endless || BIKE_DURATION_SEC - G.elapsed > 2.5) {
          G.spawnT -= dt;
          if (G.spawnT <= 0) {
            spawnCar();
            if (G.endless) {
              const ramp = Math.min(0.7, G.elapsed * 0.008);
              G.spawnT = rand(0.58, 0.98) * (1 - ramp);
            } else {
              G.spawnT = rand(0.62, 1.05) * (1 - progress * 0.22);
            }
          }
        }

        // Oba jedeme v jedné přímce za sebou (já vpředu, ty za mnou!)
        const boyY = Math.round(G.H * 0.64);
        const girlY = Math.round(G.H * 0.8);

        for (const c of G.cars) {
          c.y += c.speed * dt;
          const hitX = Math.abs(c.x - G.currentX) < 11;
          if (!hitX) continue;

          const hitBoy =
            c.y + c.h / 2 > boyY - 10 && c.y - c.h / 2 < boyY + 8;
          const hitGirl =
            c.y + c.h / 2 > girlY - 10 && c.y - c.h / 2 < girlY + 8;

          if (hitBoy || hitGirl) {
            G.phase = "bikeCrash";
            if (G.endless) {
              setEndlessDistUI(G.distance);
              saveEndlessBestScore(month.slug, G.distance);
            }
            setPhase("bikeCrash");
            return;
          }
        }
        G.cars = G.cars.filter((c) => c.y < G.H + 40);

        uiAcc += dt;
        if (uiAcc > 0.14) {
          uiAcc = 0;
          if (G.endless) {
            setEndlessDistUI(G.distance);
          } else {
            setTimeLeftUI(Math.max(0, BIKE_DURATION_SEC - G.elapsed));
          }
        }

        if (!G.endless && G.elapsed >= BIKE_DURATION_SEC) {
          G.cars = [];
          G.enterT = 0;
          G.phase = "enteringStore";
          setTimeLeftUI(0);
          setPhase("enteringStore");
          playSfx("good");
          triggerHaptic(30);
        }
      } else if (G.phase === "enteringStore") {
        G.enterT += dt;
        if (G.enterT >= 2.2) {
          G.phase = "shopping";
          setPhase("shopping");
        }
      }
    };

    const drawCyclist = (
      cx: number,
      cy: number,
      sprite: HTMLCanvasElement,
      bikeCol: string
    ) => {
      const pedal = Math.floor(G.t * 10) % 2;
      const tilt = clamp(G.velX * 0.0018, -0.22, 0.22);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      ctx.fillStyle = "rgba(15,15,20,0.3)";
      ctx.fillRect(-4, -4, 8, 16);

      // Zadní a přední kolo + rám
      ctx.fillStyle = "#181a20";
      ctx.fillRect(-1, -12, 3, 7);
      ctx.fillRect(-1, 3, 3, 8);
      // Řídítka
      ctx.fillStyle = "#aeb6c2";
      ctx.fillRect(-5, -8, 11, 2);
      // Rám kola
      ctx.fillStyle = bikeCol;
      ctx.fillRect(-1, -6, 3, 10);

      // Postavička na sedle
      ctx.drawImage(sprite, Math.round(-sprite.width / 2), -18 - pedal);
      ctx.restore();
    };

    const drawCar = (c: Car) => {
      const x = Math.round(c.x - c.w / 2);
      const y = Math.round(c.y - c.h / 2);
      ctx.fillStyle = "rgba(12,12,18,0.32)";
      ctx.fillRect(x + 2, y + 2, c.w, c.h);
      // Kola
      ctx.fillStyle = "#14151a";
      ctx.fillRect(x - 1, y + 3, 2, 5);
      ctx.fillRect(x + c.w - 1, y + 3, 2, 5);
      ctx.fillRect(x - 1, y + c.h - 8, 2, 5);
      ctx.fillRect(x + c.w - 1, y + c.h - 8, 2, 5);
      // Karoserie
      ctx.fillStyle = "#1a1b22";
      ctx.fillRect(x, y, c.w, c.h);
      ctx.fillStyle = c.color;
      ctx.fillRect(x + 1, y + 1, c.w - 2, c.h - 2);
      // Čelní a zadní sklo + světla podle směru jízdy pruhu!
      ctx.fillStyle = "#8ec5e8";
      if (c.oncoming) {
        // Levé 2 pruhy: auto jede PROTI nám (čelní sklo a bílá světla dole)
        ctx.fillRect(x + 2, y + 14, c.w - 4, 5);
        ctx.fillRect(x + 2, y + 4, c.w - 4, 4);
        ctx.fillStyle = "#fff3a1";
        ctx.fillRect(x + 2, y + c.h - 2, 3, 2);
        ctx.fillRect(x + c.w - 5, y + c.h - 2, 3, 2);
      } else {
        // Pravé 2 pruhy: auto jede STEJNÝM směrem jako my (červená zadní světla dole, přední nahoře)
        ctx.fillRect(x + 2, y + 5, c.w - 4, 5);
        ctx.fillRect(x + 2, y + 15, c.w - 4, 4);
        ctx.fillStyle = "#fff3a1";
        ctx.fillRect(x + 2, y, 3, 1);
        ctx.fillRect(x + c.w - 5, y, 3, 1);
        ctx.fillStyle = "#ff4747";
        ctx.fillRect(x + 2, y + c.h - 2, 3, 2);
        ctx.fillRect(x + c.w - 5, y + c.h - 2, 3, 2);
      }
    };

    const drawBikeRoad = () => {
      const H = G.H;
      // Letní zelená tráva kolem silnice
      ctx.fillStyle = "#569448";
      ctx.fillRect(0, 0, W, H);

      const off = Math.floor(G.scroll % 48);
      for (let y = off - 48; y < H + 48; y += 48) {
        ctx.fillStyle = "#3d7332";
        ctx.fillRect(3, y + 6, 9, 10);
        ctx.fillRect(W - 12, y + 26, 9, 10);
        ctx.fillStyle = "#f5f5f5";
        ctx.fillRect(ROAD_L - 3, y + 16, 2, 5);
        ctx.fillRect(ROAD_R + 1, y + 16, 2, 5);
      }

      // 4pruhová asfaltová silnice
      ctx.fillStyle = "#454854";
      ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);
      // Bílé krajnice
      ctx.fillStyle = "#e8ecf2";
      ctx.fillRect(ROAD_L + 1, 0, 2, H);
      ctx.fillRect(ROAD_R - 3, 0, 2, H);

      // Plná středová čára oddělující 2 levé pruhy (protisměr) a 2 pravé pruhy (náš směr)
      ctx.fillStyle = "#f2c94c";
      ctx.fillRect(W / 2 - 1, 0, 2, H);

      // Přerušované čáry mezi pruhy 0|1 (x=48) a pruhy 2|3 (x=112)
      const dashOff = Math.floor(G.scroll % 24);
      ctx.fillStyle = "#cfd5e0";
      for (let y = dashOff - 24; y < H; y += 24) {
        ctx.fillRect(48, y, 1, 11);
        ctx.fillRect(112, y, 1, 11);
      }

      for (const c of G.cars) drawCar(c);

      // Já na kole přímo před tebou + ty v jedné přímce za mnou!
      drawCyclist(G.currentX, Math.round(H * 0.64), boyBack, "#3b82c4");
      drawCyclist(G.currentX, Math.round(H * 0.8), girlBack, "#e05c7c");
    };

    /* ----- PŘECHODOVÁ ANIMACE: PŘÍJEZD A ZOOM DO DVEŘÍ VEČERKY ----- */
    const drawEnteringStore = () => {
      const H = G.H;
      const p = clamp01(G.enterT / 2.1);
      const zoom = 1 + Math.pow(p, 2.2) * 2.8;

      ctx.save();
      ctx.translate(W / 2, H * 0.45);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H * 0.45);

      ctx.fillStyle = "#7ec4eb";
      ctx.fillRect(0, 0, W, Math.round(H * 0.48));
      ctx.fillStyle = "#737785";
      ctx.fillRect(0, Math.round(H * 0.48), W, H);

      const sx = 28;
      const sy = Math.round(H * 0.22);
      const sw = W - 56;
      const sh = Math.round(H * 0.34);

      ctx.fillStyle = "#211109";
      ctx.fillRect(sx - 2, sy - 2, sw + 4, sh + 4);
      ctx.fillStyle = "#f2e6cf";
      ctx.fillRect(sx, sy, sw, sh);

      ctx.fillStyle = "#cf3636";
      ctx.fillRect(sx - 3, sy - 10, sw + 6, 14);
      ctx.fillStyle = "#ffe059";
      ctx.fillRect(sx + 10, sy - 7, sw - 20, 8);
      ctx.fillStyle = "#cf3636";
      for (let lx = sx + 14; lx < sx + sw - 16; lx += 8) {
        ctx.fillRect(lx, sy - 6, 5, 6);
      }

      const doorX = Math.round(W / 2 - 12);
      const doorY = sy + 18;
      const slide = Math.round(clamp01(p * 1.4) * 9);
      ctx.fillStyle = "#241b16";
      ctx.fillRect(doorX, doorY, 24, sh - 18);
      ctx.fillStyle = "#ffe7a3";
      ctx.fillRect(doorX + 2, doorY + 2, 20, sh - 20);
      ctx.fillStyle = "#8bc5e3";
      ctx.fillRect(doorX, doorY, Math.max(2, 12 - slide), sh - 18);
      ctx.fillRect(
        doorX + 12 + slide,
        doorY,
        Math.max(2, 12 - slide),
        sh - 18
      );

      [sx + 6, sx + sw - 28].forEach((wx) => {
        ctx.fillStyle = "#486e8a";
        ctx.fillRect(wx, sy + 18, 22, 24);
        ctx.fillStyle = "#f29f38";
        ctx.fillRect(wx + 3, sy + 28, 5, 10);
        ctx.fillStyle = "#4fb865";
        ctx.fillRect(wx + 11, sy + 26, 6, 12);
      });

      ctx.restore();

      if (p > 0.75) {
        const fade = clamp01((p - 0.75) / 0.25);
        ctx.fillStyle = `rgba(43, 27, 18, ${fade.toFixed(2)})`;
        ctx.fillRect(0, 0, W, H);
      }
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      ctx.imageSmoothingEnabled = false;
      if (G.phase === "enteringStore") drawEnteringStore();
      else if (
        G.phase === "intro" ||
        G.phase === "biking" ||
        G.phase === "bikeCrash"
      ) {
        drawBikeRoad();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, [month.slug]);

  // Okamžitý Subway Surfers swipe mezi pruhy (reaguje hned při švihu bez čekání na zvednutí prstu!)
  const handleRoadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const G = gameRef.current;
    if (G.phase !== "biking") return;
    if ((e.target as HTMLElement).closest("a,button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeRef.current = {
      id: e.pointerId,
      anchorX: e.clientX,
      anchorY: e.clientY,
      swiped: false,
    };
  };

  const handleRoadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    const G = gameRef.current;
    if (!s || s.id !== e.pointerId || G.phase !== "biking") return;

    const dx = e.clientX - s.anchorX;
    const SWIPE_STEP_PX = 24;
    if (Math.abs(dx) >= SWIPE_STEP_PX) {
      shiftLane(dx > 0 ? 1 : -1);
      s.anchorX = e.clientX;
      s.anchorY = e.clientY;
      s.swiped = true;
    }
  };

  const handleRoadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    if (!s || s.id !== e.pointerId) return;
    swipeRef.current = null;

    // Pokud jen rychle ťukla na levou nebo pravou půlku obrazovky, taky přepneme pruh!
    if (!s.swiped && gameRef.current.phase === "biking") {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      shiftLane(relX < rect.width / 2 ? -1 : 1);
    }
  };

  const startBikeStage = (endlessMode = false) => {
    const G = gameRef.current;
    G.endless = endlessMode;
    G.distance = 0;
    G.elapsed = 0;
    G.scroll = 0;
    G.laneIndex = 2;
    G.currentX = LANE_CENTERS[2];
    G.velX = 0;
    G.cars = [];
    G.spawnT = 0.85;
    G.phase = "biking";
    setIsEndless(endlessMode);
    setEndlessDistUI(0);
    setBasket([]);
    setTimeLeftUI(BIKE_DURATION_SEC);
    setPhase("biking");
  };

  const restartVečerkaOnly = () => {
    gameRef.current.phase = "shopping";
    setBasket([]);
    setShopFailReason("");
    setShowListModal(false);
    setPhase("shopping");
  };

  const toggleItem = (id: string) => {
    playSfx("tap");
    triggerHaptic(12);
    setBasket((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const totalSpent = useMemo(
    () =>
      basket.reduce((sum, id) => {
        const found = SHOP_ITEMS.find((i) => i.id === id);
        return sum + (found?.price ?? 0);
      }, 0),
    [basket]
  );

  const handleCheckout = () => {
    if (totalSpent > BUDGET_LIMIT) {
      setShopFailReason(
        `Lásko, přetáhla jsi náš rozpočet o ${totalSpent - BUDGET_LIMIT} Kč! Já věděl, že tě ty monstery a dobroty v regálu budou lákat 😄`
      );
      gameRef.current.phase = "shopFail";
      setPhase("shopFail");
      return;
    }

    const missing = REQUIRED_LIST.filter((req) => !basket.includes(req.id));
    if (missing.length > 0) {
      setShopFailReason(
        `Ještě nám v košíku chybí: ${missing
          .map((m) => m.name)
          .join(", ")}! Bez toho tu mňamku v karavanu neuvaříme ♥`
      );
      gameRef.current.phase = "shopFail";
      setPhase("shopFail");
      return;
    }

    gameRef.current.phase = "won";
    setPhase("won");
  };

  const handleDevSkip = () => {
    const G = gameRef.current;
    if (phase === "intro" || phase === "bikeCrash") {
      startBikeStage(false);
      return;
    }
    if (phase === "biking") {
      G.endless = false;
      setIsEndless(false);
      G.cars = [];
      G.elapsed = BIKE_DURATION_SEC;
      G.enterT = 0;
      G.phase = "enteringStore";
      setTimeLeftUI(0);
      setPhase("enteringStore");
      return;
    }
    if (phase === "enteringStore") {
      G.phase = "shopping";
      setPhase("shopping");
      return;
    }
    if (phase === "shopping" || phase === "shopFail") {
      setBasket(REQUIRED_LIST.map((r) => r.id));
      setShopFailReason("");
      G.phase = "won";
      setPhase("won");
    }
  };

  const isShoppingStage =
    phase === "shopping" || phase === "shopFail" || phase === "won";

  return (
    <main className="wood-desk-bg fixed inset-0 flex justify-center overflow-hidden select-none">
      <div
        ref={wrapRef}
        onPointerDown={handleRoadPointerDown}
        onPointerMove={handleRoadPointerMove}
        onPointerUp={handleRoadPointerUp}
        onPointerCancel={handleRoadPointerUp}
        className="relative flex h-full w-full max-w-[480px] flex-col"
        style={{ touchAction: isShoppingStage ? "pan-y" : "none" }}
      >
        {!isShoppingStage && (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full"
            style={{ imageRendering: "pixelated", objectFit: "cover" }}
          />
        )}

        <GameTopBar
          month={month}
          icon={isShoppingStage ? "🛒" : "🚲"}
          stat={
            isShoppingStage
              ? `${totalSpent}/${BUDGET_LIMIT} Kč`
              : isEndless
                ? `${endlessDistUI} m`
                : formatTime(timeLeftUI)
          }
          progress={
            phase === "biking" && !isEndless
              ? 1 - timeLeftUI / BIKE_DURATION_SEC
              : undefined
          }
          progressColor="#e0a92b"
        />

        <DevSkipButton onSkip={handleDevSkip} hidden={phase === "won"} />

        {/* FÁZE 2: NÁKUP VE VEČERCE S ROZPOČTEM A SEZNAMEM */}
        {isShoppingStage && (
          <div className="mt-14 flex min-h-0 flex-1 flex-col px-3 pt-[env(safe-area-inset-top)] pb-[max(0.9rem,env(safe-area-inset-bottom))]">
            <div className="pixel-paper mb-2.5 shrink-0 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-pixel-title text-[10px] font-bold uppercase tracking-wider text-[#8e3333]">
                    Jsme ve večerce 🏪
                  </p>
                  <p className="text-xs font-bold text-[#2b190e]">
                    Náš rozpočet:{" "}
                    <span
                      className={
                        totalSpent > BUDGET_LIMIT
                          ? "text-[#c93434]"
                          : "text-[#2d7a3a]"
                      }
                    >
                      {totalSpent} / {BUDGET_LIMIT} Kč
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setShowListModal((v) => !v);
                  }}
                  className="pixel-btn-paper font-pixel-title px-2.5 py-1.5 text-[10px] font-bold uppercase"
                >
                  📋 Náš seznam ({REQUIRED_LIST.filter((r) => basket.includes(r.id)).length}/
                  {REQUIRED_LIST.length})
                </button>
              </div>

              {showListModal ? (
                <div className="mt-2 border-t-2 border-dashed border-[#cbb48c] pt-2">
                  <p className="font-pixel-title mb-1 text-[9px] uppercase tracking-wider text-[#6e5036]">
                    Co spolu bereme do karavanu:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {REQUIRED_LIST.map((req) => {
                      const inCart = basket.includes(req.id);
                      return (
                        <span
                          key={req.id}
                          className={`border px-1.5 py-0.5 text-[11px] font-semibold ${
                            inCart
                              ? "border-[#2d7a3a] bg-[#d8f2dc] text-[#1c5426] line-through"
                              : "border-[#a88f6a] bg-[#fffaf0] text-[#2b190e]"
                          }`}
                        >
                          {inCart ? "✓ " : ""}
                          {req.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[#5c3e28]">
                  Ťukni na <b>📋 Náš seznam</b>, ať na nic nezapomeneme – a
                  odolej monsterům a makeupu! 😄
                </p>
              )}
            </div>

            <div
              style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}
              className="pixel-wood min-h-0 flex-1 overflow-y-auto p-2.5"
            >
              <div className="grid grid-cols-3 gap-2">
                {SHOP_ITEMS.map((item) => {
                  const selected = basket.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className={`touch-manipulation relative flex flex-col items-center justify-between border-2 p-2 text-center transition active:translate-x-[1px] active:translate-y-[1px] ${
                        selected
                          ? "border-[#1c4d24] bg-[#dff5e3] text-[#173d1d] shadow-[2px_2px_0_#120904]"
                          : "border-[#24130b] bg-[#fbf2df] text-[#2b190e] shadow-[2px_2px_0_#120904]"
                      }`}
                    >
                      {selected && (
                        <span className="font-pixel-title absolute top-0.5 right-1 text-[10px] font-bold text-[#257a33]">
                          ✓
                        </span>
                      )}
                      <span className="text-2xl leading-none">{item.emoji}</span>
                      <span className="mt-1.5 line-clamp-2 text-[11px] leading-tight font-bold">
                        {item.name}
                      </span>
                      <span className="font-pixel-title mt-1 border border-[#24130b] bg-[#efe0c0] px-1.5 py-0.5 text-[10px] font-bold text-[#5e3b24]">
                        {item.price} Kč
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="pixel-btn-play font-pixel-title touch-manipulation mt-2.5 flex min-h-[48px] w-full shrink-0 items-center justify-center text-xs font-bold uppercase tracking-widest"
            >
              💳 Jít k pokladně ({basket.length} ks • {totalSpent} Kč)
            </button>
          </div>
        )}

        {phase === "intro" && (
          <GameIntroCard
            month={month}
            title="Na kole do večerky 🚲🛒"
            bullets={[
              "🚲 Jedu na kole kousek před tebou – ovládáš nás naváděním prstem doleva a doprava",
              "🏪 Až po 2 minutách dorazíme k večerce, cestu už máme uloženou!",
              "🧋 Ve večerce pak musíš nakoupit všech 8 věcí na vaření do 370 Kč.",
            ]}
            startLabel="Šlápneme do toho!"
            onStart={() => startBikeStage(false)}
            showEndless={canPlayEndless}
            onStartEndless={() => startBikeStage(true)}
            endlessBestText={`Rekord: ${endlessBestUI} m`}
          />
        )}

        {phase === "bikeCrash" && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText={
              isEndless
                ? `Skóre: ${endlessDistUI} m • Rekord: ${endlessBestUI} m`
                : `Do večerky zbývalo: ${formatTime(timeLeftUI)}`
            }
            title="Pozor, auto, lásko! 🚗"
            onRetry={() => startBikeStage(isEndless)}
          />
        )}

        {phase === "shopFail" && (
          <GameEndOverlay
            month={month}
            variant="lose"
            badgeText="U pokladny ve večerce 🧾"
            title="S tímhle moc neuvaříme, bébí 😅"
            subtitle={shopFailReason}
            retryLabel="Přeskládat košík"
            onRetry={restartVečerkaOnly}
          />
        )}

        {phase === "won" && (
          <GameEndOverlay
            month={month}
            variant="win"
            badgeText={`Nákup za ${totalSpent} Kč máme v tašce! 🍛🧋`}
            title="Jedem si udělat mňamku do karavanu!"
            subtitle="Všechno máme a vešla ses do rozpočtu (opravdu obdivuhodné 😂)"
            retryLabel="Jedeme znovu"
            onRetry={() => startBikeStage(false)}
          />
        )}
      </div>
    </main>
  );
}
