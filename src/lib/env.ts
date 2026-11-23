/**
 * Runtime environment detection. The workspace also runs as a plain web page
 * under `npm run dev`; in that case extension-only features report themselves
 * as unavailable instead of failing.
 */
export const isExtension = typeof chrome !== "undefined" && !!chrome.runtime?.id;

export const extensionOrigin = isExtension ? `chrome-extension://${chrome.runtime.id}` : typeof window !== "undefined" ? window.location.origin : "";

/**
 * False once the extension has been reloaded or updated while this page stays
 * open: every chrome.* call would then throw "Extension context invalidated".
 */
export function contextAlive(): boolean {
  try {
    return isExtension && !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

export const STALE_MESSAGE = "Extension context invalidated";

export async function sendToBackground<T = unknown>(message: unknown): Promise<T> {
  if (!isExtension) throw new Error("Not running as an extension.");
  if (!contextAlive()) throw new Error(STALE_MESSAGE);
  return (await chrome.runtime.sendMessage(message)) as T;
}

export function extensionVersion(): string {
  try {
    return contextAlive() ? chrome.runtime.getManifest().version : "";
  } catch {
    return "";
  }
}

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
