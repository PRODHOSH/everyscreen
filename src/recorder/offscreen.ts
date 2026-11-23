/**
 * Hidden recorder page. Captures the EveryScreen tab (no share picker, the
 * person already invoked the extension on it), crops every frame to the device
 * with zero-copy VideoFrame rects, mixes page sound and the microphone, and
 * records MP4 and WebM side by side so either can be saved without converting.
 */
import { putRecording } from "./db";

type Crop = { x: number; y: number; w: number; h: number; vw: number };
type StartMsg = { target: "offscreen"; type: "start"; streamId: string; crop: Crop; fps: number; pageSound: boolean; mic: boolean; name: string };
type ControlMsg = { target: "offscreen"; type: "pause" | "resume" | "stop" | "discard" } | { target: "offscreen"; type: "audio"; pageSound: boolean; mic: boolean } | { target: "offscreen"; type: "crop"; crop: Crop };

declare const MediaStreamTrackProcessor: { new (init: { track: MediaStreamTrack }): { readable: ReadableStream<VideoFrame> } };
declare const MediaStreamTrackGenerator: { new (init: { kind: "video" }): MediaStreamTrack & { writable: WritableStream<VideoFrame> } };

interface Session {
  tab: MediaStream;
  mic: MediaStream | null;
  ctx: AudioContext;
  tabGain: GainNode;
  micGain: GainNode;
  dest: MediaStreamAudioDestinationNode;
  recorders: Array<{ rec: MediaRecorder; chunks: Blob[]; type: "webm" | "mp4" }>;
  crop: Crop;
  size: { w: number; h: number };
  startedAt: number;
  pausedFor: number;
  pausedAt: number | null;
  name: string;
  abort: AbortController;
}

let session: Session | null = null;

const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);

function pick(types: string[]) {
  return types.find((t) => MediaRecorder.isTypeSupported(t));
}

async function start(msg: StartMsg) {
  if (session) throw new Error("Already recording.");
  const tab = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: msg.streamId } },
    video: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: msg.streamId, maxWidth: 3840, maxHeight: 2160, maxFrameRate: msg.fps } },
  } as unknown as MediaStreamConstraints);

  // Capturing a tab's audio silences it for the person; play it back so they still hear the page.
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  const tabGain = ctx.createGain();
  const micGain = ctx.createGain();
  if (tab.getAudioTracks().length) {
    const src = ctx.createMediaStreamSource(new MediaStream(tab.getAudioTracks()));
    src.connect(ctx.destination);
    src.connect(tabGain).connect(dest);
  }
  micGain.connect(dest);
  tabGain.gain.value = msg.pageSound ? 1 : 0;

  // Crop each frame to the device.
  const [videoTrack] = tab.getVideoTracks();
  const settings = videoTrack.getSettings();
  const processor = new MediaStreamTrackProcessor({ track: videoTrack });
  const generator = new MediaStreamTrackGenerator({ kind: "video" });
  const abort = new AbortController();
  const s: Session = {
    tab,
    mic: null,
    ctx,
    tabGain,
    micGain,
    dest,
    recorders: [],
    crop: msg.crop,
    size: { w: 0, h: 0 },
    startedAt: Date.now(),
    pausedFor: 0,
    pausedAt: null,
    name: msg.name,
    abort,
  };
  const scale = () => (settings.width ?? msg.crop.vw) / s.crop.vw;
  s.size = { w: even(msg.crop.w * scale()), h: even(msg.crop.h * scale()) };
  void processor.readable
    .pipeThrough(
      new TransformStream<VideoFrame, VideoFrame>({
        transform(frame, out) {
          const k = frame.displayWidth / s.crop.vw;
          const x = even(Math.max(0, Math.min(frame.displayWidth - s.size.w, s.crop.x * k)));
          const y = even(Math.max(0, Math.min(frame.displayHeight - s.size.h, s.crop.y * k)));
          try {
            out.enqueue(new VideoFrame(frame, { visibleRect: { x, y, width: Math.min(s.size.w, frame.displayWidth - x), height: Math.min(s.size.h, frame.displayHeight - y) } }));
          } catch {
            /* rect out of range for one frame (window resized): skip it */
          }
          frame.close();
        },
      }),
      { signal: abort.signal },
    )
    .pipeTo(generator.writable, { signal: abort.signal })
    .catch(() => {});

  const out = new MediaStream([generator, ...dest.stream.getAudioTracks()]);
  const kinds: Array<["webm" | "mp4", string | undefined]> = [
    ["webm", pick(["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"])],
    ["mp4", pick(["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4"])],
  ];
  for (const [type, mime] of kinds) {
    if (!mime) continue;
    const rec = new MediaRecorder(out, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
    const entry = { rec, chunks: [] as Blob[], type };
    rec.ondataavailable = (e) => e.data.size && entry.chunks.push(e.data);
    rec.start(1000);
    s.recorders.push(entry);
  }
  session = s;
  if (msg.mic) await setAudio(msg.pageSound, true);
  return { ok: true, width: s.size.w, height: s.size.h, mp4: s.recorders.some((r) => r.type === "mp4") };
}

