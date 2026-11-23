/**
 * Device profile schema.
 *
 * Every device the app knows about is described by a `DeviceProfile`. Built-in
 * profiles live in `src/devices/data/*.json` (one file per device family) and are
 * merged with their file-level defaults by `library.ts`. User-made devices use the
 * exact same shape, so import/export is just JSON.
 */

export const CATEGORIES = ["phone", "tablet", "laptop", "desktop", "display", "custom"] as const;
export type DeviceCategory = (typeof CATEGORIES)[number];

export const FRAME_STYLES = [
  "island", // pill cut-out (Dynamic Island)
  "notch", // wide top notch
  "home-button", // classic chin + forehead with a home button
  "punch-hole", // Android hole-punch camera
  "foldable", // book-style foldable, inner screen with crease
  "tablet", // even bezels, no button
  "tablet-home-button",
  "laptop", // lid + base deck
  "monitor", // screen + stand
  "tv", // thin bezel, feet
  "smart-display", // speaker base, fabric chin
  "round", // circular display (watch faces, smart home screens)
  "watch", // rectangular smartwatch with crown and band
  "speaker", // fabric smart speaker with a round top display
  "imac", // all-in-one with coloured chin and aluminium stand
  "homeview", // square display on a round speaker base
  "none",
] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];

export const UA_PRESETS = [
  "ios-safari",
  "ipados-safari",
  "android-chrome-mobile",
  "android-chrome-tablet",
  "macos-chrome",
  "windows-chrome",
  "linux-chrome",
  "smart-tv",
  "none",
] as const;
export type UaPreset = (typeof UA_PRESETS)[number];

export type Orientation = "portrait" | "landscape";

export interface Size {
  width: number;
  height: number;
}

export interface FrameSpec {
  style: FrameStyle;
  /** Corner radius of the visible screen, in CSS px of the device. */
  cornerRadius: number;
  /** Bezel thickness around the screen, in CSS px of the device. */
  bezel: number;
  /** Laptops: camera notch in the top bezel (MacBooks since 2021). */
  notch?: boolean;
  /** Text printed on a laptop chin or monitor bezel, e.g. "MacBook Air". */
  label?: string;
  /** Accent colour for iMac chins and watch bands (overridden by the chosen colour). */
  accent?: string;
  /** Maker's mark drawn on a laptop chin. */
  brand?: "dell" | "hp" | "thinkpad" | "asus" | "surface";
}

/** A finish the device is sold in. The first one is the default. */
export interface DeviceColor {
  name: string;
  hex: string;
}

export const BAND_TYPES = ["sport", "sport-loop", "solo", "braided", "milanese", "link", "alpine", "trail", "ocean"] as const;
export type BandType = (typeof BAND_TYPES)[number];

/** A watch band style and the colours it comes in. */
export interface WatchBand {
  name: string;
  type: BandType;
  colors: DeviceColor[];
}

/** The folded state of a foldable: its cover screen. */
export interface FoldSpec {
  viewport: Size;
  frame?: Partial<FrameSpec>;
}

export interface DeviceProfile {
  id: string;
  name: string;
  manufacturer: string;
  category: DeviceCategory;
  /** Grouping label in the library, e.g. "iPhone 16" or "Galaxy S". */
  family: string;
  /** Short qualifier shown under the name, e.g. "Folded" / "Unfolded". */
  variant?: string;
  year?: number;
  /** CSS viewport in the device's default orientation (portrait for handhelds). */
  viewport: Size;
  devicePixelRatio: number;
  orientations: Orientation[];
  defaultOrientation: Orientation;
  touch: boolean;
  /** Either a preset key or a full user-agent string. */
  userAgent: UaPreset | string;
  frame: FrameSpec;
  /**
   * "verified": taken from the vendor's published logical resolution.
   * "estimated": derived from panel resolution and the default display scale; real
   * devices can differ depending on the user's display-size setting.
   */
  specConfidence: "verified" | "estimated";
  /**
   * "browser": a real web browser viewport.
   * "interface-preview": the device has no browser (smart speakers etc.); the
   * profile is only a canvas to preview a UI designed for that screen.
   */
  kind: "browser" | "interface-preview";
  note?: string;
  /** Finishes the device is sold in; drives the frame colour. */
  colors?: DeviceColor[];
  /** Foldables: the cover screen. `viewport`/`frame` describe the unfolded inner screen. */
  fold?: FoldSpec;
  /**
   * Narrowest layout the browser uses, scaling the page down to fit. iPadOS
   * Safari (desktop-class browsing) fits desktop pages (we use 1024 px);
   * watchOS uses 320 px. Without this, pages built for wider screens scroll
   * sideways in the preview when they wouldn't on the device.
   */
  minLayoutWidth?: number;
  /** Watches: bands it can wear. The first one is the default. */
  bands?: WatchBand[];
  /** Set on user-created devices. */
  custom?: boolean;
}

/**
 * The device as it currently is: a foldable that's folded swaps in its cover
 * screen and frame. Everything that lays out or draws a device goes through this.
 */
export function deviceState(device: DeviceProfile, folded: boolean): DeviceProfile {
  if (!device.fold || !folded) return device;
  const vp = device.fold.viewport;
  return {
    ...device,
    viewport: vp,
    defaultOrientation: vp.height >= vp.width ? "portrait" : "landscape",
    frame: { ...device.frame, style: device.frame.style === "foldable" ? (device.userAgent === "ios-safari" ? "island" : "punch-hole") : device.frame.style, ...device.fold.frame },
  };
}

