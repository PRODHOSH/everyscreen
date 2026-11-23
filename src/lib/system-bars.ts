import type { DeviceProfile, Size } from "@/devices/schema";

export type BarKind = "ios" | "android" | "ipados" | "macos" | "windows" | "none";

export interface SystemBars {
  kind: BarKind;
  /** Height taken from the top of the screen (status bar / menu bar). */
  top: number;
  /** Height taken from the bottom (Windows taskbar). */
  bottom: number;
  /** Draw a home indicator / gesture pill over the content. */
  homeIndicator: boolean;
}

const NONE: SystemBars = { kind: "none", top: 0, bottom: 0, homeIndicator: false };

/**
 * The operating system's own bars on each kind of device. They take space from
 * the screen just like on the real thing, so the page gets the viewport a real
 * browser would give it (e.g. 402×874 screen → 402×820 page on an iPhone 17 Pro).
 */
export function systemBars(device: DeviceProfile, screen: Size, enabled: boolean): SystemBars {
  if (!enabled || device.kind === "interface-preview" || device.id === "responsive") return NONE;
  const landscape = screen.width > screen.height;
  const ua = device.userAgent;
  const style = device.frame.style;

  if (device.category === "phone") {
    if (ua === "ios-safari") {
      if (landscape) return { kind: "ios", top: 0, bottom: 0, homeIndicator: style !== "home-button" };
      const top = style === "island" || style === "foldable" ? 54 : style === "notch" ? 47 : 20;
      return { kind: "ios", top, bottom: 0, homeIndicator: style !== "home-button" };
    }
    return { kind: "android", top: landscape ? 24 : 32, bottom: 0, homeIndicator: true };
  }
  if (device.category === "tablet") {
    if (ua === "ipados-safari") return { kind: "ipados", top: 24, bottom: 0, homeIndicator: style !== "tablet-home-button" };
    if (ua === "windows-chrome") return { kind: "windows", top: 0, bottom: 48, homeIndicator: false };
    return { kind: "android", top: 28, bottom: 0, homeIndicator: true };
  }
  if (device.category === "laptop" || device.category === "desktop") {
    if (ua === "macos-chrome") return { kind: "macos", top: device.frame.notch ? 37 : 24, bottom: 0, homeIndicator: false };
    if (ua === "windows-chrome") return { kind: "windows", top: 0, bottom: 48, homeIndicator: false };
  }
  return NONE;
}

/** The part of the screen the web page actually gets. */
export function pageViewport(screen: Size, bars: SystemBars): Size {
  return { width: screen.width, height: Math.max(1, screen.height - bars.top - bars.bottom) };
}
