/**
 * EveryScreen service worker.
 *
 * Event-driven only (no state in globals; Chrome may stop the worker at any time):
 *  1. Toolbar click / shortcut / context menu → toggle the overlay in that tab.
 *     These gestures grant `activeTab`, which gives temporary access to the tab.
 *  2. While the overlay is open, a session rule scoped to *that tab's sub-frames*
 *     removes X-Frame-Options / CSP (so the page can render inside the device)
 *     and sends the selected device's User-Agent, so servers return the layout
 *     they'd send a real phone. Nothing outside the overlay's frames is touched.
 *  3. The in-frame helper is a static content script (see the manifest). It
 *     returns immediately on every page except EveryScreen's preview frames.
 *  4. Captures the visible tab for screenshots.
 */
import { cspAllowsOwnFrames } from "../lib/csp";
import type { BackgroundRequest, BackgroundResponse } from "../lib/protocol";

const HOST_ORIGINS = ["http://*/*", "https://*/*"];
const OVERLAY_URL = chrome.runtime.getURL("overlay.html");

/* ───────────────────────── toggling the overlay ───────────────────────── */

const injectable = (url?: string) => !!url && /^https?:\/\//.test(url) && !/^https:\/\/chromewebstore\.google\.com|^https:\/\/chrome\.google\.com\/webstore/.test(url);

async function flash(tabId: number, text: string, title: string) {
  await chrome.action.setBadgeBackgroundColor({ tabId, color: "#d4183d" });
  await chrome.action.setBadgeText({ tabId, text });
  await chrome.action.setTitle({ tabId, title });
  setTimeout(() => {
    void chrome.action.setBadgeText({ tabId, text: "" });
    void chrome.action.setTitle({ tabId, title: "EveryScreen: preview this page on other devices" });
  }, 4000);
}

async function toggleOverlay(tab: chrome.tabs.Tab | undefined) {
  if (!tab?.id) return;
  // Don't gate on tab.url: without the "tabs" permission Chrome may leave it
  // empty. Just try; Chrome refuses on pages extensions can't touch.
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["ui.js"] });
  } catch {
    if (tab.url && injectable(tab.url)) {
      await flash(tab.id, "!", "EveryScreen can't run on this page");
      return;
    }
    // Browser pages (chrome://, the Web Store, PDFs, the new tab page) can't be
    // scripted. Offer the standalone preview, where any URL can be typed in.
    await chrome.tabs.create({ url: OVERLAY_URL + "?standalone=1", index: tab.index + 1 });
  }
}

chrome.action.onClicked.addListener((tab) => void toggleOverlay(tab));

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "toggle-overlay") void toggleOverlay(tab);
});

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "es-toggle", title: "Preview this page on other devices", contexts: ["page"], documentUrlPatterns: HOST_ORIGINS });
  });
  await chrome.action.setTitle({ title: "EveryScreen: preview this page on other devices" });
  // Remove helpers registered at runtime by earlier builds (now declared in the manifest).
  const old = await chrome.scripting.getRegisteredContentScripts();
  if (old.length) await chrome.scripting.unregisterContentScripts({ ids: old.map((c) => c.id) });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "es-toggle") void toggleOverlay(tab);
});

/* ───────────────────────── frame header rule ───────────────────────── */

/*
 * Session rules, per tab, found by the tab they're for (condition.tabIds), never
 * by a number worked out from the tab id: Chrome's tab ids can be over two
 * billion, close to the largest rule id allowed. Each rule just takes the next
 * free id. Changes go through one queue so two at once can't pick the same id.
 *
 *  - "frame": sub-frames of the tab. Removes the headers that stop a page being
 *    shown in a frame and sends the device's user agent. The page itself is never
 *    affected by this one.
 *  - "page": the tab's top page. Only for sites (github.com, for one) whose own
 *    CSP forbids frames from the site itself, which blocks every device with
 *    "This content is blocked". Drops that page's CSP while EveryScreen is on.
 */
