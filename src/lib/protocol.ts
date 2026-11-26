/**
 * Messages exchanged between the workspace page and the in-frame agent
 * (src/content/agent.ts) via window.postMessage. Every message carries
 * `__es: 1` so both sides can ignore unrelated traffic.
 */

export interface FrameConfig {
  /** Workspace instance id this frame belongs to. */
  i: string;
  /** User agent to report through navigator, or "" to keep the real one. */
  ua: string;
  dpr: number;
  touch: boolean;
  /** Hide scrollbars (touch devices use overlay scrollbars). */
  hs: boolean;
  /** The device's screen in CSS px (what screen.width/height and device-width see). */
  sw?: number;
  sh?: number;
  /** Per-session key: the frame only obeys messages that carry it. */
  k: string;
}

export type AgentToWorkspace =
  | { __es: 1; type: "hello"; id: string; href: string; title: string; canBack: boolean }
  | { __es: 1; type: "nav"; id: string; href: string; title: string }
  | { __es: 1; type: "scroll"; id: string; rx: number; ry: number }
  /** The page wants to go to another site: the tab follows instead of the frame. */
  | { __es: 1; type: "leave"; id: string; href: string }
  | { __es: 1; type: "metrics"; id: string; reqId: string; scrollHeight: number; innerHeight: number; innerWidth: number; scrollY: number }
  | { __es: 1; type: "scrolled"; id: string; reqId: string; scrollY: number };

/** Random key for this EveryScreen session, shared with our frames through their name. */
export const SESSION_KEY = Math.random().toString(36).slice(2, 12);

export type WorkspaceToAgent =
  | { __es: 1; k: string; type: "config"; scroll: boolean; touchCursor: boolean; dragScroll: boolean }
  | { __es: 1; k: string; type: "scroll-to"; rx: number; ry: number }
  | { __es: 1; k: string; type: "scroll-abs"; y: number; reqId: string }
  | { __es: 1; k: string; type: "history"; delta: number }
  | { __es: 1; k: string; type: "reload" }
  | { __es: 1; k: string; type: "measure"; reqId: string }
  | { __es: 1; k: string; type: "capture-mode"; on: boolean }
  /** Rotated or folded: the device screen changed size. */
  | { __es: 1; k: string; type: "screen"; sw: number; sh: number };

/** Messages from the overlay page to the service worker (chrome.runtime.sendMessage). */
export interface UaHeader {
  userAgent: string;
  mobile: boolean;
  platform: string;
}

export type BackgroundRequest =
  | { type: "register"; ua: UaHeader | null }
  | { type: "set-ua"; ua: UaHeader | null }
  | { type: "unregister" }
  | { type: "capture-visible" }
  /** The page itself forbids frames (its own CSP frame-src): lift that for this tab and open `href` (the blocked page, same site) or reload. */
  | { type: "allow-frames"; href?: string }
  /** From a preview frame: a cross-origin stylesheet it can't read itself. */
  | { type: "fetch-css"; url: string }
  | { type: "rec-start"; crop: RecCrop; fps: number; pageSound: boolean; mic: boolean; name: string }
  | { type: "rec-control"; action: "pause" | "resume" | "stop" | "discard" }
  | { type: "rec-audio"; pageSound: boolean; mic: boolean }
  | { type: "rec-crop"; crop: RecCrop };

/** The area to record, in CSS px of the tab's viewport (vw = viewport width). */
export interface RecCrop {
  x: number;
  y: number;
  w: number;
  h: number;
  vw: number;
}

export type BackgroundResponse = { ok: true; dataUrl?: string; text?: string; id?: string; mp4?: boolean } | { ok: false; error: string };

export function encodeFrameName(prefix: string, cfg: FrameConfig): string {
  const json = JSON.stringify(cfg);
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return prefix + b64;
}

export function decodeFrameName(prefix: string, name: string): FrameConfig | null {
  if (!name.startsWith(prefix)) return null;
  try {
    let b64 = name.slice(prefix.length).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const cfg = JSON.parse(decodeURIComponent(escape(atob(b64)))) as FrameConfig;
    return typeof cfg?.i === "string" ? cfg : null;
  } catch {
    return null;
  }
}