/** Shape of a family file in `src/devices/data`. */
export interface DeviceFamilyFile {
  family: string;
  manufacturer: string;
  category: DeviceCategory;
  defaults: Partial<Omit<DeviceProfile, "frame">> & { frame?: Partial<FrameSpec> };
  devices: Array<Partial<Omit<DeviceProfile, "frame">> & { id: string; name: string; viewport: Size; frame?: Partial<FrameSpec> }>;
}

const isNum = (v: unknown, min = 0, max = Number.POSITIVE_INFINITY): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > min && v <= max;

/**
 * Validates an unknown value as a DeviceProfile. Returns a list of human-readable
 * problems (empty when valid). Used for the built-in library (in tests) and for
 * every user import.
 */
export function validateDevice(input: unknown): string[] {
  const errors: string[] = [];
  if (!input || typeof input !== "object") return ["Device must be an object."];
  const d = input as Record<string, unknown>;
  const str = (k: string, max = 80) => {
    if (typeof d[k] !== "string" || !(d[k] as string).trim()) errors.push(`"${k}" is required.`);
    else if ((d[k] as string).length > max) errors.push(`"${k}" is too long (max ${max}).`);
  };
  str("id", 80);
  str("name", 80);
  str("manufacturer", 60);
  str("family", 60);
  if (typeof d.id === "string" && !/^[a-z0-9][a-z0-9-]*$/.test(d.id)) errors.push(`"id" may only contain a-z, 0-9 and dashes.`);
  if (!CATEGORIES.includes(d.category as DeviceCategory)) errors.push(`"category" must be one of ${CATEGORIES.join(", ")}.`);
  const vp = d.viewport as Record<string, unknown> | undefined;
  if (!vp || !isNum(vp.width, 0, 10000) || !isNum(vp.height, 0, 10000)) errors.push(`"viewport" needs a width and height between 1 and 10000.`);
  if (!isNum(d.devicePixelRatio, 0, 8)) errors.push(`"devicePixelRatio" must be between 0 and 8.`);
  const ors = d.orientations;
  if (!Array.isArray(ors) || ors.length === 0 || !ors.every((o) => o === "portrait" || o === "landscape")) errors.push(`"orientations" must list portrait and/or landscape.`);
  else if (!ors.includes(d.defaultOrientation)) errors.push(`"defaultOrientation" must be one of the listed orientations.`);
  if (typeof d.touch !== "boolean") errors.push(`"touch" must be true or false.`);
  if (typeof d.userAgent !== "string" || d.userAgent.length > 400) errors.push(`"userAgent" must be a preset name or a user-agent string.`);
  const f = d.frame as Record<string, unknown> | undefined;
  if (!f || !FRAME_STYLES.includes(f.style as FrameStyle)) errors.push(`"frame.style" must be one of ${FRAME_STYLES.join(", ")}.`);
  else {
    if (typeof f.cornerRadius !== "number" || f.cornerRadius < 0 || f.cornerRadius > 400) errors.push(`"frame.cornerRadius" must be 0–400.`);
    if (typeof f.bezel !== "number" || f.bezel < 0 || f.bezel > 200) errors.push(`"frame.bezel" must be 0–200.`);
  }
  if (d.specConfidence !== "verified" && d.specConfidence !== "estimated") errors.push(`"specConfidence" must be "verified" or "estimated".`);
  if (d.kind !== "browser" && d.kind !== "interface-preview") errors.push(`"kind" must be "browser" or "interface-preview".`);
  if (d.colors !== undefined) {
    const ok = Array.isArray(d.colors) && d.colors.length <= 12 && d.colors.every((c) => c && typeof c.name === "string" && /^#[0-9a-f]{6}$/i.test(c.hex));
    if (!ok) errors.push(`"colors" must be a list of { name, hex: "#rrggbb" }.`);
  }
  if (d.fold !== undefined) {
    const fv = (d.fold as Record<string, unknown>)?.viewport as Record<string, unknown> | undefined;
    if (!fv || !isNum(fv.width, 0, 10000) || !isNum(fv.height, 0, 10000)) errors.push(`"fold.viewport" needs a width and height.`);
  }
  return errors;
}

/** Viewport for a given orientation (swaps width/height when it differs from the default). */
export function viewportFor(device: Pick<DeviceProfile, "viewport" | "defaultOrientation" | "orientations">, requested: Orientation): Size {
  // A device that can't rotate (laptops, monitors, watches) always uses its own orientation.
  const orientation = device.orientations.includes(requested) ? requested : device.defaultOrientation;
  const { width, height } = device.viewport;
  const isPortraitNative = height >= width;
  const wantPortrait = orientation === "portrait";
  return isPortraitNative === wantPortrait ? { width, height } : { width: height, height: width };
}

export function physicalResolution(size: Size, dpr: number): Size {
  return { width: Math.round(size.width * dpr), height: Math.round(size.height * dpr) };
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Simplified aspect ratio, e.g. "19.5:9" for tall phones, "16:10" for laptops. */
export function aspectRatio({ width, height }: Size): string {
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  const common: Array<[number, number]> = [[16, 9], [16, 10], [4, 3], [3, 2], [21, 9], [32, 9], [1, 1], [19.5, 9], [20, 9], [19, 9], [5, 3]];
  const r = long / short;
  for (const [a, b] of common) if (Math.abs(r - a / b) < 0.02) return width >= height ? `${a}:${b}` : `${b}:${a}`;
  const g = gcd(Math.round(width), Math.round(height)) || 1;
  return `${Math.round(width) / g}:${Math.round(height) / g}`;
}