type RuleKind = "frame" | "page";
const DNR = chrome.declarativeNetRequest;
const kindOf = (r: chrome.declarativeNetRequest.Rule): RuleKind | null =>
  r.condition.resourceTypes?.includes(DNR.ResourceType.SUB_FRAME) ? "frame" : r.condition.resourceTypes?.includes(DNR.ResourceType.MAIN_FRAME) ? "page" : null;

let ruleQueue: Promise<unknown> = Promise.resolve();
function setTabRule(tabId: number, kind: RuleKind | "all", rule: Omit<chrome.declarativeNetRequest.Rule, "id"> | null): Promise<void> {
  const run = async () => {
    const rules = await DNR.getSessionRules();
    const mine = rules.filter((r) => r.condition.tabIds?.includes(tabId) && (kind === "all" || kindOf(r) === kind));
    const removeRuleIds = mine.map((r) => r.id);
    const used = new Set(rules.map((r) => r.id));
    let id = 1;
    while (used.has(id)) id++;
    if (!rule && !removeRuleIds.length) return;
    await DNR.updateSessionRules({ removeRuleIds, addRules: rule ? [{ ...rule, id }] : [] });
  };
  const next = ruleQueue.then(run, run);
  ruleQueue = next.catch(() => {});
  return next;
}

async function updateFrameRule(tabId: number, ua: { userAgent: string; mobile: boolean; platform: string } | null) {
  const H = DNR.HeaderOperation;
  const requestHeaders: chrome.declarativeNetRequest.ModifyHeaderInfo[] = ua
    ? [
        { header: "user-agent", operation: H.SET, value: ua.userAgent },
        { header: "sec-ch-ua-mobile", operation: H.SET, value: ua.mobile ? "?1" : "?0" },
        { header: "sec-ch-ua-platform", operation: H.SET, value: `"${ua.platform}"` },
      ]
    : [];
  await setTabRule(tabId, "frame", {
    priority: 1,
    action: {
      type: DNR.RuleActionType.MODIFY_HEADERS,
      responseHeaders: [
        { header: "x-frame-options", operation: H.REMOVE },
        { header: "content-security-policy", operation: H.REMOVE },
      ],
      ...(requestHeaders.length ? { requestHeaders } : {}),
    },
    condition: { tabIds: [tabId], resourceTypes: [DNR.ResourceType.SUB_FRAME] },
  });
}

async function updatePageRule(tabId: number) {
  await setTabRule(tabId, "page", {
    priority: 1,
    action: { type: DNR.RuleActionType.MODIFY_HEADERS, responseHeaders: [{ header: "content-security-policy", operation: DNR.HeaderOperation.REMOVE }] },
    condition: { tabIds: [tabId], resourceTypes: [DNR.ResourceType.MAIN_FRAME] },
  });
}

/** Removes every rule EveryScreen has for this tab. */
async function removeFrameRule(tabId: number) {
  await setTabRule(tabId, "all", null);
}

/* ───────────────────────── staying on across pages ───────────────────────── */

/*
 * Once EveryScreen is on in a tab it stays on (like a mode) until the person
 * presses ×: typing a new address or following a link re-opens it on the new
 * page with the same devices. State lives in session storage, keyed by tab,
 * because the worker can stop between events. The frame rule exists exactly
 * while the tab is on.
 */
type UaHeader = { userAgent: string; mobile: boolean; platform: string } | null;
const onKey = (tabId: number) => `on:${tabId}`;

type OnState = { ua: UaHeader; frames?: boolean; framesAt?: number };

async function getOn(tabId: number): Promise<OnState | undefined> {
  return (await chrome.storage.session.get(onKey(tabId)))[onKey(tabId)] as OnState | undefined;
}
async function setOn(tabId: number, ua: UaHeader) {
  const prev = await getOn(tabId);
  await chrome.storage.session.set({ [onKey(tabId)]: { ...prev, ua } });
  await updateFrameRule(tabId, ua);
}

