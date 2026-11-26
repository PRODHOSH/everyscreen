/**
 * User-facing commands shared by buttons, menus and keyboard shortcuts.
 * Each one reports success or failure through a toast, never silently.
 */
import { toast } from "sonner";
import { sendToBackground } from "@/lib/env";
import type { BackgroundResponse } from "@/lib/protocol";
import { findDevice } from "@/devices/library";
import { deviceState, viewportFor } from "@/devices/schema";
import { urlSlug } from "@/lib/url";
import { useRuntime } from "@/store/runtime";
import { useWorkspace, type Instance } from "@/store/workspace";
import { captureElement, captureFullPage, snapshotElement } from "./capture";
import { downloadBlob, timestamp, copyText } from "./download";
import { elements } from "./elements";
import { startRecording, type ActiveRecording } from "./recorder";

const ext = (fmt: string) => (fmt === "jpeg" ? "jpg" : fmt);

function describe(inst: Instance) {
  const ws = useWorkspace.getState();
  const device = deviceState(findDevice(inst.deviceId, ws.customDevices)!, !!inst.folded);
  const size = viewportFor(device, inst.orientation);
  return { device, size };
}

function fileBase(inst: Instance) {
  const { device, size } = describe(inst);
  const href = useRuntime.getState().frames[inst.id]?.href ?? useWorkspace.getState().url;
  return `everyscreen-${urlSlug(href)}-${device.id}-${size.width}x${size.height}-${timestamp()}`;
}

function errorMessage(e: unknown) {
  if (e instanceof DOMException && e.name === "NotAllowedError") return "Capture was cancelled.";
  return e instanceof Error ? e.message : String(e);
}

export async function screenshot(instanceId: string, opts: { download?: boolean; format?: "png" | "jpeg" | "webp"; copy?: boolean } = {}) {
  const ws = useWorkspace.getState();
  const inst = ws.instances.find((i) => i.id === instanceId);
  if (!inst) return;
  const s = ws.settings;
  const withFrame = s.screenshotIncludeFrame && s.showFrames;
  const el = withFrame ? elements.device(instanceId) : elements.screen(instanceId);
  if (!el) return;
  const { device } = describe(inst);
  // Screen-only shots keep the screen's rounded corners (transparent in PNG).
  const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
  const radiusCss = withFrame ? 0 : parseFloat(getComputedStyle(el).borderRadius) || 0;
  try {
    const format = opts.copy ? "png" : (opts.format ?? s.screenshotFormat);
    const shot = await captureElement(el, { format, quality: s.jpegQuality, radius: radiusCss * scale });
    if (opts.copy) {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": shot.blob })]);
      toast.success("Screenshot copied", { description: "Paste it anywhere." });
      return;
    }
    const name = `${fileBase(inst)}.${ext(format)}`;
    if (opts.download !== false) downloadBlob(shot.blob, name);
    toast.success(`Saved ${device.name} screenshot`, { description: `${shot.width} × ${shot.height} px` });
  } catch (e) {
    toast.error("Screenshot failed", { description: errorMessage(e) });
  }
}

export async function screenshotAll() {
  const ids = useWorkspace.getState().instances.map((i) => i.id);
  if (!ids.length) return toast.info("Add a device first.");
  useRuntime.getState().setBusy(`Capturing ${ids.length} devices…`);
  try {
    for (const id of ids) await screenshot(id);
  } finally {
    useRuntime.getState().setBusy(null);
  }
}

export async function fullPageScreenshot(instanceId: string) {
  const ws = useWorkspace.getState();
  const rt = useRuntime.getState();
  const inst = ws.instances.find((i) => i.id === instanceId);
  const el = elements.screen(instanceId);
  if (!inst || !el) return;
  if (!rt.frames[instanceId]?.connected) {
    return toast.error("Full-page capture isn't available for this page", { description: "The page is on another site. Allow site access in Settings → Privacy, then try again." });
  }
  const { device } = describe(inst);
  const s = ws.settings;
  const id = toast.loading(`Capturing full page on ${device.name}…`);
  rt.setBusy("Capturing full page…");
  try {
    const shot = await captureFullPage(instanceId, el, { format: s.screenshotFormat, quality: s.jpegQuality }, (p) =>
      toast.loading(`Capturing full page on ${device.name}… ${Math.round(p * 100)}%`, { id }),
    );
    downloadBlob(shot.blob, `${fileBase(inst)}-full.${ext(s.screenshotFormat)}`);
    toast.success("Full-page screenshot saved", {
      id,
      description: shot.truncated ? `Very long page: cut at ${shot.height} px.` : `${shot.width} × ${shot.height} px`,
    });
  } catch (e) {
    toast.error("Full-page capture failed", { id, description: errorMessage(e) });
  } finally {
    rt.setBusy(null);
  }
}

