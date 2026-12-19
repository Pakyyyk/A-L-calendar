"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { getMonthBySlug } from "@/data/months";

let initialLaunchHandled = false;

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

    // 1) Studený start – appka byla úplně zavřená a spustila ji NFC nálepka
    if (!initialLaunchHandled) {
      initialLaunchHandled = true;
      App.getLaunchUrl()
        .then((launch) => handleDeepLink(launch?.url))
        .catch(() => {});
    }

    // 2) Appka už běžela na pozadí a přiložila se NFC nálepka
    const urlPromise = App.addListener("appUrlOpen", ({ url }) => {
      handleDeepLink(url);
    });

    return () => {
      backPromise.then((h) => h.remove());
      urlPromise.then((h) => h.remove());
    };
  }, [router]);

  return null;
}