/**
 * The page blocks the device frames (its own CSP). Lifts that for this tab and
 * loads `href` (the page that was blocked, if it's on this site) or reloads.
 * It can happen again later in the same tab (a page restored from the back/forward
 * cache, or one Chrome loaded ahead of time, still has its CSP), so it may run
 * again, just never twice within a few seconds (a <meta> CSP can't be lifted).
 */
async function allowFrames(tabId: number, pageUrl: string | undefined, href: string | undefined): Promise<boolean> {
  const on = await getOn(tabId);
  if (!on) return false;
  if (on.frames && on.framesAt && Date.now() - on.framesAt < 6000) return false;
  await chrome.storage.session.set({ [onKey(tabId)]: { ...on, frames: true, framesAt: Date.now() } });
  await updatePageRule(tabId);
  let target: string | undefined;
  try {
    if (href && pageUrl && /^https?:$/.test(new URL(href).protocol) && new URL(href).origin === new URL(pageUrl).origin) target = href;
  } catch {
    /* not a URL */
  }
  if (target && target !== pageUrl) await chrome.tabs.update(tabId, { url: target });
  else await chrome.tabs.reload(tabId, { bypassCache: true });
  return true;
}

/**
 * When EveryScreen turns on, look at the page's CSP once (headers only, no
 * cookies). If it doesn't allow frames from its own site, set the tab up before
 * any device gets blocked, rather than after the first click inside one.
 */
async function precheckFrames(tabId: number, pageUrl: string | undefined) {
  if (!pageUrl || !/^https?:\/\//.test(pageUrl)) return;
  const on = await getOn(tabId);
  if (!on || on.frames) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(pageUrl, { credentials: "omit", cache: "no-store", signal: ctrl.signal });
    const csp = res.headers.get("content-security-policy");
    ctrl.abort(); // only the headers were needed
    if (!cspAllowsOwnFrames(csp, res.url || pageUrl)) await allowFrames(tabId, pageUrl, pageUrl);
  } catch {
    /* offline or blocked: the in-page check still catches it */
  } finally {
    clearTimeout(timer);
  }
}
async function setOff(tabId: number) {
  await chrome.storage.session.remove(onKey(tabId));
  await removeFrameRule(tabId);
}

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  // Only the top page finishing a load matters; device frames don't affect this.
  if (info.status !== "complete" || !tab.url || !/^https?:\/\//.test(tab.url)) return;
  const on = await getOn(tabId);
  if (!on) return;
  await updateFrameRule(tabId, on.ua);
  if (on.frames) await updatePageRule(tabId);
  try {
    // "ensure" mode: open if missing, never toggle an open one closed.
    await chrome.scripting.executeScript({ target: { tabId }, func: () => ((window as Window & { __everyscreenEnsure?: boolean }).__everyscreenEnsure = true) });
    await chrome.scripting.executeScript({ target: { tabId }, files: ["ui.js"] });
  } catch {
    /* a page Chrome doesn't let extensions run on */
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await setOff(tabId);
});

/* ───────────────────────── messages from the overlay ───────────────────────── */

/** Stylesheet text for a preview frame (see agent.ts). Public CSS only, no cookies sent. */
async function fetchCss(url: string): Promise<BackgroundResponse> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { ok: false, error: "Bad URL" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "Bad URL" };
  const res = await fetch(u.href, { credentials: "omit", cache: "force-cache" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !/css|text\/plain/.test(type)) return { ok: false, error: `Not a stylesheet (${res.status})` };
  const text = await res.text();
  if (text.length > 4_000_000) return { ok: false, error: "Too large" };
  return { ok: true, text };
}

/* ───────────────────────── recording ───────────────────────── */

const OFFSCREEN_URL = "offscreen.html";

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (contexts.length) return;
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: "Records the EveryScreen preview the person started recording.",
  });
}

const toOffscreen = <T,>(msg: object) => chrome.runtime.sendMessage({ target: "offscreen", ...msg }) as Promise<T>;

