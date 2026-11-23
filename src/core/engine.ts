/**
 * Preview engine: owns the link between the workspace and every preview frame.
 *
 * Frames register their <iframe> element here. Messages from in-frame agents are
 * accepted only when they come from the registered frame's own window, then
 * routed: navigation updates and (optionally) syncs other frames, scroll and
 * click events are mirrored, and request/response pairs (measure, scroll for
 * full-page capture) resolve pending promises.
 */
import { SESSION_KEY, type AgentToWorkspace, type WorkspaceToAgent } from "@/lib/protocol";
import { useRuntime } from "@/store/runtime";
import { useWorkspace } from "@/store/workspace";
import { findDevice } from "@/devices/library";
import { isInPage, uiActiveElement } from "@/lib/root";

const frameEls = new Map<string, HTMLIFrameElement>();
const pending = new Map<string, (msg: AgentToWorkspace) => void>();
/** Frames we navigated because of sync; their next nav report must not re-propagate. */
const following = new Map<string, number>();

type Body = WorkspaceToAgent extends infer T ? (T extends unknown ? Omit<T, "__es" | "k"> : never) : never;
/** Requests carry a reqId that `request()` fills in. */
type RequestBody = Body extends infer T ? (T extends { reqId: string } ? Omit<T, "reqId"> : never) : never;

export function registerFrame(id: string, el: HTMLIFrameElement | null) {
  if (el) frameEls.set(id, el);
  else frameEls.delete(id);
}

export function markFollowing(id: string) {
  following.set(id, Date.now());
}

export function getFrameElement(id: string) {
  return frameEls.get(id) ?? null;
}

export function postTo(id: string, body: Body) {
  frameEls.get(id)?.contentWindow?.postMessage({ __es: 1, k: SESSION_KEY, ...body }, "*");
}

function others(id: string) {
  return useWorkspace.getState().instances.filter((i) => i.id !== id).map((i) => i.id);
}

function sendConfig(id: string) {
  const ws = useWorkspace.getState();
  const s = ws.settings;
  const inst = ws.instances.find((i) => i.id === id);
  const touch = !!(inst && findDevice(inst.deviceId, ws.customDevices)?.touch);
  postTo(id, { type: "config", scroll: s.syncScroll, touchCursor: touch && s.touchCursor, dragScroll: touch && s.dragScroll });
}

export function broadcastConfig() {
  for (const id of frameEls.keys()) sendConfig(id);
}

/** Navigates a single frame. Same URL → forced reload so the click always does something. */
export function navigateFrame(id: string, url: string) {
  // Our own navigations (including redirects they cause) must not re-propagate.
  markFollowing(id);
  const rt = useRuntime.getState();
  const f = rt.frames[id];
  if (!f) return rt.ensureFrame(id, url);
  // Always a fresh <iframe>: changing `src` on an existing frame from the
  // extension's isolated world doesn't navigate it in Chrome.
  rt.setFrame(id, { src: url, nonce: f.nonce + 1, href: url, loading: true, connected: false });
}

export function navigateAll(url: string) {
  useWorkspace.getState().setUrl(url);
  for (const inst of useWorkspace.getState().instances) navigateFrame(inst.id, url);
}

/** Reloads frames in place (keeps the page they navigated to). */
export function reload(ids?: string[]) {
  const rt = useRuntime.getState();
  const targets = ids ?? useWorkspace.getState().instances.map((i) => i.id);
  for (const id of targets) {
    const f = rt.frames[id];
    if (!f) continue;
    markFollowing(id);
    if (f.connected) {
      postTo(id, { type: "reload" });
      rt.setFrame(id, { loading: true, connected: false });
    } else {
      // No agent: re-create the iframe at the last known URL.
      rt.setFrame(id, { src: f.href || f.src, nonce: f.nonce + 1, loading: true });
    }
  }
}

export function goHistory(delta: number, ids?: string[]) {
  const ws = useWorkspace.getState();
  const targets = ids ?? (ws.settings.syncNavigation ? ws.instances.map((i) => i.id) : ws.selectedId ? [ws.selectedId] : []);
  for (const id of targets) {
    if (ws.settings.syncNavigation) following.set(id, Date.now());
    postTo(id, { type: "history", delta });
  }
}

