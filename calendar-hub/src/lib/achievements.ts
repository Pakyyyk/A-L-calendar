import { useSyncExternalStore } from "react";
import { months } from "@/data/months";

/* =====================================================================
   ACHIEVEMENTY – Odemknou se po vyhrání minihry daného měsíce.
   Při tvorbě každé nové měsíční hry sem přidej její 16×16 pixel-art ikonku
   a ve hře při výhře zavolej unlockAchievement(month.slug).
   ===================================================================== */

const STORAGE_KEY = "calendar-achievements-v1";
const CHANGE_EVENT = "calendar-achievements-change";

export interface AchievementIconDef {
  rows: string[]; // 16×16 pixel-art mřížka ("." = průhledné)
  palette: Record<string, string>;
}

export interface AchievementDef {
  monthSlug: string;
  monthNumber: string;
  monthName: string;
  title: string;
  icon?: AchievementIconDef;
}

const SKATE_ICON: AchievementIconDef = {
  rows: [
    "................",
    "......kkkkk.....",
    ".....kWWWWWk....",
    ".....kWsssWk....",
    ".....kWWWWWk....",
    ".....kWsssWk....",
    ".....kWWWWWk....",
    "...kkkWWWWWk....",
    "..kWWWWWWWWk....",
    ".kWWWWWWWWWWk...",
    ".kWWWWWWWWWWk...",
    ".kkkkkkkkkkkk...",
    "...kbbk..kbbk...",
    ".kkllllllllllk..",
    "klllllllllllllk.",
    ".kkkkkkkkkkkkk..",
  ],
  palette: {
    k: "#1b100a",
    W: "#fffaf0",
    s: "#c97a86",
    b: "#6e4427",
    l: "#b9d8eb",
  },
};

const VODKA_BOTTLE_ICON: AchievementIconDef = {
  rows: [
    "......kkkk......",
    "......kssk......",
    "......kbbk......",
    "......kggk......",
    ".....kggggk.....",
    "....kggggggk....",
    "....kwgggggk....",
    "....kNNNNNNk....",
    "....kNwwwwNk....",
    "....kRRRRRRk....",
    "....kNNNNNNk....",
    "....kwgggggk....",
    "....kwgggggk....",
    "....kggggggk....",
    "....kddddddk....",
    ".....kkkkkk.....",
  ],
  palette: {
    k: "#1b100a",
    s: "#dce3ec",
    b: "#1f5fa8",
    g: "#dcf0fa",
    w: "#ffffff",
    N: "#1a2745",
    R: "#cf363c",
    d: "#9ab5c7",
  },
};

const GAME_ACHIEVEMENTS: Record<
  string,
  { title: string; icon: AchievementIconDef }
> = {
  leden: {
    title: "Lednové bruslení",
    icon: SKATE_ICON,
  },
  unor: {
    title: "Vodka & plátno",
    icon: VODKA_BOTTLE_ICON,
  },
};

export const ACHIEVEMENTS: AchievementDef[] = months.map((m) => {
  const def = GAME_ACHIEVEMENTS[m.slug];
  return {
    monthSlug: m.slug,
    monthNumber: m.number,
    monthName: m.name,
    title: def?.title ?? m.name,
    icon: def?.icon,
  };
});

let cachedRaw: string | null = null;
let cachedList: string[] = [];
const EMPTY_LIST: string[] = [];

export function getUnlockedAchievements(): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_LIST;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    cachedList = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : EMPTY_LIST;
    return cachedList;
  } catch {
    return EMPTY_LIST;
  }
}

export function unlockAchievement(monthSlug: string) {
  if (typeof window === "undefined") return;
  try {
    const current = getUnlockedAchievements();
    if (current.includes(monthSlug)) return;
    const next = [...current, monthSlug];
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedList = next;
  } catch {
    // Ignorovat chybu úložiště
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function useUnlockedAchievements(): string[] {
  return useSyncExternalStore(
    subscribe,
    getUnlockedAchievements,
    () => EMPTY_LIST
  );
}
