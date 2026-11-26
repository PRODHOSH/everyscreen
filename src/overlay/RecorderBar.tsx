import { useEffect, useState } from "react";
import { Mic, MicOff, Pause, Play, Square, Trash2, Volume2, VolumeX } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useRuntime } from "@/store/runtime";
import { pauseRecording, setRecordingAudio, stopRecording } from "@/core/actions";

/**
 * Controls while recording: time, pause, page sound, microphone, discard, stop.
 * They take the toolbar's place in the column on the right while recording;
 * the stage never puts a device there, so they can't end up in the video
 * (Chrome films whatever is on screen over the device).
 */
export function RecorderBar() {
  const r = useRuntime((s) => s.recording);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!r) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [r]);
  if (!r) return null;

  const elapsed = Math.max(0, (r.pausedAt ?? now) - r.startedAt - r.pausedFor);
  const secs = Math.floor(elapsed / 1000);
  const time = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  const paused = !!r.pausedAt;
  const full = r.mode === "tab";

  const Btn = ({ label, onClick, children, active, danger }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; danger?: boolean }) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className={cn(
              "flex size-9 items-center justify-center rounded-full transition-colors [&_svg]:size-[17px]",
              danger ? "bg-[var(--live)] text-white hover:brightness-110" : active === false ? "text-white/45 hover:bg-white/10 hover:text-white" : "text-white hover:bg-white/12",
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="absolute top-3 right-[10px] z-40" onPointerDown={(e) => e.stopPropagation()} role="toolbar" aria-label="Recording">
      <div className="flex w-[48px] flex-col items-center gap-1 rounded-full border border-white/10 bg-[#1c1c1e]/95 px-1.5 pt-3 pb-1.5 text-white shadow-2xl backdrop-blur-xl">
        <span className={cn("size-2.5 rounded-full bg-[var(--live)]", !paused && "rec-dot")} />
        <span className="mb-1 font-mono text-[11px] tabular">{paused ? "Paused" : time}</span>
        {full && (
          <>
            <Btn label={paused ? "Resume" : "Pause"} onClick={() => void pauseRecording(!paused)}>
              {paused ? <Play className="fill-current" /> : <Pause className="fill-current" />}
            </Btn>
            <Btn label={r.pageSound ? "Page sound on" : "Page sound off"} active={r.pageSound} onClick={() => void setRecordingAudio(!r.pageSound, r.mic)}>
              {r.pageSound ? <Volume2 /> : <VolumeX />}
            </Btn>
            <Btn label={r.mic ? "Microphone on" : "Microphone off"} active={r.mic} onClick={() => void setRecordingAudio(r.pageSound, !r.mic)}>
              {r.mic ? <Mic /> : <MicOff />}
            </Btn>
            <Btn label="Discard" active={false} onClick={() => void stopRecording(true)}>
              <Trash2 />
            </Btn>
          </>
        )}
        <span className="my-1 h-px w-5 bg-white/15" />
        <Btn label="Stop and save" danger onClick={() => void stopRecording()}>
          <Square className="fill-current" />
        </Btn>
      </div>
    </div>
  );
}