let reqCounter = 0;
export function request<T extends AgentToWorkspace["type"]>(id: string, body: RequestBody, timeout = 4000): Promise<Extract<AgentToWorkspace, { type: T }>> {
  const reqId = `r${++reqCounter}`;
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(reqId);
      reject(new Error("The page didn't respond. It may still be loading."));
    }, timeout);
    pending.set(reqId, (msg) => {
      window.clearTimeout(timer);
      resolve(msg as Extract<AgentToWorkspace, { type: T }>);
    });
    postTo(id, { ...body, reqId } as Body);
  });
}

/** Keeps the tab's address bar on the page the device shows (same site only, no reload). */
function followInAddressBar(href: string) {
  if (!isInPage() || href === window.location.href) return;
  try {
    if (new URL(href).origin === window.location.origin) history.replaceState(history.state, "", href);
  } catch {
    /* not a URL the page can show */
  }
}

function onMessage(e: MessageEvent) {
  const msg = e.data as AgentToWorkspace;
  if (!msg || msg.__es !== 1 || typeof msg.id !== "string") return;
  const el = frameEls.get(msg.id);
  if (!el || e.source !== el.contentWindow) return;

  const rt = useRuntime.getState();
  const ws = useWorkspace.getState();
  const s = ws.settings;

  switch (msg.type) {
    case "hello":
      rt.setFrame(msg.id, { connected: true, href: msg.href, title: msg.title });
      sendConfig(msg.id);
      break;
    case "nav": {
      const prev = rt.frames[msg.id]?.href;
      rt.setFrame(msg.id, { href: msg.href, title: msg.title });
      if (ws.selectedId === msg.id || ws.instances.length === 1) {
        ws.setUrl(msg.href);
        followInAddressBar(msg.href);
      }
      const followedAt = following.get(msg.id);
      if (followedAt && Date.now() - followedAt < 4000) {
        following.delete(msg.id);
        break;
      }
      if (s.syncNavigation && prev !== msg.href) {
        ws.setUrl(msg.href);
        for (const other of others(msg.id)) {
          const f = useRuntime.getState().frames[other];
          if (!f || f.href === msg.href) continue;
          following.set(other, Date.now());
          navigateFrame(other, msg.href);
        }
      }
      break;
    }
    case "leave":
      if (isInPage()) window.location.href = msg.href; // EveryScreen stays on and re-opens there
      else navigateAll(msg.href);
      break;
    case "scroll":
      if (!s.syncScroll) break;
      for (const other of others(msg.id)) postTo(other, { type: "scroll-to", rx: msg.rx, ry: msg.ry });
      break;
    case "metrics":
    case "scrolled":
      pending.get(msg.reqId)?.(msg);
      pending.delete(msg.reqId);
      break;
  }
}

let started = false;
export function startEngine() {
  if (started) return;
  started = true;
  window.addEventListener("message", onMessage);
  // Clicks inside a cross-origin iframe never reach this document. When focus
  // moves into one of our frames (and between frames, which fires no event
  // here) we pick that device. The poll only runs while a frame has focus.
  let poll = 0;
  const syncSelection = () => {
    const active = uiActiveElement();
    if (!(active instanceof HTMLIFrameElement)) return;
    for (const [id, el] of frameEls) if (el === active && useWorkspace.getState().selectedId !== id) useWorkspace.getState().select(id);
  };
  window.addEventListener("blur", () => {
    window.setTimeout(syncSelection, 0);
    window.clearInterval(poll);
    poll = window.setInterval(syncSelection, 300);
  });
  window.addEventListener("focus", () => window.clearInterval(poll));
  // Re-send sync preferences whenever they change.
  useWorkspace.subscribe((state, prev) => {
    const a = state.settings;
    const b = prev.settings;
    if (a.syncScroll !== b.syncScroll || a.touchCursor !== b.touchCursor || a.dragScroll !== b.dragScroll) broadcastConfig();
  });
}
