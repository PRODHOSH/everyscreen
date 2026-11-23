import type { DeviceProfile, UaPreset } from "./schema";
import { UA_PRESETS } from "./schema";

/**
 * Representative user-agent strings. They follow Chrome's reduced UA format and
 * Safari's frozen-OS format, which is what real browsers send in 2025–26.
 */
export const USER_AGENTS: Record<Exclude<UaPreset, "none">, string> = {
  "ios-safari": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
  // iPadOS Safari requests the desktop site by default and identifies as a Mac.
  "ipados-safari": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
  "android-chrome-mobile": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
  "android-chrome-tablet": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  "macos-chrome": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  "windows-chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  "linux-chrome": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  "smart-tv": "Mozilla/5.0 (SMART-TV; Linux; Tizen 8.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/8.0 TV Safari/537.36",
};

/** Resolves a device's UA field to a string, or null to keep the browser's own. */
export function resolveUserAgent(device: Pick<DeviceProfile, "userAgent">): string | null {
  const ua = device.userAgent;
  if (!ua || ua === "none") return null;
  if ((UA_PRESETS as readonly string[]).includes(ua)) return USER_AGENTS[ua as Exclude<UaPreset, "none">];
  return ua;
}

/** navigator.platform values that match each UA family. */
export function platformFor(ua: string): string {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Macintosh/.test(ua)) return "MacIntel";
  if (/Android/.test(ua)) return "Linux armv81";
  if (/Windows/.test(ua)) return "Win32";
  return "Linux x86_64";
}