async function setAudio(pageSound: boolean, mic: boolean) {
  const s = session;
  if (!s) return { ok: false, error: "Not recording." };
  s.tabGain.gain.value = pageSound ? 1 : 0;
  if (mic && !s.mic) {
    try {
      s.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      s.ctx.createMediaStreamSource(s.mic).connect(s.micGain);
    } catch {
      return { ok: false, error: "mic-permission" };
    }
  }
  s.micGain.gain.value = mic ? 1 : 0;
  return { ok: true };
}

function stopTracks(s: Session) {
  s.abort.abort();
  s.tab.getTracks().forEach((t) => t.stop());
  s.mic?.getTracks().forEach((t) => t.stop());
  void s.ctx.close();
}

async function stop(save: boolean) {
  const s = session;
  if (!s) return { ok: false, error: "Not recording." };
  session = null;
  const done = s.recorders.map(
    (r) =>
      new Promise<Blob>((resolve) => {
        r.rec.onstop = () => resolve(new Blob(r.chunks, { type: r.type === "mp4" ? "video/mp4" : "video/webm" }));
        if (r.rec.state !== "inactive") r.rec.stop();
        else resolve(new Blob(r.chunks));
      }),
  );
  const blobs = await Promise.all(done);
  stopTracks(s);
  if (!save) return { ok: true };
  const now = Date.now();
  const durationMs = now - s.startedAt - s.pausedFor - (s.pausedAt ? now - s.pausedAt : 0);
  const id = `rec-${now.toString(36)}`;
  const webm = blobs[s.recorders.findIndex((r) => r.type === "webm")];
  const mp4i = s.recorders.findIndex((r) => r.type === "mp4");
  await putRecording({ id, name: s.name, createdAt: now, durationMs, width: s.size.w, height: s.size.h, webm, mp4: mp4i >= 0 ? blobs[mp4i] : undefined });
  return { ok: true, id };
}

chrome.runtime.onMessage.addListener((msg: StartMsg | ControlMsg, _sender, sendResponse) => {
  if (msg?.target !== "offscreen") return false;
  (async () => {
    try {
      const s = session;
      switch (msg.type) {
        case "start":
          return sendResponse(await start(msg));
        case "pause":
          if (s && !s.pausedAt) {
            s.recorders.forEach((r) => r.rec.state === "recording" && r.rec.pause());
            s.pausedAt = Date.now();
          }
          return sendResponse({ ok: true });
        case "resume":
          if (s?.pausedAt) {
            s.recorders.forEach((r) => r.rec.state === "paused" && r.rec.resume());
            s.pausedFor += Date.now() - s.pausedAt;
            s.pausedAt = null;
          }
          return sendResponse({ ok: true });
        case "audio":
          return sendResponse(await setAudio(msg.pageSound, msg.mic));
        case "crop":
          if (s) s.crop = { ...msg.crop, w: s.crop.w, h: s.crop.h };
          return sendResponse({ ok: true });
        case "stop":
          return sendResponse(await stop(true));
        case "discard":
          return sendResponse(await stop(false));
      }
    } catch (e) {
      sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  })();
  return true;
});
