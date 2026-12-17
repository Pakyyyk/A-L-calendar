import { useSyncExternalStore } from "react";

// Vývojářský režim – obejde datum odemčení her. Ukládá se jen v tomto prohlížeči.
const DEV_MODE_KEY = "calendar-dev-unlock";
const DEV_MODE_EVENT = "calendar-dev-change";

export function isDevUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DEV_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setDevUnlocked(value: boolean) {
  try {
    if (value) window.localStorage.setItem(DEV_MODE_KEY, "1");
    else window.localStorage.removeItem(DEV_MODE_KEY);
  } catch {
    // localStorage nemusí být dostupný (např. anonymní režim)
  }
  window.dispatchEvent(new Event(DEV_MODE_EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(DEV_MODE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DEV_MODE_EVENT, callback);
  };
}

export function useDevUnlocked(): boolean {
  return useSyncExternalStore(subscribe, isDevUnlocked, () => false);
}

const noopSubscribe = () => () => {};

// true až po hydrataci na klientovi (zabrání nesouladu server × klient)
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
