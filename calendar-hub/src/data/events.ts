import { useSyncExternalStore } from "react";

export interface CalendarEvent {
  day: number;
  monthIndex: number; // 0 = Leden, 11 = Prosinec
  title: string;
  emoji: string;
  notificationBody?: string;
  id?: string;
  isCustom?: boolean;
}

export interface CustomCalendarEvent extends CalendarEvent {
  id: string;
  isCustom: true;
}

export const events: CalendarEvent[] = [
  {
    day: 19,
    monthIndex: 0,
    title: "První snap",
    emoji: "👻",
    notificationBody:
      "Přesně před rokem jsem ti poslal první snap, pamatuješ? 🥹",
  },
  {
    day: 22,
    monthIndex: 0,
    title: "Luky narozeniny",
    emoji: "🎂",
    notificationBody: "Luky má narozeniny! 🥳",
  },
  {
    day: 25,
    monthIndex: 0,
    title: "První „rande“",
    emoji: "🌹",
    notificationBody: "Přesně před rokem proběhlo naše první „rande“! 🌹",
  },
  {
    day: 31,
    monthIndex: 0,
    title: "Výročí",
    emoji: "❤️",
    notificationBody:
      "Přesně před rokem jsme se dali dohromady – krásné výročí, lásko! ❤️",
  },
  {
    day: 14,
    monthIndex: 1,
    title: "naše první společná fotka",
    emoji: "📸",
    notificationBody: "Přesně před rokem vznikla naše první společná fotka ❤️",
  },
  {
    day: 5,
    monthIndex: 2,
    title: "První zhulička spolu",
    emoji: "🌿",
    notificationBody:
      "Přesně před rokem byla naše první zhulička spolu! 🌿",
  },
  {
    day: 2,
    monthIndex: 4,
    title: '"ale ještě neni večer - ještě nejdem spát"',
    emoji: "🌙",
    notificationBody:
      "Přesně před rokem: „ale ještě neni večer – ještě nejdem spát“ 😄",
  },
  {
    day: 3,
    monthIndex: 6,
    title: "Tvoje narozeniny",
    emoji: "🎂",
    notificationBody: "Máš narozeniny lásko! 🎂❤️",
  },
  {
    day: 12,
    monthIndex: 6,
    title: "mácháč",
    emoji: "🏖️",
    notificationBody: "Přesně před rokem jsme byli na Mácháči! ☀️",
  },
  {
    day: 6,
    monthIndex: 7,
    title: "voda",
    emoji: "🛶",
    notificationBody: "Přesně před rokem jsme jeli na vodu! 🛶",
  },
  {
    day: 17,
    monthIndex: 8,
    title: "První taneční",
    emoji: "💃",
    notificationBody:
      "Přesně před rokem jsme šli na naše první taneční! 💃",
  },
  {
    day: 4,
    monthIndex: 11,
    title: "konec tanečních",
    emoji: "💃",
    notificationBody:
      "Přesně před rokem jsme měli konec tanečních! 💃🕺",
  },
];

export const CURATED_EVENT_EMOJIS: string[] = [
  "❤️",
  "🥰",
  "💋",
  "🌹",
  "🎂",
  "🥂",
  "☕",
  "🧋",
  "🍕",
  "🍔",
  "🍦",
  "🍷",
  "🎬",
  "💃",
  "🏖️",
  "⛺",
  "🚲",
  "🛶",
  "✈️",
  "🎁",
  "📸",
  "🌿",
  "✨",
  "🌙",
];

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/* =====================================================================
   VLASTNÍ UDÁLOSTI ULOŽENÉ V LOCALSTORAGE
   ===================================================================== */

const CUSTOM_EVENTS_KEY = "calendar-custom-events-v1";
const CUSTOM_EVENTS_CHANGE = "calendar-custom-events-change";

let cachedRaw: string | null = null;
let cachedList: CustomCalendarEvent[] = [];
const EMPTY_CUSTOM_EVENTS: CustomCalendarEvent[] = [];

export function getCustomEvents(): CustomCalendarEvent[] {
  if (typeof window === "undefined") return EMPTY_CUSTOM_EVENTS;
  try {
    const raw = window.localStorage.getItem(CUSTOM_EVENTS_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_CUSTOM_EVENTS;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedList = EMPTY_CUSTOM_EVENTS;
      return cachedList;
    }
    cachedList = parsed
      .filter(
        (item): item is CustomCalendarEvent =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.day === "number" &&
          typeof item.monthIndex === "number" &&
          typeof item.title === "string" &&
          typeof item.emoji === "string"
      )
      .map((item) => ({
        id: item.id,
        day: item.day,
        monthIndex: item.monthIndex,
        title: item.title,
        emoji: item.emoji,
        isCustom: true as const,
      }));
    return cachedList;
  } catch {
    return EMPTY_CUSTOM_EVENTS;
  }
}

export function addCustomEvent(input: {
  day: number;
  monthIndex: number;
  title: string;
  emoji: string;
}): CustomCalendarEvent | null {
  if (typeof window === "undefined") return null;
  const cleanTitle = input.title.trim();
  const cleanEmoji = input.emoji.trim();
  if (!cleanTitle || !cleanEmoji) return null;

  const maxDay = getDaysInMonth(2027, input.monthIndex);
  const clampedDay = Math.max(1, Math.min(maxDay, Math.round(input.day)));

  const created: CustomCalendarEvent = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    day: clampedDay,
    monthIndex: input.monthIndex,
    title: cleanTitle,
    emoji: cleanEmoji,
    isCustom: true,
  };

  try {
    const current = getCustomEvents();
    const next = [...current, created];
    const raw = JSON.stringify(next);
    window.localStorage.setItem(CUSTOM_EVENTS_KEY, raw);
    cachedRaw = raw;
    cachedList = next;
  } catch {
    return null;
  }
  window.dispatchEvent(new Event(CUSTOM_EVENTS_CHANGE));
  return created;
}

export function deleteCustomEvent(id: string) {
  if (typeof window === "undefined") return;
  try {
    const current = getCustomEvents();
    const next = current.filter((ev) => ev.id !== id);
    const raw = JSON.stringify(next);
    window.localStorage.setItem(CUSTOM_EVENTS_KEY, raw);
    cachedRaw = raw;
    cachedList = next;
  } catch {
    // Ignorovat chybu úložiště
  }
  window.dispatchEvent(new Event(CUSTOM_EVENTS_CHANGE));
}

function subscribeCustomEvents(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CUSTOM_EVENTS_CHANGE, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CUSTOM_EVENTS_CHANGE, callback);
  };
}

export function useCustomEvents(): CustomCalendarEvent[] {
  return useSyncExternalStore(
    subscribeCustomEvents,
    getCustomEvents,
    () => EMPTY_CUSTOM_EVENTS
  );
}
