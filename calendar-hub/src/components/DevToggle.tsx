"use client";

import { setDevUnlocked, useDevUnlocked } from "@/lib/devMode";

// Pixel-art vývojářský přepínač – obejde datum odemčení her
export default function DevToggle({ compact = false }: { compact?: boolean }) {
  const isOn = useDevUnlocked();

  return (
    <button
      type="button"
      onClick={() => setDevUnlocked(!isOn)}
      title="Vývojářský režim – obejít datum odemčení naší hry"
      className={`font-pixel-title flex items-center gap-1.5 border-2 text-[10px] uppercase tracking-wider transition active:translate-x-[1px] active:translate-y-[1px] ${
        compact ? "px-2 py-1" : "mx-auto mt-8 px-3 py-1.5"
      } ${
        isOn
          ? "border-[#1f3d23] bg-[#36683c] text-[#d6f7d9] shadow-[2px_2px_0_#140a05]"
          : "border-[#593c28] bg-[#342015] text-[#9e7c5d] shadow-[2px_2px_0_#140a05] hover:text-[#d9be9f]"
      }`}
    >
      <span>{isOn ? "■" : "□"}</span>
      <span>{compact ? "DEV" : `DEV${isOn ? " • ODEMČENO" : ""}`}</span>
    </button>
  );
}
