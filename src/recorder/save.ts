import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { deleteRecording, getRecording } from "./db";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const video = $<HTMLVideoElement>("video");
const status = $("status");
const params = new URLSearchParams(location.search);
const id = params.get("id") ?? "";
// Shown in a pop-up over the page (see overlay/RecordingResult.tsx) rather than in its own window.
const embed = params.get("embed") === "1" && window.parent !== window;
if (embed) document.body.classList.add("embed");

/** Removes the recording from storage, then closes this window or the pop-up. */
async function finish() {
  await deleteRecording(id).catch(() => {});
  if (embed) window.parent.postMessage({ __esRec: "close" }, "*");
  else window.close();
}
if (embed) {
  window.addEventListener("message", (e) => {
    if (e.source === window.parent && (e.data as { __esRec?: string })?.__esRec === "close-request") void finish();
  });
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

/** Plays the recording into a canvas and encodes a looping GIF (max 720 px wide, 12 fps). */
async function makeGif(src: Blob, onProgress: (p: number) => void): Promise<Blob> {
  const v = document.createElement("video");
  v.muted = true;
  v.src = URL.createObjectURL(src);
  await new Promise((r) => (v.onloadedmetadata = r));
  // MediaRecorder files often report Infinity until seeked to the end.
  if (!Number.isFinite(v.duration)) {
    v.currentTime = 1e9;
    await new Promise((r) => (v.ontimeupdate = r));
    v.ontimeupdate = null;
  }
  const duration = Math.min(v.duration, 30);
  const scale = Math.min(1, 720 / v.videoWidth);
  const w = Math.round(v.videoWidth * scale);
  const h = Math.round(v.videoHeight * scale);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const fps = 12;
  const gif = GIFEncoder();
  for (let t = 0; t < duration; t += 1 / fps) {
    v.currentTime = t;
    await new Promise((r) => (v.onseeked = r));
    ctx.drawImage(v, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), w, h, { palette, delay: Math.round(1000 / fps), repeat: 0 });
    onProgress(t / duration);
    if (Math.round(t * fps) % 6 === 0) await new Promise((r) => setTimeout(r));
  }
  gif.finish();
  URL.revokeObjectURL(v.src);
  return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: "image/gif" });
}

(async () => {
  const rec = await getRecording(id);
  if (!rec) {
    $("title").textContent = "This recording is gone";
    status.textContent = "It was already saved or discarded.";
    document.querySelectorAll("button").forEach((b) => (b.disabled = true));
    return;
  }
  $("meta").textContent = `${fmt(rec.durationMs)} · ${rec.width}×${rec.height}`;
  video.src = URL.createObjectURL(rec.mp4 ?? rec.webm);
  const mp4 = $<HTMLButtonElement>("mp4");
  if (!rec.mp4) {
    mp4.disabled = true;
    mp4.title = "This version of Chrome can only record WebM.";
  }
  mp4.onclick = () => rec.mp4 && download(rec.mp4, `${rec.name}.mp4`);
  $("webm").onclick = () => download(rec.webm, `${rec.name}.webm`);
  $<HTMLButtonElement>("gif").onclick = async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    try {
      const gif = await makeGif(rec.webm, (p) => (status.textContent = `Making GIF… ${Math.round(p * 100)}%`));
      status.textContent = rec.durationMs > 30_000 ? "GIF saved (first 30 seconds)." : "GIF saved.";
      download(gif, `${rec.name}.gif`);
    } catch {
      status.textContent = "Couldn't make the GIF. Try the MP4 instead.";
    } finally {
      btn.disabled = false;
    }
  };
  $("discard").onclick = () => void finish();
  // Keep storage tidy: the recording is removed when this window closes.
  window.addEventListener("pagehide", () => void deleteRecording(id));
})();
