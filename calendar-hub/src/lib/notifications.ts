import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from "@capacitor/local-notifications";
import { events, getCustomEvents, getDaysInMonth } from "@/data/events";
import { getMonthBySlug, months } from "@/data/months";

const CALENDAR_YEAR = 2027;
export const NOTIFICATION_CHANNEL_ID = "kalendar-pripominky";
const PERM_PROMPTED_STORAGE_KEY = "calendar-notif-perm-prompted-v1";

// Deterministické číselné rozsahy ID pro správu připomínek bez duplicit
const MONTH_UNLOCK_BASE_ID = 1001; // 1001–1012
const MEMORY_EVENT_BASE_ID = 2000; // 2001+
const CUSTOM_EVENT_BASE_ID = 3000; // 3001+
const MANAGED_MIN_ID = 1000;
const MANAGED_MAX_ID = 999999;

let channelInitialized = false;
let activeSyncPromise: Promise<void> | null = null;
let rerunSyncAfterCurrent = false;

async function ensureNotificationChannel(): Promise<void> {
  if (channelInitialized || Capacitor.getPlatform() !== "android") return;
  await LocalNotifications.createChannel({
    id: NOTIFICATION_CHANNEL_ID,
    name: "Připomínky kalendáře",
    description: "Připomínky odemčených her, výročí a událostí v kalendáři",
    importance: 4,
    visibility: 1,
    vibration: true,
    lights: true,
    lightColor: "#c94444",
  });
  channelInitialized = true;
}

async function ensureNotificationPermission(): Promise<boolean> {
  const status = await LocalNotifications.checkPermissions();
  if (status.display === "granted") return true;

  let alreadyPrompted = false;
  try {
    alreadyPrompted =
      typeof window !== "undefined" &&
      window.localStorage.getItem(PERM_PROMPTED_STORAGE_KEY) === "1";
  } catch {
    // Ignorovat chybu localStorage
  }

  if (
    status.display === "prompt" ||
    (status.display === "prompt-with-rationale" && !alreadyPrompted)
  ) {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(PERM_PROMPTED_STORAGE_KEY, "1");
      }
    } catch {
      // Ignorovat chybu localStorage
    }
    const requested = await LocalNotifications.requestPermissions();
    return requested.display === "granted";
  }

  return false;
}

