import { useEffect, useMemo, useRef, useState } from "react";
import { findDevice } from "@/devices/library";
import { deviceState, viewportFor } from "@/devices/schema";
import { fitScale, frameGeometry, packRows } from "@/lib/frame-geometry";
import { useWorkspace } from "@/store/workspace";
import { elements } from "@/core/elements";
import { uiRoot } from "@/lib/root";
import { DevicePreview } from "./DevicePreview";

/** Space kept free on the right for the toolbar rail. */
const RAIL_SPACE = 88;
const PAD = 40;
const GAP = 56;

export function Stage() {
  const instances = useWorkspace((s) => s.instances);
  const custom = useWorkspace((s) => s.customDevices);
  const showFrames = useWorkspace((s) => s.settings.showFrames);
  const showLabels = useWorkspace((s) => s.settings.showLabels);
  const stageColor = useWorkspace((s) => s.settings.stageColor);
  const setPanel = useWorkspace((s) => s.setPanel);
  const ref = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setArea({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const footprints = useMemo(
    () =>
      instances.flatMap((i) => {
        const found = findDevice(i.deviceId, custom);
        if (!found) return [];
        // A foldable keeps the room of its open screen, so folding never rescales the stage.
        const d = found.fold ? found : deviceState(found, !!i.folded);
        const o = found.fold && i.folded ? found.defaultOrientation : i.orientation;
        const g = frameGeometry(d.frame.style, viewportFor(d, o), d.frame.bezel, d.frame.cornerRadius, showFrames);
        // What sits under the device sets its minimum width: name, colours, strap picker.
        return [{ width: g.width, height: g.height, min: found.bands ? 340 : 220 }];
      }),
    [instances, custom, showFrames],
  );

  const availableWidth = area.width - PAD * 2 - RAIL_SPACE;
  const labelH = showLabels ? 76 : 0;
  const labelW = showLabels ? 200 : 0;
  const scale = fitScale(footprints, { width: availableWidth, height: area.height - PAD * 2 }, GAP, labelH, labelW);
  const rows = packRows(footprints, scale, availableWidth, GAP, labelW);

  return (
    <div
      ref={(el) => {
        ref.current = el;
        elements.setCanvas(el);
      }}
      className="absolute inset-0 overflow-auto bg-[var(--canvas)]"
      style={stageColor ? { backgroundColor: stageColor } : undefined}
      onPointerDown={() => setPanel(null)}
      data-stage
    >
      <div data-stage-inner className="flex min-h-full w-max min-w-full flex-col items-center justify-center" style={{ padding: PAD, paddingRight: PAD + RAIL_SPACE, gap: GAP }}>
        {rows.map((row) => (
          <div key={row.map((i) => instances[i]?.id).join("-")} data-stage-inner className="flex items-center justify-center" style={{ gap: GAP }}>
            {row.map((i) => instances[i] && <DevicePreview key={instances[i].id} instance={instances[i]} scale={scale} multiple={instances.length > 1} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Current on-screen scale, for zoom buttons that step from "fit". */
export function useCurrentScale(): number {
  const zoom = useWorkspace((s) => s.zoom);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (typeof zoom === "number") return setScale(zoom);
    const el = uiRoot().querySelector<HTMLElement>("[data-screen]");
    if (el) setScale(el.getBoundingClientRect().width / el.offsetWidth || 1);
  }, [zoom]);
  return typeof zoom === "number" ? zoom : scale;
}
