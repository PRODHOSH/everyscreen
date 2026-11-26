import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useRuntime } from "@/store/runtime";

/**
 * The finished recording, in a pop-up over the page: preview, Download MP4,
 * Download WebM, Make a GIF. It's the extension's own save page in a frame
 * (the video lives in the extension's storage, which the page can't read),
 * so nothing opens in a new window or tab.
 */
/** "chrome-extension://<id>", written out rather than via URL.origin (not every engine gives one for this scheme). */
const extOrigin = () => chrome.runtime.getURL("").replace(/\/$/, "");

export function RecordingResult() {
  const id = useRuntime((s) => s.recordingResult);
  const close = () => useRuntime.getState().setRecordingResult(null);
  // The save page deletes the recording from storage, then says "close".
  const requestClose = () => {
    frame.current?.contentWindow?.postMessage({ __esRec: "close-request" }, extOrigin());
    window.setTimeout(close, 800);
  };
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!id) return;
    const origin = extOrigin();
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return;
      if ((e.data as { __esRec?: string })?.__esRec === "close") close();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [id]);

  if (!id) return null;
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/55 p-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Your recording" onPointerDown={(e) => e.stopPropagation()}>
      <div className="relative h-[min(720px,92vh)] w-[min(920px,94vw)] overflow-hidden rounded-2xl border border-white/10 bg-[#1f1f21] shadow-2xl">
        <iframe ref={frame} title="Your recording" src={chrome.runtime.getURL(`recording.html?id=${encodeURIComponent(id)}&embed=1`)} className="block size-full border-0" allow="autoplay; fullscreen" />
        <button type="button" onClick={requestClose} aria-label="Close" className="absolute top-3.5 right-3.5 flex size-8 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
