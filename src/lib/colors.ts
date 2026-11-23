import type { DeviceColor, DeviceProfile } from "@/devices/schema";

/** Tones used to draw a metal band or body from one finish colour. */
export interface Finish {
  light: string;
  mid: string;
  dark: string;
  /** True for light finishes (silver, starlight…), so details can contrast. */
  isLight: boolean;
}

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};

export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Brushed-metal tones from a single colour: a lit edge, the colour, a shadowed edge. */
export function finishFrom(hex: string): Finish {
  const isLight = luminance(hex) > 0.45;
  return {
    light: mix(hex, "#ffffff", isLight ? 0.55 : 0.32),
    mid: hex,
    dark: mix(hex, "#000000", isLight ? 0.22 : 0.38),
    isLight,
  };
}

export const NEUTRAL: DeviceColor = { name: "Graphite", hex: "#3a3a3d" };

/** The colour a device instance is shown in: the one picked, else the device's first finish. */
export function colorOf(device: Pick<DeviceProfile, "colors">, picked?: string): DeviceColor {
  const list = device.colors ?? [];
  return list.find((c) => c.hex === picked) ?? list[0] ?? NEUTRAL;
}