async function openWindow(path: string, width: number, height: number) {
  await chrome.windows.create({ url: chrome.runtime.getURL(path), type: "popup", width, height, focused: true });
}

async function handleRecording(msg: BackgroundRequest, tabId: number): Promise<BackgroundResponse> {
  switch (msg.type) {
    case "rec-start": {
      // No share picker: the person invoked EveryScreen on this tab, so Chrome lets us capture it.
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
      await ensureOffscreen();
      const res = await toOffscreen<BackgroundResponse & { error?: string }>({ type: "start", streamId, crop: msg.crop, fps: msg.fps, pageSound: msg.pageSound, mic: false, name: msg.name });
      if (res.ok && msg.mic) {
        const a = await toOffscreen<BackgroundResponse>({ type: "audio", pageSound: msg.pageSound, mic: true });
        if (!a.ok && a.error === "mic-permission") await openWindow("mic.html", 420, 340);
      }
      return res;
    }
    case "rec-audio": {
      const res = await toOffscreen<BackgroundResponse>({ type: "audio", pageSound: msg.pageSound, mic: msg.mic });
      if (!res.ok && res.error === "mic-permission") await openWindow("mic.html", 420, 340);
      return res;
    }
    case "rec-crop":
      return toOffscreen({ type: "crop", crop: msg.crop });
    case "rec-control": {
      const res = await toOffscreen<BackgroundResponse>({ type: msg.action });
      // The overlay shows the save pop-up itself (preview, MP4, WebM, GIF), right over the page.
      if (msg.action === "stop" || msg.action === "discard") await chrome.offscreen.closeDocument().catch(() => {});
      return res;
    }
  }
  return { ok: false, error: "Unknown" };
}

async function handle(msg: BackgroundRequest, sender: chrome.runtime.MessageSender): Promise<BackgroundResponse> {
  const tabId = sender.tab?.id;
  if (msg.type === "fetch-css") {
    if (sender.id !== chrome.runtime.id || tabId === undefined) return { ok: false, error: "Not allowed" };
    return fetchCss(msg.url);
  }
  // Only EveryScreen itself: its UI running in a tab's top frame, or its own page.
  const fromUi = sender.id === chrome.runtime.id && tabId !== undefined && (sender.frameId === 0 || !!sender.url?.startsWith(OVERLAY_URL));
  if (!fromUi || tabId === undefined) return { ok: false, error: "Only EveryScreen can send this." };
  switch (msg.type) {
    case "register":
    case "set-ua":
      // The standalone page is its own tab: give it the rule, but there's nothing to re-open.
      if (sender.url?.startsWith(OVERLAY_URL)) await updateFrameRule(tabId, msg.ua);
      else {
        await setOn(tabId, msg.ua);
        if (msg.type === "register") void precheckFrames(tabId, sender.tab?.url);
      }
      return { ok: true };
    case "allow-frames":
      if (sender.url?.startsWith(OVERLAY_URL)) return { ok: false, error: "Not a page." };
      return (await allowFrames(tabId, sender.tab?.url, msg.href)) ? { ok: true } : { ok: false, error: "The page can't be changed to allow frames." };
    case "unregister":
      await setOff(tabId);
      return { ok: true };
    case "rec-start":
    case "rec-audio":
    case "rec-crop":
    case "rec-control":
      return handleRecording(msg, tabId);
    case "capture-visible": {
      const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab!.windowId, { format: "png" });
      return { ok: true, dataUrl };
    }
  }
}

const KNOWN = new Set(["register", "set-ua", "unregister", "allow-frames", "capture-visible", "fetch-css", "rec-start", "rec-audio", "rec-crop", "rec-control"]);

chrome.runtime.onMessage.addListener((msg: BackgroundRequest, sender, sendResponse) => {
  if (!msg || typeof msg !== "object" || !KNOWN.has((msg as { type?: string }).type ?? "")) return false;
  (async () => {
    try {
      sendResponse(await handle(msg, sender));
    } catch (e) {
      sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  })();
  return true;
});
