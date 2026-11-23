/**
 * In-frame agent, MAIN world, document_start.
 *
 * Runs only inside an EveryScreen preview frame (recognised by its window.name)
 * and does nothing on any other page. It makes the page's JavaScript see the
 * emulated device: navigator.userAgent / platform / maxTouchPoints,
 * window.devicePixelRatio, touch-event support and pointer/hover media queries
 * queried through matchMedia. CSS @media (hover/pointer/resolution) still
 * reflects the real machine; that limit is documented in the README.
 */
import { FRAME_NAME_PREFIX } from "../lib/brand";
import { decodeFrameName } from "../lib/protocol";
import { platformFor } from "../devices/user-agents";

(() => {
  if (window.top === window) return;
  const cfg = decodeFrameName(FRAME_NAME_PREFIX, window.name);
  if (!cfg) return;

  const define = (obj: object, prop: string, value: unknown) => {
    try {
      Object.defineProperty(obj, prop, { get: () => value, configurable: true });
    } catch {
      /* property not configurable on this page; leave it */
    }
  };

  if (cfg.ua) {
    define(navigator, "userAgent", cfg.ua);
    define(navigator, "appVersion", cfg.ua.replace(/^Mozilla\//, ""));
    define(navigator, "platform", platformFor(cfg.ua));
    const mobile = /Mobile|iPhone/.test(cfg.ua);
    const uad = (navigator as Navigator & { userAgentData?: { brands: unknown[]; platform: string } }).userAgentData;
    if (uad) {
      const platform = /Android/.test(cfg.ua) ? "Android" : /iPhone|Macintosh/.test(cfg.ua) ? (/iPhone/.test(cfg.ua) ? "iOS" : "macOS") : /Windows/.test(cfg.ua) ? "Windows" : "Linux";
      define(navigator, "userAgentData", { brands: uad.brands, mobile, platform, getHighEntropyValues: async () => ({ brands: uad.brands, mobile, platform }), toJSON: () => ({ brands: uad.brands, mobile, platform }) });
    }
  }

  if (cfg.dpr > 0) define(window, "devicePixelRatio", cfg.dpr);

  /*
   * The device's screen. Without this, screen.width and device-width media
   * queries report the real monitor, and many sites (apple.com among them) lay
   * out for desktop and scroll sideways inside a phone. Values update live on
   * rotate/fold through a message from EveryScreen.
   */
  let sw = cfg.sw ?? 0;
  let sh = cfg.sh ?? 0;
  if (sw && sh) {
    const scr = window.screen;
    for (const [prop, get] of [
      ["width", () => sw],
      ["height", () => sh],
      ["availWidth", () => sw],
      ["availHeight", () => sh],
    ] as const) {
      try {
        Object.defineProperty(scr, prop, { get, configurable: true });
      } catch {
        /* ignore */
      }
    }
    try {
      Object.defineProperty(window, "outerWidth", { get: () => sw, configurable: true });
      Object.defineProperty(window, "outerHeight", { get: () => sh, configurable: true });
    } catch {
      /* ignore */
    }
    try {
      const orient = window.screen.orientation;
      if (orient) Object.defineProperty(orient, "type", { get: () => (sw > sh ? "landscape-primary" : "portrait-primary"), configurable: true });
    } catch {
      /* ignore */
    }
    window.addEventListener("message", (e: MessageEvent) => {
      const m = e.data as { __es?: number; k?: string; type?: string; sw?: number; sh?: number };
      if (e.source !== window.parent || m?.__es !== 1 || m.k !== cfg.k || m.type !== "screen" || !m.sw || !m.sh) return;
      sw = m.sw;
      sh = m.sh;
    });
  }

  let touchMap: Record<string, Record<string, string>> | null = null;
  if (cfg.touch) {
    define(navigator, "maxTouchPoints", 5);
    if (!("ontouchstart" in window)) {
      try {
        (window as unknown as Record<string, unknown>).ontouchstart = null;
      } catch {
        /* ignore */
      }
    }
    const TRUE = "(min-width: 0px)";
    const FALSE = "(max-width: -1px)";
    const map: Record<string, Record<string, string>> = {
      pointer: { coarse: TRUE, fine: FALSE, none: FALSE },
      hover: { none: TRUE, hover: FALSE },
    };
    touchMap = map;
  }

  // matchMedia answers device-size and (for touch devices) pointer/hover queries
  // as the device would. CSS @media on these still follows the real machine.
  {
    const TRUE = "(min-width: 0px)";
    const FALSE = "(max-width: -1px)";
    const native = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      let q = query;
      if (sw && sh) {
        q = q.replace(/\(\s*(min|max)-device-(width|height)\s*:\s*([\d.]+)px\s*\)/gi, (_m, minmax: string, dim: string, n: string) => {
          const v = dim.toLowerCase() === "width" ? sw : sh;
          const ok = minmax.toLowerCase() === "min" ? v >= Number(n) : v <= Number(n);
          return ok ? TRUE : FALSE;
        });
      }
      if (touchMap) {
        const map = touchMap;
        q = q.replace(/\(\s*(?:any-)?(pointer|hover)\s*:\s*([a-z]+)\s*\)/gi, (m, feature: string, value: string) => map[feature.toLowerCase()]?.[value.toLowerCase()] ?? m);
      }
      return native(q);
    };
  }

  if (cfg.hs) {
    const style = document.createElement("style");
    style.textContent = "html{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}";
    (document.head ?? document.documentElement).appendChild(style);
  }
})();