function buildScheduledNotifications(nowMs: number): LocalNotificationSchema[] {
  const list: LocalNotificationSchema[] = [];

  // 1) 1. den každého měsíce 2027 v 09:00 – Odemkla se nová hra (ID 1001–1012)
  for (const month of months) {
    const fireDate = new Date(
      CALENDAR_YEAR,
      month.monthIndex,
      1,
      9,
      0,
      0,
      0
    );
    if (fireDate.getTime() <= nowMs) continue;

    const body = "Odemkla se ti nová hra v kalendáři! Pojď si ji zahrát.";
    list.push({
      id: MONTH_UNLOCK_BASE_ID + month.monthIndex,
      title: `📅❤️ ${month.name} je tady!`,
      body,
      largeBody: body,
      channelId: NOTIFICATION_CHANNEL_ID,
      smallIcon: "ic_stat_calendar",
      iconColor: "#c94444",
      autoCancel: true,
      isExactNotification: false,
      schedule: {
        at: fireDate,
        allowWhileIdle: true,
      },
      extra: {
        monthSlug: month.slug,
        category: "month-unlock",
      },
    });
  }

  // 2) Vestavěné vzpomínkové události 2027 v 09:30 – „Přesně před rokem...“ (ID 2001+)
  events.forEach((ev, index) => {
    const maxDay = getDaysInMonth(CALENDAR_YEAR, ev.monthIndex);
    const validDay = Math.max(1, Math.min(maxDay, ev.day));
    const fireDate = new Date(
      CALENDAR_YEAR,
      ev.monthIndex,
      validDay,
      9,
      30,
      0,
      0
    );
    if (fireDate.getTime() <= nowMs) return;

    const monthSlug = months[ev.monthIndex]?.slug ?? "";
    const title = ev.emoji
      ? `✨ Vzpomínka z loňska ${ev.emoji}`
      : "✨ Vzpomínka z loňska";
    const body = ev.notificationBody ?? `Přesně před rokem: ${ev.title}`;

    list.push({
      id: MEMORY_EVENT_BASE_ID + index + 1,
      title,
      body,
      largeBody: body,
      channelId: NOTIFICATION_CHANNEL_ID,
      smallIcon: "ic_stat_calendar",
      iconColor: "#c94444",
      autoCancel: true,
      isExactNotification: false,
      schedule: {
        at: fireDate,
        allowWhileIdle: true,
      },
      extra: {
        monthSlug,
        category: "memory-event",
      },
    });
  });

  // 3) Vlastní přidané události z localStorage v 09:00 (ID 3001+)
  const customEvents = [...getCustomEvents()].sort(
    (a, b) =>
      a.monthIndex - b.monthIndex ||
      a.day - b.day ||
      a.id.localeCompare(b.id)
  );

  customEvents.forEach((ev, index) => {
    if (ev.monthIndex < 0 || ev.monthIndex > 11) return;
    const maxDay = getDaysInMonth(CALENDAR_YEAR, ev.monthIndex);
    const validDay = Math.max(1, Math.min(maxDay, ev.day));
    const fireDate = new Date(
      CALENDAR_YEAR,
      ev.monthIndex,
      validDay,
      9,
      0,
      0,
      0
    );
    if (fireDate.getTime() <= nowMs) return;

    const id = CUSTOM_EVENT_BASE_ID + index + 1;
    if (id > MANAGED_MAX_ID) return;

    const monthSlug = months[ev.monthIndex]?.slug ?? "";
    const title = `${ev.emoji || "📌"} Dnešní událost v kalendáři`;
    const body = ev.title;

    list.push({
      id,
      title,
      body,
      largeBody: body,
      channelId: NOTIFICATION_CHANNEL_ID,
      smallIcon: "ic_stat_calendar",
      iconColor: "#c94444",
      autoCancel: true,
      isExactNotification: false,
      schedule: {
        at: fireDate,
        allowWhileIdle: true,
      },
      extra: {
        monthSlug,
        category: "custom-event",
      },
    });
  });

  return list;
}

async function performNotificationSync(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await ensureNotificationChannel();
    const hasPermission = await ensureNotificationPermission();
    if (!hasPermission) return;

    // Zrušit všechny dosud čekající spravované připomínky, aby nikdy nevznikly duplicity
    const pending = await LocalNotifications.getPending();
    const managedPending = pending.notifications
      .filter((n) => n.id >= MANAGED_MIN_ID && n.id <= MANAGED_MAX_ID)
      .map((n) => ({ id: n.id }));

    if (managedPending.length > 0) {
      await LocalNotifications.cancel({ notifications: managedPending });
    }

    const toSchedule = buildScheduledNotifications(Date.now());
    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // Tiché selhání: offline připomínky nesmí nikdy shodit aplikaci ani obtěžovat chybou
  }
}

/**
 * Kompletně přeplánuje všechny budoucí offline připomínky pro rok 2027.
 * Bezpečné pro opakované volání (serializované, bez duplicit, v prohlížeči no-op).
 */
export async function syncAllNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  if (activeSyncPromise) {
    rerunSyncAfterCurrent = true;
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      do {
        rerunSyncAfterCurrent = false;
        await performNotificationSync();
      } while (rerunSyncAfterCurrent);
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

/**
 * Zaregistruje listener pro klepnutí na notifikaci a otevře příslušný měsíc.
 */
export function registerNotificationTapListener(
  onNavigate: (path: string) => void
): Promise<PluginListenerHandle> | null {
  if (!Capacitor.isNativePlatform()) return null;

  return LocalNotifications.addListener(
    "localNotificationActionPerformed",
    (event) => {
      try {
        const slug = event.notification?.extra?.monthSlug;
        if (typeof slug === "string" && getMonthBySlug(slug)) {
          onNavigate(`/${slug}/`);
        }
      } catch {
        // Ignorovat neplatná extra data
      }
    }
  );
}
