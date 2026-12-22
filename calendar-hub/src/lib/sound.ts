import { useSyncExternalStore } from "react";

/* =====================================================================
   RETRO PIXEL-ART ZVUKY & VIBRACE (Web Audio API, 100% offline)
   Jemné 8-bitové zvuky s možností vypnutí v horní liště menu.
   ===================================================================== */

const SOUND_KEY = "calendar-sfx-muted-v1";
const SOUND_EVENT = "calendar-sfx-change";

let audioCtx: AudioContext | null = null;

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (muted) window.localStorage.setItem(SOUND_KEY, "1");
    else window.localStorage.removeItem(SOUND_KEY);
  } catch {
    // Ignorovat chybu úložiště
  }
  window.dispatchEvent(new Event(SOUND_EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SOUND_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SOUND_EVENT, callback);
  };
}

export function useSoundMuted(): boolean {
  return useSyncExternalStore(subscribe, isSoundMuted, () => false);
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (isSoundMuted()) return null;
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function triggerHaptic(pattern: number | number[] = 15) {
  if (typeof navigator === "undefined") return;
  try {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    // Ignorovat blokované vibrace
  }
}

export type SfxKind = "tap" | "flip" | "good" | "bad" | "win" | "event";

export function playSfx(kind: SfxKind) {
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const note = (
      freq: number,
      start: number,
      dur: number,
      type: OscillatorType = "square",
      gainPeak = 0.045
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.linearRampToValueAtTime(gainPeak, now + start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.01);
    };

    switch (kind) {
      case "tap":
        note(520, 0, 0.045, "triangle", 0.05);
        break;
      case "flip":
        note(340, 0, 0.04, "triangle", 0.04);
        note(460, 0.035, 0.05, "triangle", 0.04);
        break;
      case "good":
        note(587.33, 0, 0.06, "square", 0.035);
        note(880, 0.055, 0.09, "square", 0.035);
        break;
      case "bad":
        note(240, 0, 0.09, "sawtooth", 0.04);
        note(175, 0.085, 0.14, "sawtooth", 0.04);
        break;
      case "event":
        note(523.25, 0, 0.055, "triangle", 0.05);
        note(659.25, 0.05, 0.055, "triangle", 0.05);
        note(783.99, 0.1, 0.1, "triangle", 0.05);
        break;
      case "win":
        note(523.25, 0, 0.08, "square", 0.038);
        note(659.25, 0.08, 0.08, "square", 0.038);
        note(783.99, 0.16, 0.08, "square", 0.038);
        note(1046.5, 0.24, 0.22, "square", 0.042);
        break;
    }
  } catch {
    // Ignorovat chybu Web Audio
  }
}
