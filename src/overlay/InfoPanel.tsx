import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deviceState, viewportFor } from "@/devices/schema";
import { colorOf, luminance } from "@/lib/colors";
import { pageViewport, systemBars } from "@/lib/system-bars";
import { cn } from "@/lib/utils";
import { useDevice, useWorkspace } from "@/store/workspace";
import { toggleFold } from "@/core/actions";
import { bandOf } from "@/lib/bands";

const BAR_NAMES: Record<string, string> = { ios: "status bar", ipados: "status bar", android: "status bar", macos: "menu bar", windows: "taskbar" };

export function InfoPanel() {
  const instance = useWorkspace((s) => s.instances.find((i) => i.id === s.selectedId));
  const base = useDevice(instance?.deviceId);
  const showSystemBars = useWorkspace((s) => s.settings.showSystemBars);
  const setColor = useWorkspace((s) => s.setColor);
  const setBand = useWorkspace((s) => s.setBand);
  const [copied, setCopied] = useState(false);
  if (!instance || !base) return null;

  const device = deviceState(base, !!instance.folded);
  const screen = viewportFor(device, instance.orientation);
  const bars = systemBars(device, screen, showSystemBars);
  const zoomed = pageViewport(screen, bars);
  const pz = (instance.pageZoom ?? 1) * (base.minLayoutWidth && zoomed.width < base.minLayoutWidth ? zoomed.width / base.minLayoutWidth : 1);
  const page = { width: Math.round(zoomed.width / pz), height: Math.round(zoomed.height / pz) };
  const band = base.bands ? bandOf(base, instance.band) : null;
  const barPx = bars.top + bars.bottom;
  const current = colorOf(base, instance.color);

  const copy = async () => {
    await navigator.clipboard.writeText(`${page.width}×${page.height}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <aside className="absolute top-3 right-[76px] z-20 max-h-[calc(100%-24px)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl">
      <div className="px-5 pt-5 pb-4">
        <h2 className="text-lg leading-tight font-semibold">{base.name}</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {base.manufacturer}
          {base.year ? ` · ${base.year}` : ""}
        </p>
      </div>

      {base.colors && base.colors.length > 0 && (
        <div className="border-t border-border px-5 py-4">
          <p className="mb-2.5 text-[13px]">
            <span className="text-muted-foreground">Colour</span> <span className="font-medium">{current.name}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {base.colors.map((c) => {
              const active = c.hex === current.hex;
              return (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={active}
                  onClick={() => setColor(instance.id, c.hex)}
                  className={cn("flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-popover transition-shadow", active ? "ring-2 ring-primary" : "ring-1 ring-black/10 hover:ring-primary/50")}
                  style={{ background: `linear-gradient(140deg, color-mix(in srgb, ${c.hex} 70%, white), ${c.hex} 55%, color-mix(in srgb, ${c.hex} 80%, black))` }}
                >
                  {active && <Check className="size-3.5" style={{ color: luminance(c.hex) > 0.45 ? "#1d1d1f" : "#fff" }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {base.bands && band && (
        <div className="border-t border-border px-5 py-4">
          <p className="mb-2.5 text-[13px]">
            <span className="text-muted-foreground">Band</span> <span className="font-medium">{band.name}</span>
          </p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {base.bands.map((b) => (
              <button
                key={b.name}
                type="button"
                onClick={() => setBand(instance.id, `${b.name}|${b.colors[0].hex}`)}
                className={cn("h-7 rounded-full px-3 text-xs font-medium transition-colors", b.name === band.name ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/70")}
              >
                {b.name}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {(base.bands.find((b) => b.name === band.name)?.colors ?? []).map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                aria-label={c.name}
                onClick={() => setBand(instance.id, `${band.name}|${c.hex}`)}
                className={cn("size-7 rounded-full ring-offset-2 ring-offset-popover", c.hex === band.hex ? "ring-2 ring-primary" : "ring-1 ring-black/10 hover:ring-primary/50")}
                style={{ background: c.hex }}
              />
            ))}
          </div>
        </div>
      )}

      {base.fold && (
        <div className="border-t border-border px-5 py-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-[13px]">
            {[
              { label: "Unfolded", folded: false },
              { label: "Folded", folded: true },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => !!instance.folded !== o.folded && void toggleFold(instance.id)}
                className={cn("h-8 rounded-md font-medium transition-colors", !!instance.folded === o.folded ? "bg-popover text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-border px-5 py-4">
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/70 p-3">
            <dt className="text-xs text-muted-foreground">Page size</dt>
            <dd className="mt-1 font-mono text-[15px] font-semibold tabular">
              {page.width} × {page.height}
            </dd>
          </div>
          <div className="rounded-xl bg-muted/70 p-3">
            <dt className="text-xs text-muted-foreground">Screen</dt>
            <dd className="mt-1 font-mono text-[15px] font-semibold tabular">
              {screen.width} × {screen.height}
            </dd>
          </div>
          <div className="rounded-xl bg-muted/70 p-3">
            <dt className="text-xs text-muted-foreground">Pixel ratio</dt>
            <dd className="mt-1 font-mono text-[15px] font-semibold tabular">{device.devicePixelRatio}x</dd>
          </div>
          <div className="rounded-xl bg-muted/70 p-3">
            <dt className="text-xs text-muted-foreground">Resolution</dt>
            <dd className="mt-1 font-mono text-[15px] font-semibold tabular">
              {Math.round(screen.width * device.devicePixelRatio)} × {Math.round(screen.height * device.devicePixelRatio)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {barPx > 0
            ? `Page size is what your CSS and JavaScript see. The ${BAR_NAMES[bars.kind]} uses ${barPx}px of the screen.`
            : "Page size is what your CSS and JavaScript see."}
          {pz !== 1 && ` Page zoom is ${Math.round(pz * 100)}%.`}
          {base.specConfidence === "estimated" && " Sizes are worked out from the maker's panel resolution."}
        </p>
        <Button className="mt-4 w-full" onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : `Copy ${page.width}×${page.height}`}
        </Button>
      </div>

      {base.kind === "interface-preview" && base.note && <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground">{base.note}</p>}
    </aside>
  );
}