let active: ActiveRecording | null = null;
let cropTimer = 0;

const recTarget = (target: string) => (target === "canvas" ? elements.canvas() : elements.device(target));
const cropOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, vw: window.innerWidth };
};

/** Starts recording right away: the selected device, cropped, with page sound. */
export async function toggleRecording(target: string) {
  const rt = useRuntime.getState();
  if (rt.recording) return stopRecording();
  const ws = useWorkspace.getState();
  const el = recTarget(target);
  if (!el) return;
  const inst = ws.instances.find((i) => i.id === target);
  const name = inst ? fileBase(inst) : `everyscreen-${urlSlug(ws.url)}-${timestamp()}`;
  // Nothing of EveryScreen's may sit over the device while it's filmed.
  ws.setPanel(null);
  toast.dismiss();
  try {
    const res = await sendToBackground<BackgroundResponse>({ type: "rec-start", crop: cropOf(el), fps: ws.settings.recordingFps, pageSound: true, mic: false, name });
    if (!res.ok) throw new Error(res.error);
    rt.setRecording({ target, startedAt: Date.now(), pausedFor: 0, pausedAt: null, pageSound: true, mic: false, mode: "tab" });
    // Keep the crop on the device if the layout moves (window resized, panel opened…).
    let last = JSON.stringify(cropOf(el));
    cropTimer = window.setInterval(() => {
      const now = recTarget(target);
      if (!now) return;
      const c = JSON.stringify(cropOf(now));
      if (c !== last) {
        last = c;
        void sendToBackground({ type: "rec-crop", crop: cropOf(now) }).catch(() => {});
      }
    }, 500);
  } catch {
    // Chrome only allows silent tab capture right after the toolbar click. Otherwise, ask with the share picker.
    try {
      active = await startRecording(el, { codec: ws.settings.recordingCodec, fps: ws.settings.recordingFps, onEnded: () => void stopRecording() });
      rt.setRecording({ target, startedAt: Date.now(), pausedFor: 0, pausedAt: null, pageSound: false, mic: false, mode: "display" });
      if (!active.cropped) toast.info("Recording the whole tab", { description: "Pick “This tab” in the share dialog to crop the video to the device." });
    } catch (e) {
      active = null;
      toast.error("Recording didn't start", { description: errorMessage(e) });
    }
  }
}

export async function pauseRecording(paused: boolean) {
  const rt = useRuntime.getState();
  const r = rt.recording;
  if (!r || r.mode !== "tab") return;
  await sendToBackground({ type: "rec-control", action: paused ? "pause" : "resume" });
  rt.setRecording(paused ? { ...r, pausedAt: Date.now() } : { ...r, pausedAt: null, pausedFor: r.pausedFor + (r.pausedAt ? Date.now() - r.pausedAt : 0) });
}

export async function setRecordingAudio(pageSound: boolean, mic: boolean) {
  const rt = useRuntime.getState();
  const r = rt.recording;
  if (!r || r.mode !== "tab") return;
  const res = await sendToBackground<BackgroundResponse>({ type: "rec-audio", pageSound, mic });
  if (!res.ok && res.error === "mic-permission") {
    toast.info("Allow the microphone", { description: "A small window opened. Allow the mic there, then turn it on again." });
    rt.setRecording({ ...r, pageSound });
    return;
  }
  rt.setRecording({ ...r, pageSound, mic });
}

export async function stopRecording(discard = false) {
  const rt = useRuntime.getState();
  const info = rt.recording;
  window.clearInterval(cropTimer);
  rt.setRecording(null);
  if (!info) return;
  if (info.mode === "tab") {
    const res = await sendToBackground<BackgroundResponse>({ type: "rec-control", action: discard ? "discard" : "stop" }).catch(() => null);
    // Saved recordings open in a pop-up over the page: preview, MP4, WebM, GIF.
    if (!discard && res?.ok && res.id) useRuntime.getState().setRecordingResult(res.id);
    else if (!discard) toast.error("The recording couldn't be saved", { description: res && !res.ok ? res.error : undefined });
    return;
  }
  const rec = active;
  active = null;
  if (!rec) return;
  const blob = await rec.stop();
  if (discard || !blob.size) return;
  const ws = useWorkspace.getState();
  const inst = ws.instances.find((i) => i.id === info.target);
  downloadBlob(blob, `${inst ? fileBase(inst) : `everyscreen-${urlSlug(ws.url)}-${timestamp()}`}.webm`);
  toast.success("Recording saved", { description: "WebM video in your Downloads." });
}

