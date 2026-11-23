/**
 * In-frame helper, isolated world.
 *
 * Runs only inside an EveryScreen preview frame (recognised by the iframe's
 * name) and stays inert on every other page. It reports navigation so the
 * device label and synced previews follow along, mirrors scrolling between
 * devices, answers back/forward/reload, scrolls on request for full-page
 * screenshots, and can show a round touch cursor with drag-to-scroll.
 * It only ever talks to the extension's own origin.
 */
import { FRAME_NAME_PREFIX } from "../lib/brand";
import { decodeFrameName, type AgentToWorkspace, type WorkspaceToAgent } from "../lib/protocol";

(() => {
  const g = window as Window & { __everyscreenAgent?: boolean };
  if (window.top === window || g.__everyscreenAgent) return;
  const cfg = decodeFrameName(FRAME_NAME_PREFIX, window.name);
  if (!cfg) return;
  g.__everyscreenAgent = true;

  const id = cfg.i;
  let syncScroll = false;
  let applyingRemote = 0;
  let lastHref = "";

  type Out = AgentToWorkspace extends infer T ? (T extends unknown ? Omit<T, "__es" | "id"> : never) : never;
  // The parent is either the website itself (EveryScreen renders in the page) or
  // EveryScreen's own page. The parent checks the message came from this frame.
  const post = (msg: Out) => window.parent.postMessage({ __es: 1, id, ...msg }, "*");

  const reportNav = (force = false) => {
    if (!force && location.href === lastHref) return;
    lastHref = location.href;
    post({ type: "nav", href: location.href, title: document.title });
  };
  reportNav(true);
  const hello = () => post({ type: "hello", href: location.href, title: document.title, canBack: history.length > 1 });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hello, { once: true });
  else hello();

  // pushState/replaceState can't be observed from the isolated world; a cheap poll covers SPAs.
  window.addEventListener("popstate", () => reportNav());
  window.addEventListener("hashchange", () => reportNav());
  const poll = window.setInterval(() => reportNav(), 500);
  window.addEventListener("pagehide", () => window.clearInterval(poll));

  const scroller = () => document.scrollingElement ?? document.documentElement;
  let queued = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!syncScroll || queued || applyingRemote > 0) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const el = scroller();
        const maxY = el.scrollHeight - window.innerHeight;
        const maxX = el.scrollWidth - window.innerWidth;
        post({ type: "scroll", rx: maxX > 0 ? window.scrollX / maxX : 0, ry: maxY > 0 ? window.scrollY / maxY : 0 });
      });
    },
    { passive: true },
  );

  /* Touch cursor + drag to scroll */
  let cursorStyle: HTMLStyleElement | null = null;
  const CURSOR =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Ccircle cx='16' cy='16' r='12' fill='rgba(120,120,120,0.35)' stroke='rgba(255,255,255,0.9)' stroke-width='2'/%3E%3C/svg%3E\") 16 16, auto";
  const setTouchCursor = (on: boolean) => {
    if (on && !cursorStyle) {
      cursorStyle = document.createElement("style");
      cursorStyle.textContent = `*,*::before,*::after{cursor:${CURSOR}!important}`;
      (document.head ?? document.documentElement).appendChild(cursorStyle);
    } else if (!on && cursorStyle) {
      cursorStyle.remove();
      cursorStyle = null;
    }
  };

  let dragScroll = false;
  let drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!dragScroll || e.pointerType !== "mouse" || e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      drag = { x: e.clientX, y: e.clientY, sx: window.scrollX, sy: window.scrollY, moved: false };
    },
    true,
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      window.getSelection()?.removeAllRanges();
      window.scrollTo(drag.sx - dx, drag.sy - dy);
    },
    true,
  );
  window.addEventListener(
    "pointerup",
    () => {
      if (drag?.moved) {
        // Swallow the click that follows a drag, like a real touch screen would.
        window.addEventListener("click", (ev) => ev.stopPropagation(), { capture: true, once: true });
      }
      drag = null;
    },
    true,
  );

  /*
   * Leaving for another site. The website hosting the preview usually only
   * allows certain sites in its frames, so a cross-site page would be blocked
   * ("This content is blocked"). Instead, hand the address to EveryScreen,
   * which moves the whole tab there and re-opens on the new site.
   */
  const crossSite = (href: string) => {
    try {
      const u = new URL(href, location.href);
      return /^https?:$/.test(u.protocol) && u.origin !== location.origin;
    } catch {
      return false;
    }
  };
  window.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || !crossSite(a.href)) return;
    e.preventDefault();
    post({ type: "leave", href: a.href });
  });
  const nav = (window as Window & { navigation?: EventTarget }).navigation;
  nav?.addEventListener("navigate", (event: Event) => {
    const e = event as Event & { cancelable: boolean; hashChange: boolean; downloadRequest: string | null; destination: { url: string } };
    if (!e.cancelable || e.hashChange || e.downloadRequest || !crossSite(e.destination.url)) return;
    e.preventDefault();
    post({ type: "leave", href: e.destination.url });
  });

  /*
   * device-width / device-height in CSS mean the physical screen, which inside
   * a preview is the person's monitor. Sites like apple.com use them to switch
   * to the phone layout (e.g. `@media (max-device-width:736px)`), so without
   * this the page stays at desktop width and scrolls sideways. We evaluate
   * those conditions for the device instead: in place for stylesheets we can
   * read, and by re-adding cross-origin stylesheets (fetched by the extension)
   * at the same position in the document.
   */
  let sw = cfg.sw ?? 0;
  let sh = cfg.sh ?? 0;
  const DEVICE_Q = /\(\s*(min-|max-)?device-(width|height)\s*:\s*([\d.]+)(px|em|rem)?\s*\)/gi;
  const hasDeviceQ = (t: string) => /device-(width|height)/i.test(t);
  const evalDeviceQueries = (text: string) =>
    text.replace(DEVICE_Q, (_m, minmax: string | undefined, dim: string, n: string, unit: string | undefined) => {
      const want = Number(n) * (unit === "em" || unit === "rem" ? 16 : 1);
      const have = dim.toLowerCase() === "width" ? sw : sh;
      const ok = !minmax ? have === want : minmax.toLowerCase() === "min-" ? have >= want : have <= want;
      return ok ? "(min-width: 0px)" : "(max-width: -1px)";
    });

  const originals = new WeakMap<object, string>();
  const patchMedia = (media: MediaList) => {
    const orig = originals.get(media) ?? media.mediaText;
    if (!hasDeviceQ(orig)) return;
    originals.set(media, orig);
    const next = evalDeviceQueries(orig);
    if (media.mediaText !== next) media.mediaText = next;
  };
  const patchRules = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        patchMedia(r.media);
        patchRules(r.cssRules);
      } else if (r instanceof CSSImportRule) {
        if (r.styleSheet) patchSheet(r.styleSheet);
      } else if ("cssRules" in r && (r as CSSGroupingRule).cssRules) {
        patchRules((r as CSSGroupingRule).cssRules);
      }
    }
  };
  const patchSheet = (sheet: CSSStyleSheet): boolean => {
    try {
      patchRules(sheet.cssRules);
      return true;
    } catch {
      return false; // cross-origin: rules aren't readable here
    }
  };

  // Cross-origin stylesheets, re-added as <style> right after their <link>.
  const replaced = new Map<HTMLLinkElement, { style: HTMLStyleElement; text: string }>();
  const pending = new Set<HTMLLinkElement>();
  const absolutize = (css: string, base: string) =>
    css
      .replace(/url\(\s*(['"]?)(?!data:|https?:|\/\/|#|blob:)([^'")]+)\1\s*\)/gi, (_m, q: string, path: string) => `url(${q}${new URL(path, base).href}${q})`)
      .replace(/@import\s+(['"])(?!https?:|\/\/)([^'"]+)\1/gi, (_m, q: string, path: string) => `@import ${q}${new URL(path, base).href}${q}`);
  const render = (link: HTMLLinkElement) => {
    const r = replaced.get(link);
    if (!r) return;
    r.style.textContent = evalDeviceQueries(r.text);
    if (link.media && hasDeviceQ(link.media)) r.style.media = evalDeviceQueries(link.media);
  };
  const replaceLink = async (link: HTMLLinkElement) => {
    if (pending.has(link) || replaced.has(link) || !link.href) return;
    pending.add(link);
    try {
      const res = (await chrome.runtime.sendMessage({ type: "fetch-css", url: link.href })) as { ok: boolean; text?: string };
      if (!res?.ok || !res.text || !hasDeviceQ(res.text + link.media)) return;
      const style = document.createElement("style");
      style.dataset.everyscreen = "device-media";
      if (link.media) style.media = link.media;
      replaced.set(link, { style, text: absolutize(res.text, link.href) });
      render(link);
      link.after(style);
      link.disabled = true;
    } catch {
      /* extension reloaded or network error: leave the page as it is */
    } finally {
      pending.delete(link);
    }
  };

  const scan = () => {
    if (!sw || !sh) return;
    for (const sheet of Array.from(document.styleSheets)) {
      const owner = sheet.ownerNode;
      if (owner instanceof HTMLStyleElement && owner.dataset.everyscreen) continue;
      if (sheet.media.length) patchMedia(sheet.media);
      if (!patchSheet(sheet) && owner instanceof HTMLLinkElement) void replaceLink(owner);
    }
  };
  let scanQueued = false;
  const queueScan = () => {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      scan();
    });
  };
  new MutationObserver(queueScan).observe(document, { childList: true, subtree: true });
  document.addEventListener("load", (e) => e.target instanceof HTMLLinkElement && queueScan(), true);
  document.addEventListener("DOMContentLoaded", queueScan);
  window.addEventListener("load", queueScan);

  let captureStyle: HTMLStyleElement | null = null;

  window.addEventListener("message", (e: MessageEvent) => {
    if (e.source !== window.parent) return;
    const msg = e.data as WorkspaceToAgent;
    if (!msg || msg.__es !== 1 || msg.k !== cfg.k) return;
    switch (msg.type) {
      case "config":
        syncScroll = msg.scroll;
        dragScroll = msg.dragScroll;
        setTouchCursor(msg.touchCursor);
        break;
      case "scroll-to": {
        const el = scroller();
        applyingRemote++;
        window.scrollTo({ left: msg.rx * Math.max(0, el.scrollWidth - window.innerWidth), top: msg.ry * Math.max(0, el.scrollHeight - window.innerHeight), behavior: "instant" as ScrollBehavior });
        requestAnimationFrame(() => requestAnimationFrame(() => applyingRemote--));
        break;
      }
      case "scroll-abs":
        applyingRemote++;
        window.scrollTo({ top: msg.y, left: 0, behavior: "instant" as ScrollBehavior });
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            applyingRemote--;
            post({ type: "scrolled", reqId: msg.reqId, scrollY: window.scrollY });
          }),
        );
        break;
      case "measure": {
        const el = scroller();
        post({ type: "metrics", reqId: msg.reqId, scrollHeight: el.scrollHeight, innerHeight: window.innerHeight, innerWidth: window.innerWidth, scrollY: window.scrollY });
        break;
      }
      case "capture-mode":
        if (msg.on && !captureStyle) {
          captureStyle = document.createElement("style");
          captureStyle.textContent = "html,body{scroll-behavior:auto!important}";
          document.documentElement.appendChild(captureStyle);
        } else if (!msg.on && captureStyle) {
          captureStyle.remove();
          captureStyle = null;
        }
        break;
      case "screen":
        sw = msg.sw;
        sh = msg.sh;
        scan();
        replaced.forEach((_v, link) => render(link));
        break;
      case "history":
        history.go(msg.delta);
        break;
      case "reload":
        location.reload();
        break;
    }
  });
})();
