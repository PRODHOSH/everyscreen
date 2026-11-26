import { create } from "zustand";

/** Live, per-session state that is never persisted. */
export interface FrameRuntime {
  /** URL we asked the iframe to load. Changing it navigates the frame. */
  src: string;
  /** Bumped to force a full reload of the iframe element. */
  nonce: number;
  /** Latest URL the in-frame helper reported (falls back to src). */
  href: string;
  title: string;
  loading: boolean;
  /** The helper is running in the current document. */
  connected: boolean;
}

export interface RecordingState {
  target: string;
  startedAt: number;
  /** Total time spent paused, and when the current pause began. */
  pausedFor: number;
  pausedAt: number | null;
  pageSound: boolean;
  mic: boolean;
  /** "tab": recorded by the extension. "display": the share-picker fallback. */
  mode: "tab" | "display";
}

/** closing/opening: the open phone with a half swinging. settle: the cover phone growing from the closed book and coming into focus. */
export type FoldPhase = "closing" | "opening" | "settle";

export interface RuntimeState {
  frames: Record<string, FrameRuntime>;
  recording: RecordingState | null;
  /** Fold animation phase per instance. */
  folding: Record<string, FoldPhase>;
  setFolding: (id: string, phase: FoldPhase | null) => void;
  /** Last picture of each foldable's open screen, shown on the swinging half. */
  foldShots: Record<string, string>;
  setFoldShot: (id: string, url: string | null) => void;
  /** A finished recording waiting in the save pop-up (its id in the extension's storage). */
  recordingResult: string | null;
  setRecordingResult: (id: string | null) => void;
  busy: string | null;
  setFrame: (id: string, patch: Partial<FrameRuntime>) => void;
  ensureFrame: (id: string, src: string) => void;
  dropFrame: (id: string) => void;
  setRecording: (r: RuntimeState["recording"]) => void;
  setBusy: (label: string | null) => void;
}

export const useRuntime = create<RuntimeState>()((set) => ({
  frames: {},
  recording: null,
  folding: {},
  setFolding: (id, phase) =>
    set((s) => {
      const folding = { ...s.folding };
      if (phase) folding[id] = phase;
      else delete folding[id];
      return { folding };
    }),
  recordingResult: null,
  setRecordingResult: (recordingResult) => set({ recordingResult }),
  foldShots: {},
  setFoldShot: (id, url) =>
    set((s) => {
      const foldShots = { ...s.foldShots };
      if (foldShots[id] && foldShots[id] !== url) URL.revokeObjectURL(foldShots[id]);
      if (url) foldShots[id] = url;
      else delete foldShots[id];
      return { foldShots };
    }),
  busy: null,
  setFrame: (id, patch) => set((s) => (s.frames[id] ? { frames: { ...s.frames, [id]: { ...s.frames[id], ...patch } } } : s)),
  ensureFrame: (id, src) => set((s) => (s.frames[id] ? s : { frames: { ...s.frames, [id]: { src, nonce: 0, href: src, title: "", loading: true, connected: false } } })),
  dropFrame: (id) =>
    set((s) => {
      const frames = { ...s.frames };
      delete frames[id];
      return { frames };
    }),
  setRecording: (recording) => set({ recording }),
  setBusy: (busy) => set({ busy }),
}));
