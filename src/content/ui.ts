/**
 * EveryScreen in a tab.
 *
 * Injected when the person clicks the toolbar button. Clicking again closes it.
 * The UI renders inside a shadow root, so the website's CSS and scripts
 * can't reach it, but it lives in the page itself: the device frames are then
 * same-site children of the page, which keeps the person logged in inside the
 * preview (an extension-owned frame in between would make the site's cookies
 * third-party, and many sites would ask to sign in again).
 */
import css from "../styles.css?inline";
import { configureRoot } from "@/lib/root";
import { normalizeUrl } from "@/lib/url";
import { useWorkspace } from "@/store/workspace";
import { useRuntime } from "@/store/runtime";
import { mountApp } from "@/overlay/mount";

type Win = Window & { __everyscreenUi?: { close: () => void }; __everyscreenEnsure?: boolean };

(() => {
  const w = window as Win;
  // Set by the service worker when re-opening on a new page: open, never toggle.
  const ensure = !!w.__everyscreenEnsure;
  w.__everyscreenEnsure = false;
  if (w.__everyscreenUi) {
    if (!ensure) w.__everyscreenUi.close();
    return;
  }

  // @font-face and @property are ignored inside shadow roots, so those rules go
  // on the document (as a constructed sheet that's removed again on close).
  const fontFaces: string[] = css.match(/@font-face\s*{[^}]*}/g) ?? [];
  const properties: string[] = css.match(/@property[^{]+{[^}]*}/g) ?? [];
  const docRules = [...fontFaces, ...properties].join("\n");
  const docSheet = new CSSStyleSheet();
  docSheet.replaceSync(docRules);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, docSheet];

  const host = document.createElement("everyscreen-ui");
  host.style.cssText = "all: initial; position: fixed; inset: 0; z-index: 2147483647; display: block; color-scheme: normal;";
  const shadow = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css.replace(/@font-face\s*{[^}]*}/g, "").replace(/@property[^{]+{[^}]*}/g, ""));
  shadow.adoptedStyleSheets = [sheet];

  const themeEl = document.createElement("div");
  themeEl.className = "es-root";
  const appEl = document.createElement("div");
  appEl.className = "es-app";
  const portalEl = document.createElement("div");
  themeEl.append(appEl, portalEl);
  shadow.append(themeEl);

  const root = document.documentElement;
  const prevOverflow = root.style.overflow;
  const paused: HTMLMediaElement[] = [];
  document.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => {
    if (!m.paused) {
      m.pause();
      paused.push(m);
    }
  });

  let unmount = () => {};
  const close = () => {
    unmount();
    document.removeEventListener("securitypolicyviolation", onViolation);
    host.remove();
    root.style.overflow = prevOverflow;
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== docSheet);
    paused.forEach((m) => void m.play().catch(() => {}));
    delete w.__everyscreenUi;
    // Turn EveryScreen off for this tab (it stays on across pages until ×).
    try {
      if (chrome.runtime?.id) void chrome.runtime.sendMessage({ type: "unregister" }).catch(() => {});
    } catch {
      /* extension was reloaded; the worker cleans up on navigation */
    }
  };

  // Some sites forbid frames in their own page's CSP (github.com does, even for
  // itself), so every device shows "This content is blocked". Ask the worker to
  // lift that for this tab; it reloads the page once and EveryScreen comes back.
  let askedAt = 0;
  const onViolation = (e: SecurityPolicyViolationEvent) => {
    if (Date.now() - askedAt < 3000 || e.disposition !== "enforce" || !/^(frame|child|default)-src$/.test(e.effectiveDirective) || !/^https?:/.test(e.blockedURI)) return;
    askedAt = Date.now();
    try {
      // For a page on this site the browser reports its full address: open that one.
      if (chrome.runtime?.id) void chrome.runtime.sendMessage({ type: "allow-frames", href: e.blockedURI }).catch(() => {});
    } catch {
      /* extension was reloaded */
    }
  };
  document.addEventListener("securitypolicyviolation", onViolation);

  // Test builds only: lets the end-to-end tests show states that need a real
  // toolbar click (a running recording, the save pop-up). Not in release builds.
  if (__E2E__) {
    document.addEventListener("everyscreen-test", (e) => {
      const d = (e as CustomEvent<{ recordingResult?: string; recording?: boolean }>).detail ?? {};
      const rt = useRuntime.getState();
      if (d.recordingResult !== undefined) rt.setRecordingResult(d.recordingResult);
      if (d.recording !== undefined) rt.setRecording(d.recording ? { target: useWorkspace.getState().selectedId ?? "", startedAt: Date.now() - 12_000, pausedFor: 0, pausedAt: null, pageSound: true, mic: false, mode: "tab" } : null);
    });
  }

  const parsed = normalizeUrl(location.href);
  useWorkspace.setState({ url: parsed.ok ? parsed.url : location.href });
  configureRoot({ root: shadow, themeTarget: themeEl, inPage: true, onClose: close });
  w.__everyscreenUi = { close };

  root.style.overflow = "hidden";
  root.appendChild(host);
  unmount = mountApp(appEl, { standalone: false, portalContainer: portalEl });
})();
