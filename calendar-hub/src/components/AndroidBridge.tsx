"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { getMonthBySlug } from "@/data/months";
import {
  registerNotificationTapListener,
  syncAllNotifications,
} from "@/lib/notifications";
import { initOtaUpdater } from "@/lib/otaUpdater";

const FOREGROUND_SYNC_THROTTLE_MS = 60_000;
let initialLaunchHandled = false;
let lastNotificationSyncAt = 0;

export default function AndroidBridge() {
  const router = useRouter();

  useEffect(() => {
    // Registrace offline Service Workeru pro PWA režim v prohlížeči
    if (
      !Capacitor.isNativePlatform() &&
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    if (!Capacitor.isNativePlatform()) return;

    const handleDeepLink = (rawUrl?: string) => {
      if (!rawUrl) return;
      try {
        const parsed = new URL(rawUrl);
        const host = parsed.hostname.toLowerCase();
        const pathParts = parsed.pathname.split("/").filter(Boolean);

        // Pro "kalendar://open/leden" je slug v pathParts[0],
        // jako záloha funguje i "kalendar://leden"
        const segments =
          host && host !== "open" ? [host, ...pathParts] : pathParts;
        const slug = segments[0]?.toLowerCase();

        if (slug && getMonthBySlug(slug)) {
          const target =
            segments[1]?.toLowerCase() === "hra"
              ? `/${slug}/hra/`
              : `/${slug}/`;
          router.push(target);
        }
      } catch {
        // Ignorovat neplatné URL
      }
    };

    // Hardwarové tlačítko / gesto Zpět na Androidu
    const backPromise = App.addListener("backButton", () => {
      const path = window.location.pathname.replace(/\/+$/, "") || "/";
      const search = window.location.search;
      const parts = path.split("/").filter(Boolean);

      if (parts.length >= 2 && parts[1] === "hra") {
        router.push(`/${parts[0]}/`);
        return;
      }
      if (parts.length === 1 && getMonthBySlug(parts[0])) {
        router.push("/?open=1");
        return;
      }
      if (path === "/" && search.includes("open=1")) {
        router.push("/");
        return;
      }
      App.exitApp();
    });

    // 1) Studený start – potvrzení OTA bundlu, kontrola aktualizací, NFC a připomínky
    if (!initialLaunchHandled) {
      initialLaunchHandled = true;
      void initOtaUpdater();

      App.getLaunchUrl()
        .then((launch) => handleDeepLink(launch?.url))
        .catch(() => {});

      // Úvodní synchronizace offline připomínek při spuštění aplikace
      lastNotificationSyncAt = Date.now();
      void syncAllNotifications();
    }

    // 2) Appka už běžela na pozadí a přiložila se NFC nálepka
    const urlPromise = App.addListener("appUrlOpen", ({ url }) => {
      handleDeepLink(url);
    });

    // 3) Návrat aplikace do popředí – přeplánování připomínek (s throttlingem)
    const statePromise = App.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) return;
      const now = Date.now();
      if (now - lastNotificationSyncAt >= FOREGROUND_SYNC_THROTTLE_MS) {
        lastNotificationSyncAt = now;
        void syncAllNotifications();
      }
    });

    // 4) Klepnutí na notifikaci – otevře příslušný měsíc
    const notifTapPromise = registerNotificationTapListener((targetPath) => {
      router.push(targetPath);
    });

    return () => {
      backPromise.then((h) => h.remove());
      urlPromise.then((h) => h.remove());
      statePromise.then((h) => h.remove());
      notifTapPromise?.then((h) => h.remove());
    };
  }, [router]);

  return null;
}