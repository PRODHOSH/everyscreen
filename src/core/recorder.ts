/**
 * Screen recording of a device (or the whole canvas) using the browser's tab
 * capture picker and Region Capture to crop to the element. Output is WebM.
 */
interface CropTargetCtor {
  fromElement(el: Element): Promise<unknown>;
}
type CroppableTrack = MediaStreamTrack & { cropTo?: (target: unknown) => Promise<void> };

export interface ActiveRecording {
  stop(): Promise<Blob>;
  cropped: boolean;
  mime: string;
}

export function pickMime(codec: "vp9" | "vp8"): string {
  const prefs = [`video/webm;codecs=${codec}`, "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return prefs.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "video/webm";
}

export async function startRecording(el: HTMLElement, opts: { codec: "vp9" | "vp8"; fps: number; onEnded: () => void }): Promise<ActiveRecording> {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Screen recording isn't supported in this browser.");
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: opts.fps, displaySurface: "browser" },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    surfaceSwitching: "exclude",
  } as DisplayMediaStreamOptions);
  const track = stream.getVideoTracks()[0] as CroppableTrack;

  let cropped = false;
  const CropTarget = (window as unknown as { CropTarget?: CropTargetCtor }).CropTarget;
  if (CropTarget && track.cropTo) {
    try {
      await track.cropTo(await CropTarget.fromElement(el));
      cropped = true;
    } catch {
      // The user picked a different tab or window; record it uncropped.
    }
  }

  const mime = pickMime(opts.codec);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  let resolveStop: (b: Blob) => void = () => {};
  const done = new Promise<Blob>((r) => (resolveStop = r));
  recorder.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    resolveStop(new Blob(chunks, { type: "video/webm" }));
  };
  track.addEventListener("ended", () => {
    if (recorder.state !== "inactive") recorder.stop();
    opts.onEnded();
  });
  recorder.start(1000);

  return {
    cropped,
    mime,
    stop() {
      if (recorder.state !== "inactive") recorder.stop();
      return done;
    },
  };
}
