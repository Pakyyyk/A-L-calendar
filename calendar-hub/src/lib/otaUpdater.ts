import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { CapacitorUpdater, type BundleInfo } from "@capgo/capacitor-updater";

export const OTA_MANIFEST_URL =
  "https://github.com/pakyyyk/a-l-calendar/releases/download/ota-latest/version.json";

const OTA_QUEUED_VERSION_KEY = "calendar-ota-queued-version-v1";
const HTTP_TIMEOUT_MS = 8000;

interface RemoteOtaManifest {
  version: string;
  url: string;
}

let otaInitialized = false;

function readStoredVersion(): string | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(OTA_QUEUED_VERSION_KEY);
  } catch {
    return null;
  }
}

function writeStoredVersion(version: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(OTA_QUEUED_VERSION_KEY, version);
  } catch {
    // Ignorovat chybu localStorage
  }
}

function parseManifestPayload(raw: unknown): RemoteOtaManifest | null {
  let obj: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    obj = JSON.parse(trimmed);
  }
  if (!obj || typeof obj !== "object") return null;

  const record = obj as Record<string, unknown>;
  const version =
    typeof record.version === "string" ? record.version.trim() : "";
  const url = typeof record.url === "string" ? record.url.trim() : "";

  if (!version || !url.startsWith("https://")) return null;
  return { version, url };
}

/**
 * Inicializuje vlastní OTA aktualizace přes GitHub Releases.
 * 1) Okamžitě potvrdí zdravý start bundlu (notifyAppReady), aby nedošlo k rollbacku.
 * 2) Tiše na pozadí zkontroluje version.json přes nativní CapacitorHttp (bez CORS)
 *    a případnou novou verzi připraví přes next() na příští spuštění / obnovení aplikace.
 */
export async function initOtaUpdater(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (otaInitialized) return;
  otaInitialized = true;

  // KRITICKÉ: Vždy okamžitě potvrdit úspěšné načtení bundlu před jakýmkoliv síťovým voláním
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // notifyAppReady v normálním nativním běhu neselhává; případnou chybu tiše zachytit
  }

  try {
    const separator = OTA_MANIFEST_URL.includes("?") ? "&" : "?";
    const response = await CapacitorHttp.get({
      url: `${OTA_MANIFEST_URL}${separator}t=${Date.now()}`,
      connectTimeout: HTTP_TIMEOUT_MS,
      readTimeout: HTTP_TIMEOUT_MS,
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });

    if (response.status < 200 || response.status >= 300) return;

    const remote = parseManifestPayload(response.data);
    if (!remote) return;

    const current = await CapacitorUpdater.current();
    const activeVersion = current.bundle?.version ?? "";
    const activeId = current.bundle?.id ?? "builtin";

    // Pokud už tato verze přímo běží, jen aktualizovat záznam v localStorage
    if (activeVersion === remote.version) {
      writeStoredVersion(remote.version);
      return;
    }

    const { bundles } = await CapacitorUpdater.list();
    const existingHealthyBundle: BundleInfo | undefined = bundles.find(
      (b) =>
        b.version === remote.version &&
        (b.status === "success" || b.status === "pending")
    );

    const lastQueuedVersion = readStoredVersion();
    if (lastQueuedVersion === remote.version && existingHealthyBundle) {
      return;
    }

    let targetBundle = existingHealthyBundle;
    if (!targetBundle) {
      const dlSep = remote.url.includes("?") ? "&" : "?";
      const downloadUrl = `${remote.url}${dlSep}v=${encodeURIComponent(remote.version)}`;
      targetBundle = await CapacitorUpdater.download({
        url: downloadUrl,
        version: remote.version,
      });
    }

    // Aktivovat plynule až při příštím spuštění / přechodu na pozadí (nikdy nepřeruší hru)
    await CapacitorUpdater.next(targetBundle);
    writeStoredVersion(remote.version);

    // Tichý úklid starých nepoužívaných bundlů na disku
    for (const old of bundles) {
      if (
        old.id !== "builtin" &&
        old.id !== activeId &&
        old.id !== targetBundle.id
      ) {
        CapacitorUpdater.delete({ id: old.id }).catch(() => {});
      }
    }
  } catch {
    // 100% tiché selhání při offline režimu, chybějícím release nebo slabém signálu
  }
}
