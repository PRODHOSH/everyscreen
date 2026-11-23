import { useEffect } from "react";
import { useWorkspace } from "@/store/workspace";
import { eventOrigin, uiRoot } from "@/lib/root";
import { useRuntime } from "@/store/runtime";
import { goHistory, reload } from "@/core/engine";
import { screenshot, screenshotAll, toggleFold, toggleRecording } from "@/core/actions";

export interface Shortcut {
  keys: string[];
  label: string;
  group: "Devices" | "Zoom" | "Capture" | "Page" | "App";
}

/** Source of truth for the shortcuts dialog and settings page. */
export const SHORTCUTS: Shortcut[] = [
  { keys: ["D"], label: "Pick a device", group: "Devices" },
  { keys: ["R"], label: "Rotate", group: "Devices" },
  { keys: ["U"], label: "Fold or unfold", group: "Devices" },
  { keys: ["I"], label: "Device info", group: "Devices" },
  { keys: ["["], label: "Previous device", group: "Devices" },
  { keys: ["]"], label: "Next device", group: "Devices" },
  { keys: ["Z"], label: "Page zoom", group: "Zoom" },
  { keys: ["+"], label: "Zoom the page in", group: "Zoom" },
  { keys: ["−"], label: "Zoom the page out", group: "Zoom" },
  { keys: ["0"], label: "Page zoom 100%", group: "Zoom" },
  { keys: ["S"], label: "Screenshot", group: "Capture" },
  { keys: ["⇧", "S"], label: "Screenshot every device", group: "Capture" },
  { keys: ["V"], label: "Start or stop recording", group: "Capture" },
  { keys: ["⇧", "R"], label: "Reload the page", group: "Page" },
  { keys: ["⌥", "←"], label: "Back", group: "Page" },
  { keys: ["⌥", "→"], label: "Forward", group: "Page" },
  { keys: [","], label: "Settings", group: "App" },
  { keys: ["?"], label: "This list", group: "App" },
  { keys: ["Esc"], label: "Close", group: "App" },
];

const STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

function typing(el: EventTarget | null) {
  // Inside the shadow root, the real target is the first item of the event path.
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || !!el.closest("[role=dialog],[role=menu],[role=listbox]");
}

export function useShortcuts(h: { openSettings: () => void; openShortcuts: () => void; close: () => void; currentScale: () => number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      const ws = useWorkspace.getState();
      if (e.key === "Escape") {
        if (uiRoot().querySelector("[role=dialog]")) return;
        if (typing(eventOrigin(e))) return (eventOrigin(e) as HTMLElement).blur();
        if (ws.panel) ws.setPanel(null);
        else h.close();
        e.stopPropagation();
        return;
      }
      if (typing(eventOrigin(e))) return;
      const sel = ws.selectedId;
      const k = e.key;
      let handled = true;
      if (e.altKey && k === "ArrowLeft") goHistory(-1);
      else if (e.altKey && k === "ArrowRight") goHistory(1);
      else if (k === "d" || k === "D") ws.togglePanel("devices");
      else if (k === "i" || k === "I") ws.togglePanel("info");
      else if (k === "z" || k === "Z") ws.togglePanel("zoom");
      else if (k === "u" || k === "U") sel && void toggleFold(sel);
      else if (k === "R") reload();
      else if (k === "r") sel && ws.rotate(sel);
      else if (k === "S") void screenshotAll();
      else if (k === "s") sel && void screenshot(sel);
      else if (k === "v" || k === "V") {
        if (useRuntime.getState().recording || sel) void toggleRecording(sel ?? "");
      } else if ((k === "+" || k === "=" || k === "-" || k === "_" || k === "0") && sel) {
        const inst = ws.instances.find((i) => i.id === sel);
        const z = inst?.pageZoom ?? 1;
        const next = k === "0" ? 1 : k === "+" || k === "=" ? (STEPS.find((v) => v > z + 0.001) ?? 2) : ([...STEPS].reverse().find((v) => v < z - 0.001) ?? 0.5);
        ws.setPageZoom(sel, next);
      }
      else if (k === "[" || k === "]") {
        const list = ws.instances;
        const i = list.findIndex((x) => x.id === sel);
        const n = k === "]" ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
        if (list[n]) ws.select(list[n].id);
      } else if (k === ",") h.openSettings();
      else if (k === "?") h.openShortcuts();
      else handled = false;
      if (handled) {
        e.preventDefault();
        // Don't let the website underneath react to our shortcuts.
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [h]);
}
