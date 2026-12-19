"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { App } from "@capacitor/app";

export function DeepLinkHandler() {
  const router = useRouter();

  useEffect(() => {
    const handleUrl = (rawUrl?: string) => {
      if (!rawUrl) return;
      try {
        const parsed = new URL(rawUrl);
        // Pro "kalendar://open/mesic/02" je pathname "/mesic/02"
        const target = `${parsed.pathname}${parsed.search}`;
        if (target && target !== "/") {
          router.push(target);
        }
      } catch {
        // Neplatná URL
      }
    };

    // 1) Appka byla úplně vypnutá a spustilo ji NFC
    App.getLaunchUrl().then((launch) => handleUrl(launch?.url));

    // 2) Appka už běžela na pozadí
    const listenerPromise = App.addListener("appUrlOpen", (event) => {
      handleUrl(event.url);
    });

    return () => {
      listenerPromise.then((listener) => listener.remove());
    };
  }, [router]);

  return null;
}