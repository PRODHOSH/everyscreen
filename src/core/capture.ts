/**
 * Screenshots.
 *
 * Inside the extension the background worker captures the visible tab and we
 * crop the device out of it. If that isn't allowed (site access not granted)
 * or we're running as a plain web page, we fall back to the browser's own
 * screen-share picker for this tab. Either way pixels never leave the machine.
 */
import { isExtension, sendToBackground } from "@/lib/env";
import type { BackgroundResponse } from "@/lib/protocol";
import { request, postTo } from "./engine";

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const frames = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

interface Grabber {
  grab(): Promise<ImageBitmap>;
  close(): void;
}

let lastTabCapture = 0;

async function tabCapture(): Promise<ImageBitmap> {
  // Chrome allows about two visible-tab captures per second.
  const wait = 550 - (Date.now() - lastTabCapture);
  if (wait > 0) await sleep(wait);
  lastTabCapture = Date.now();
  const res = await sendToBackground<BackgroundResponse>({ type: "capture-visible" });
  if (!res.ok || !res.dataUrl) throw new Error(res.ok ? "Capture failed." : res.error);
  const blob = await (await fetch(res.dataUrl)).blob();
  return createImageBitmap(blob);
}

async function displayMediaGrabber(): Promise<Grabber> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: "browser" },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
  } as DisplayMediaStreamOptions);
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  await sleep(250);
  return {
    async grab() {
      await frames();
      return createImageBitmap(video);
    },
    close() {
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    },
  };
}

async function createGrabber(): Promise<Grabber> {
  if (isExtension) {
    try {
      const first = await tabCapture();
      let primed: ImageBitmap | null = first;
      return {
        async grab() {
          if (primed) {
            const b = primed;
            primed = null;
            return b;
          }
          return tabCapture();
        },
        close() {},
      };
    } catch {
      /* fall through to screen share */
    }
  }
  return displayMediaGrabber();
}

export interface ShotOptions {
  format: "png" | "jpeg" | "webp";
  quality: number;
  /** Rounded clip for phone/tablet outlines, in on-screen px. */
  radius?: number;
}

function canvasToBlob(canvas: HTMLCanvasElement | OffscreenCanvas, opts: ShotOptions): Promise<Blob> {
  const type = opts.format === "jpeg" ? "image/jpeg" : opts.format === "webp" ? "image/webp" : "image/png";
  if (canvas instanceof OffscreenCanvas) return canvas.convertToBlob({ type, quality: opts.quality });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Encoding failed."))), type, opts.quality));
}

function assertVisible(rect: DOMRect) {
  const fits = rect.left >= -1 && rect.top >= -1 && rect.right <= window.innerWidth + 1 && rect.bottom <= window.innerHeight + 1;
  if (!fits) throw new Error("The device doesn't fit in the window. Zoom out (F to fit) and try again.");
}

/** Captures one element exactly as it appears on screen. */
export async function captureElement(el: HTMLElement, opts: ShotOptions): Promise<{ blob: Blob; width: number; height: number }> {
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  await frames();
  const grabber = await createGrabber();
  try {
    await frames();
    const rect = el.getBoundingClientRect();
    assertVisible(rect);
    const bmp = await grabber.grab();
    const ratio = bmp.width / window.innerWidth;
    const w = Math.round(rect.width * ratio);
    const h = Math.round(rect.height * ratio);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    if (opts.format === "jpeg") {
      // JPEG has no transparency: fill the corners with the stage colour.
      ctx.fillStyle = "#2b2b2d";
      ctx.fillRect(0, 0, w, h);
    }
    if (opts.radius) {
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, opts.radius * ratio);
      ctx.clip();
    }
    ctx.drawImage(bmp, rect.left * ratio, rect.top * ratio, w, h, 0, 0, w, h);
    bmp.close();
    return { blob: await canvasToBlob(canvas, opts), width: w, height: h };
  } finally {
    grabber.close();
  }
}

const MAX_CANVAS_HEIGHT = 16_000;

/**
 * Full-page screenshot: scrolls the page inside the frame one viewport at a
 * time and stitches the tiles. Needs the in-frame agent (site access). Sticky
 * headers appear once per tile, which is how scroll-and-stitch works anywhere.
 */
export async function captureFullPage(id: string, screenEl: HTMLElement, opts: ShotOptions, onProgress?: (p: number) => void) {
  screenEl.scrollIntoView({ block: "nearest", inline: "nearest" });
  await frames();
  const metrics = await request<"metrics">(id, { type: "measure" });
  const grabber = await createGrabber();
  postTo(id, { type: "capture-mode", on: true });
  try {
    const rect = screenEl.getBoundingClientRect();
    assertVisible(rect);
    const first = await grabber.grab();
    const ratio = first.width / window.innerWidth;
    const cssScale = rect.height / metrics.innerHeight;
    const w = Math.round(rect.width * ratio);
    const fullH = Math.round(metrics.scrollHeight * cssScale * ratio);
    const h = Math.min(fullH, MAX_CANVAS_HEIGHT);
    first.close();

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const tileH = Math.round(rect.height * ratio);

    for (let y = 0; y < metrics.scrollHeight; y += metrics.innerHeight) {
      const { scrollY } = await request<"scrolled">(id, { type: "scroll-abs", y });
      await sleep(180);
      const bmp = await grabber.grab();
      const destY = Math.round(scrollY * cssScale * ratio);
      ctx.drawImage(bmp, rect.left * ratio, rect.top * ratio, w, tileH, 0, destY, w, tileH);
      bmp.close();
      onProgress?.(Math.min(1, (y + metrics.innerHeight) / metrics.scrollHeight));
      if (destY + tileH >= h) break;
    }
    await request<"scrolled">(id, { type: "scroll-abs", y: metrics.scrollY });
    return { blob: await canvasToBlob(canvas, opts), width: w, height: h, truncated: fullH > h };
  } finally {
    postTo(id, { type: "capture-mode", on: false });
    grabber.close();
  }
}

/**
 * A quick picture of one element, used by the fold animation so the moving
 * half shows the real page. Null when the tab can't be captured right away.
 */
export async function snapshotElement(el: HTMLElement, timeoutMs = 280): Promise<string | null> {
  if (!isExtension || Date.now() - lastTabCapture < 550) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  let timedOut = false;
  const work = (async () => {
    const bmp = await tabCapture();
    const ratio = bmp.width / window.innerWidth;
    const w = Math.round(rect.width * ratio);
    const h = Math.round(rect.height * ratio);
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext("2d")!.drawImage(bmp, rect.left * ratio, rect.top * ratio, w, h, 0, 0, w, h);
    bmp.close();
    const url = URL.createObjectURL(await canvas.convertToBlob({ type: "image/jpeg", quality: 0.88 }));
    if (timedOut) URL.revokeObjectURL(url);
    return url;
  })().catch(() => null);
  return Promise.race([work, sleep(timeoutMs).then(() => ((timedOut = true), null))]);
}
