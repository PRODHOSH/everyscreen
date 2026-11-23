export type Theme = "dark" | "light" | "system";

export interface Settings {
  theme: Theme;
  /** Devices shown when EveryScreen opens on a page. */
  defaultDevices: string[];
  /** Keep the devices from last time instead of the defaults. */
  rememberDevices: boolean;
  defaultZoom: "fit" | number;
  showFrames: boolean;
  showSystemBars: boolean;
  statusBarTone: "light" | "dark";
  showLabels: boolean;
  /** null follows the theme. */
  stageColor: string | null;
  touchCursor: boolean;
  dragScroll: boolean;
  syncNavigation: boolean;
  syncScroll: boolean;
  emulateUserAgent: boolean;
  hideTouchScrollbars: boolean;
  screenshotFormat: "png" | "jpeg" | "webp";
  jpegQuality: number;
  screenshotIncludeFrame: boolean;
  recordingCodec: "vp9" | "vp8";
  recordingFps: 30 | 60;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  defaultDevices: ["iphone-17-pro"],
  rememberDevices: true,
  defaultZoom: "fit",
  showFrames: true,
  showSystemBars: true,
  statusBarTone: "dark",
  showLabels: true,
  stageColor: null,
  touchCursor: true,
  dragScroll: false,
  syncNavigation: true,
  syncScroll: true,
  emulateUserAgent: true,
  hideTouchScrollbars: true,
  screenshotFormat: "png",
  jpegQuality: 0.92,
  screenshotIncludeFrame: true,
  recordingCodec: "vp9",
  recordingFps: 30,
};

/** Fills in fields added in newer versions and drops unknown or invalid ones. */
export function migrateSettings(input: unknown): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  if (!input || typeof input !== "object") return out;
  const src = input as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_SETTINGS) as Array<keyof Settings>) {
    const v = src[key];
    const def = DEFAULT_SETTINGS[key];
    if (v === undefined) continue;
    if (key === "defaultZoom") {
      if (v === "fit" || (typeof v === "number" && v > 0 && v <= 2)) out.defaultZoom = v as Settings["defaultZoom"];
    } else if (key === "stageColor") {
      if (v === null || (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v))) out.stageColor = v as string | null;
    } else if (Array.isArray(def)) {
      if (Array.isArray(v) && v.every((x) => typeof x === "string")) (out as unknown as Record<string, unknown>)[key] = v;
    } else if (typeof v === typeof def) {
      (out as unknown as Record<string, unknown>)[key] = v;
    }
  }
  return out;
}
