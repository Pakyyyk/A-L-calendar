import { useSyncExternalStore } from "react";
import { months } from "@/data/months";

/* =====================================================================
   ACHIEVEMENTY – Odemknou se po vyhrání minihry daného měsíce.
   Každý z 12 měsíců má vlastní 16×16 pixel-art odznak a český název.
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
  hint: string;
  icon: AchievementIconDef;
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

const MARCH_ICON: AchievementIconDef = {
  rows: [
    "...........ss...",
    "..........s..s..",
    "...........ss...",
    ".........kk.....",
    "........krrk....",
    ".......kwwwwk...",
    "......kwwwwwwk..",
    ".....kwwwwwwwk..",
    "....kwwwwwwwk...",
    "...kwwwwwwwk....",
    "..kwwwwwwwk.....",
    "..kggggggk......",
    ".kttttttk.......",
    ".ktttttk........",
    "..kkkkk.........",
    "................",
  ],
  palette: {
    k: "#1b100a",
    w: "#fbf4e4",
    t: "#cfa86e",
    g: "#5f9e52",
    r: "#e85d3f",
    s: "#bfb8ad",
  },
};

const APRIL_ICON: AchievementIconDef = {
  rows: [
    "..kkkkkkkkkkkk..",
    ".kwwwwwwwwwwwwk.",
    ".kwbbbbbbbbbbwk.",
    ".kwbbyybbbbbbwk.",
    ".kwbbyybbbbbbwk.",
    ".kwbbbbRRbRRbwk.",
    ".kwbbbRRRRRRRwk.",
    ".kwbbbRRRRRRRwk.",
    ".kwbbbbRRRRRbwk.",
    ".kwbbbbbRRRbbwk.",
    ".kwggggggRgggwk.",
    ".kwwwwwwwwwwwwk.",
    ".kwwwwkkkkwwwwk.",
    ".kwwwwwwwwwwwwk.",
    "..kkkkkkkkkkkk..",
    "................",
  ],
  palette: {
    k: "#1b100a",
    w: "#fffaf0",
    b: "#9dd0f0",
    y: "#ffd859",
    R: "#d9485b",
    g: "#5ea365",
  },
};

const MAY_ICON: AchievementIconDef = {
  rows: [
    "................",
    "...kkkkkkkkkk...",
    "..kTTTTTTTTTTk..",
    ".kTtttttttttTTk.",
    "..kkkkkkkkkkkk..",
    "..kYYYYYYYYYYk..",
    ".kkMMMMMMMMMMkk.",
    ".kMMMMMMMMMMMMk.",
    "..kYYYYYYYYYYk..",
    "..kkkkkkkkkkkk..",
    "..kTTTTTTTTTTk..",
    "..kTttttttttTk..",
    "...kkkkkkkkkk...",
    "................",
    "................",
    "................",
  ],
  palette: {
    k: "#1b100a",
    T: "#d69a4e",
    t: "#efc07b",
    Y: "#ffd23f",
    M: "#7a3520",
  },
};

const JUNE_ICON: AchievementIconDef = {
  rows: [
    "............kkk.",
    "............kGk.",
    ".........kkkkGk.",
    ".........kGGkGk.",
    "......kkkkGGkGk.",
    "......kGGkGGkGk.",
    "...kkkkGGkGGkGk.",
    "...kYYkGGkGGkGk.",
    "...kYYkGGkGGkGk.",
    "kkkkYYkGGkGGkGk.",
    "kRRkYYkGGkGGkGk.",
    "kRRkYYkGGkGGkGk.",
    "kkkkkkkkkkkkkkk.",
    "....RR...RR.....",
    "...RRRRRRRRR....",
    "....RRRRRRR.....",
  ],
  palette: {
    k: "#1b100a",
    G: "#58b865",
    Y: "#f2c144",
    R: "#e05353",
  },
};

const JULY_ICON: AchievementIconDef = {
  rows: [
    ".........kk.....",
    "........krrk....",
    "........krrk....",
    "....kkkkkkkkkk..",
    "...kwwwwwwwwwwk.",
    "....kcccccccck..",
    "....kcccccccck..",
    "....kCCCCCCCCk..",
    "....kCCCCCCCCk..",
    "....kmmmmmmmmk..",
    "....kmmmmmmmmk..",
    "....kMMMMMMMMk..",
    "....kwMMMMMMwk..",
    "....kwwwwwwwwk..",
    ".....kkkkkkkk...",
    "................",
  ],
  palette: {
    k: "#1b100a",
    r: "#d94e4e",
    w: "#fffaf0",
    c: "#f7efe1",
    C: "#d8b48a",
    m: "#8f5630",
    M: "#4f2a14",
  },
};

const AUGUST_ICON: AchievementIconDef = {
  rows: [
    ".......kk.......",
    "......kGGk......",
    ".....kGGGGk.....",
    "....kGGGGGGk....",
    "...kGGGGGGGGk...",
    "...kGGGkkGGGk...",
    "..kGGGkddkGGGk..",
    "..kGGGkddkGGGk..",
    ".kGGGGkddkGGGGk.",
    ".kGGGgkddkgGGGk.",
    "kGGGGgkddkgGGGGk",
    "kkkkkkkkkkkkkkkk",
    ".bbbbbbbbbbbbbb.",
    "..wwwwbbbbwwww..",
    "....bbbbbbbb....",
    "................",
  ],
  palette: {
    k: "#1b100a",
    G: "#4ea854",
    g: "#357a3b",
    d: "#241710",
    b: "#4aa3d8",
    w: "#bce5fa",
  },
};

const SEPTEMBER_ICON: AchievementIconDef = {
  rows: [
    "................",
    ".....kkkkkk.....",
    "...kkGGGGGGkk...",
    "..kGGggggggGGk..",
    "..kGggYYYYggGk..",
    ".kGGgYYYYYYgGGk.",
    ".kGGgYYooYYgGGk.",
    ".kGGgYYYYYYgGGk.",
    "..kGggYYYYggGk..",
    "..kGGggggggGGk..",
    "...kkGGGGGGkkkk.",
    ".....kkkkkkkbbbk",
    "............kbbk",
    ".............kkk",
    "................",
    "................",
  ],
  palette: {
    k: "#1b100a",
    G: "#383c47",
    g: "#555b6b",
    Y: "#e89c31",
    o: "#ffc857",
    b: "#7c4b2b",
  },
};

const OCTOBER_ICON: AchievementIconDef = {
  rows: [
    "....kkkkkkk.....",
    "...kDDDDDDDk....",
    "..kDDdddddDDkk..",
    "..kkkkkkkddDDDk.",
    "........kkbDDddk",
    ".......kbbbkddDk",
    "......kbbBk.kDDk",
    ".....kbbBk..kDDk",
    "....kbbBk...kDDk",
    "...kbbBk....kDDk",
    "..kbbBk.....kDk.",
    ".kbbBk.......kk.",
    "kbbBk...........",
    "kBbk............",
    ".kk.............",
    "................",
  ],
  palette: {
    k: "#1b100a",
    D: "#2bc7b7",
    d: "#7ef7eb",
    b: "#8c5830",
    B: "#5e391c",
  },
};

const NOVEMBER_ICON: AchievementIconDef = {
  rows: [
    ".kkkkkkkkkkkkkk.",
    ".kCCCCCCCCCCCCk.",
    ".kCcCcCcCcCcCCk.",
    ".kCcCcCcCcCcCCk.",
    ".kkkkkkkkkkkkkk.",
    ".kWWWWkWWWWkWWk.",
    ".kkkkkkkkkkkkkk.",
    ".kGGGGGGGGGGGGk.",
    ".kGggggggggggGk.",
    ".kGggggggggggGk.",
    ".kkkkkkkkkkkkkk.",
    ".kCcCcCcCcCcCCk.",
    ".kkkkkkkkkkkkkk.",
    "..kk........kk..",
    "..kk........kk..",
    "................",
  ],
  palette: {
    k: "#1b100a",
    C: "#eadbc2",
    c: "#cbb696",
    W: "#ffffff",
    G: "#8b929e",
    g: "#6d7380",
  },
};

const DECEMBER_ICON: AchievementIconDef = {
  rows: [
    "......kkkk......",
    "....kkYYYYkk....",
    "...kYYyyyyYYk...",
    "...kYykYYkyYk...",
    "..kkYYYYYYYYkk..",
    ".kYYkYYYYYYkYYk.",
    ".kYYkYYYYYYkYYk.",
    "..kkYYYYYYYYkk..",
    "....kkYYYYkk....",
    "......kYYk......",
    ".....kYYYYk.....",
    "....kkkkkkkk....",
    "...kbbbbbbbbk...",
    "...kbRRRRRRbk...",
    "...kkkkkkkkkk...",
    "................",
  ],
  palette: {
    k: "#1b100a",
    Y: "#f5c23b",
    y: "#fff099",
    b: "#6e4226",
    R: "#cf4444",
  },
};

const GAME_ACHIEVEMENTS: Record<
  string,
  { title: string; hint: string; icon: AchievementIconDef }
> = {
  leden: {
    title: "Lednové bruslení",
    hint: "Nasbíráme spolu na bruslích všech 31 srdíček ♥",
    icon: SKATE_ICON,
  },
  unor: {
    title: "Vodka & plátno",
    hint: "Namícháš si drink a otiskneš svoji ruku přesně na moji.",
    icon: VODKA_BOTTLE_ICON,
  },
  brezen: {
    title: "Pohodovej večer",
    hint: "Zabalíš nám brko na náš pohodovej večer na louce.",
    icon: MARCH_ICON,
  },
  duben: {
    title: "Dubnová paměť",
    hint: "Schválně, jestli poznáš, které naše fotky jsou z dubna!",
    icon: APRIL_ICON,
  },
  kveten: {
    title: "Kuchařka",
    hint: "Uvaříš nám naši hostinu se steakem, hranolkama a vínkem.",
    icon: MAY_ICON,
  },
  cerven: {
    title: "Udržela jsi spojení",
    hint: "Zkusíš si, jak jsem kvůli tobě v Německu lovil signál na náš hovor.",
    icon: JUNE_ICON,
  },
  cervenec: {
    title: "Mňamka v karavanu",
    hint: "Dojedeme na kole do večerky a nakoupíš nám na mňamku do karavanu.",
    icon: JULY_ICON,
  },
  srpen: {
    title: "Temu stan u řeky",
    hint: "Posbíráme na vodě všech 50 dílů na náš zelený stan z Temu.",
    icon: AUGUST_ICON,
  },
  zari: {
    title: "Mistr stripsů",
    hint: "Usmažíš nám horu zlatavých stripsů, než si pustíme Outer Banks.",
    icon: SEPTEMBER_ICON,
  },
  rijen: {
    title: "Narozeninový svět",
    hint: "Čeká na tebe tvoje říjnové překvapení s dárečkama pod zemí.",
    icon: OCTOBER_ICON,
  },
  listopad: {
    title: "Naše nová postel",
    hint: "Smontujeme spolu v podkroví naši novou postel a povlečeme ji.",
    icon: NOVEMBER_ICON,
  },
  prosinec: {
    title: "Hvězdy věnečku",
    hint: "Protančíme spolu polku na věnečku až na stupně vítězů.",
    icon: DECEMBER_ICON,
  },
};

export const ACHIEVEMENTS: AchievementDef[] = months.map((m) => {
  const def = GAME_ACHIEVEMENTS[m.slug];
  return {
    monthSlug: m.slug,
    monthNumber: m.number,
    monthName: m.name,
    title: def?.title ?? m.name,
    hint: def?.hint ?? "Odemkne se po dohrání hry v tomto měsíci.",
    icon: def?.icon ?? SKATE_ICON,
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
