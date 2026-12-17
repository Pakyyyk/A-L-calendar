"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { getMonthBySlug } from "@/data/months";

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

    // Otevření konkrétního měsíce přes NFC kartu / odkaz (např. alkalendar://leden)
    const urlPromise = App.addListener("appUrlOpen", ({ url }) => {
      try {
        const parsed = new URL(url);
        const candidate = (parsed.hostname || parsed.pathname)
          .replace(/^\/+|\/+$/g, "")
          .split("/")[0];
        if (candidate && getMonthBySlug(candidate)) {
          router.push(`/${candidate.toLowerCase()}/`);
        }
      } catch {
        // Ignorovat neplatné URL
      }
    });

    return () => {
      backPromise.then((h) => h.remove());
      urlPromise.then((h) => h.remove());
    };
  }, [router]);

  return null;
}