export async function copyDimensions(instanceId: string) {
  const inst = useWorkspace.getState().instances.find((i) => i.id === instanceId);
  if (!inst) return;
  const { device, size } = describe(inst);
  await copyText(`${size.width}×${size.height} @${device.devicePixelRatio}x`);
  toast.success("Copied viewport size", { description: `${size.width}×${size.height} @${device.devicePixelRatio}x` });
}

export async function copyConfig(instanceId: string) {
  const inst = useWorkspace.getState().instances.find((i) => i.id === instanceId);
  if (!inst) return;
  const { device } = describe(inst);
  const config = { ...device };
  delete (config as { custom?: boolean }).custom;
  await copyText(JSON.stringify(config, null, 2));
  toast.success("Copied device config", { description: "Paste it into Import in the custom device builder." });
}

const sleepMs = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Keep in step with the es-fold-* animations in styles.css. */
export const FOLD_MS = { closing: 640, settle: 420, opening: 720 };

/** Decoded pictures stay referenced here so they paint on the first frame they're shown. */
const ready = new Map<string, HTMLImageElement>();

/** Waits (briefly) until a picture is ready to paint, so it never shows up a frame late. */
async function decoded(url: string | null | undefined) {
  if (!url || ready.has(url)) return;
  const img = new Image();
  img.src = url;
  await Promise.race([img.decode().catch(() => {}), sleepMs(120)]);
  ready.set(url, img);
  for (const key of ready.keys()) if (ready.size > 8) ready.delete(key);
}

/**
 * Once a phone is folded and its cover page has drawn, take a picture of it in
 * the background, so unfolding can start the moment you ask.
 */
function pictureCoverLater(instanceId: string) {
  window.setTimeout(async () => {
    const inst = useWorkspace.getState().instances.find((i) => i.id === instanceId);
    const rt = useRuntime.getState();
    if (!inst?.folded || rt.folding[instanceId]) return;
    const el = elements.device(instanceId);
    const shot = el ? await snapshotElement(el, 600) : null;
    if (!shot) return;
    await decoded(shot);
    const still = useWorkspace.getState().instances.find((i) => i.id === instanceId);
    if (still?.folded && !useRuntime.getState().folding[instanceId]) useRuntime.getState().setFoldShot(`${instanceId}:cover`, shot);
    else URL.revokeObjectURL(shot);
  }, 900);
}

const foldQueue = new Map<string, Promise<void>>();

/** Folds or unfolds a foldable: the device closes, swaps screens, and opens again. Presses queue up. */
export function toggleFold(instanceId: string): Promise<void> {
  const next = (foldQueue.get(instanceId) ?? Promise.resolve()).then(() => runFold(instanceId));
  foldQueue.set(instanceId, next);
  void next.finally(() => foldQueue.get(instanceId) === next && foldQueue.delete(instanceId));
  return next;
}

async function runFold(instanceId: string) {
  const ws = useWorkspace.getState();
  const rt = useRuntime.getState();
  const inst = ws.instances.find((i) => i.id === instanceId);
  const device = inst && findDevice(inst.deviceId, ws.customDevices);
  if (!inst || !device?.fold) return;
  const motion = !reducedMotion();
  if (!inst.folded) {
    // Fold: take a picture of the open screen so the swinging half shows the real page,
    // swing the right half over, then the cover screen comes into focus.
    if (motion) {
      const el = elements.device(instanceId);
      const shot = el ? await snapshotElement(el) : null;
      await decoded(shot);
      rt.setFoldShot(instanceId, shot);
      rt.setFoldShot(`${instanceId}:cover`, null);
      rt.setFolding(instanceId, "closing");
      await sleepMs(FOLD_MS.closing);
    }
    ws.setFolded(instanceId, true);
    if (motion) {
      rt.setFolding(instanceId, "settle");
      await sleepMs(FOLD_MS.settle);
      rt.setFolding(instanceId, null);
      pictureCoverLater(instanceId);
    }
  } else {
    // Unfold: starts at once. The half swings open showing the page slightly out of
    // focus, and it sharpens as the half lands flat. Pictures were taken earlier.
    ws.setFolded(instanceId, false);
    if (motion) {
      rt.setFolding(instanceId, "opening");
      await sleepMs(FOLD_MS.opening);
    }
  }
  rt.setFolding(instanceId, null);
}
