import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, FRAME_STYLES, UA_PRESETS, validateDevice, viewportFor, type DeviceCategory, type DeviceProfile, type FrameStyle } from "@/devices/schema";
import { CATEGORY_LABELS, findDevice } from "@/devices/library";
import { frameGeometry } from "@/lib/frame-geometry";
import { useWorkspace } from "@/store/workspace";
import { DeviceFrame } from "@/core/DeviceFrame";

const FRAME_LABELS: Record<FrameStyle, string> = {
  island: "Phone, pill cut-out",
  notch: "Phone, notch",
  "home-button": "Phone, home button",
  watch: "Watch",
  speaker: "Round display on speaker",
  imac: "All-in-one desktop",
  homeview: "Square display on speaker",
  "punch-hole": "Phone, hole-punch camera",
  foldable: "Foldable (inner screen)",
  tablet: "Tablet",
  "tablet-home-button": "Tablet, home button",
  laptop: "Laptop",
  monitor: "Monitor",
  tv: "TV",
  "smart-display": "Smart display",
  round: "Round watch",
  none: "No frame",
};

const UA_LABELS: Record<string, string> = {
  "ios-safari": "iPhone Safari",
  "ipados-safari": "iPad Safari",
  "android-chrome-mobile": "Android Chrome (phone)",
  "android-chrome-tablet": "Android Chrome (tablet)",
  "macos-chrome": "macOS Chrome",
  "windows-chrome": "Windows Chrome",
  "linux-chrome": "Linux Chrome",
  "smart-tv": "Smart TV",
  none: "Keep browser default",
  custom: "Custom string…",
};

export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

const blank: DeviceProfile = {
  id: "",
  name: "",
  manufacturer: "",
  category: "phone",
  family: "Custom",
  viewport: { width: 390, height: 844 },
  devicePixelRatio: 3,
  orientations: ["portrait", "landscape"],
  defaultOrientation: "portrait",
  touch: true,
  userAgent: "android-chrome-mobile",
  frame: { style: "punch-hole", cornerRadius: 36, bezel: 10 },
  specConfidence: "estimated",
  kind: "browser",
  custom: true,
};

export function CustomDeviceDialog({ open, onOpenChange, initial }: { open: boolean; onOpenChange: (v: boolean) => void; initial: DeviceProfile | null }) {
  const save = useWorkspace((s) => s.saveCustomDevice);
  const pickDevice = useWorkspace((s) => s.pickDevice);
  const customDevices = useWorkspace((s) => s.customDevices);
  const [d, setD] = useState<DeviceProfile>(blank);
  const [uaMode, setUaMode] = useState<string>("android-chrome-mobile");
  const [errors, setErrors] = useState<string[]>([]);
  const editing = !!initial?.id && customDevices.some((c) => c.id === initial.id);

  useEffect(() => {
    if (!open) return;
    const start = initial ? { ...blank, ...initial, frame: { ...blank.frame, ...initial.frame } } : blank;
    setD(start);
    setUaMode((UA_PRESETS as readonly string[]).includes(start.userAgent) ? start.userAgent : "custom");
    setErrors([]);
  }, [open, initial]);

  const set = <K extends keyof DeviceProfile>(k: K, v: DeviceProfile[K]) => setD((p) => ({ ...p, [k]: v }));
  const num = (v: string) => (v === "" ? 0 : Number(v));

  const rotatable = d.orientations.length > 1;
  const portraitNative = d.viewport.height >= d.viewport.width;

  const preview = useMemo(() => {
    const vp = viewportFor(d, d.defaultOrientation);
    const safe = { width: Math.max(1, vp.width || 1), height: Math.max(1, vp.height || 1) };
    const g = frameGeometry(d.frame.style, safe, d.frame.bezel, d.frame.cornerRadius, true);
    const scale = Math.min(200 / g.width, 220 / g.height);
    return { vp: safe, g, scale };
  }, [d]);

  const submit = (addToCanvas: boolean) => {
    const id = editing ? d.id : uniqueId(`custom-${slugify(d.name) || "device"}`);
    const native: DeviceProfile["defaultOrientation"] = portraitNative ? "portrait" : "landscape";
    const device: DeviceProfile = {
      ...d,
      id,
      name: d.name.trim(),
      manufacturer: d.manufacturer.trim() || "Custom",
      family: d.family.trim() || "Custom",
      orientations: rotatable ? ["portrait", "landscape"] : [native],
      defaultOrientation: rotatable ? d.defaultOrientation : native,
      custom: true,
    };
    const problems = validateDevice(device);
    setErrors(problems);
    if (problems.length) return;
    save(device);
    if (addToCanvas) pickDevice(device.id);
    toast.success(editing ? `Updated ${device.name}` : `Saved ${device.name}`, { description: "Find it under Custom in the device library." });
    onOpenChange(false);
  };

  function uniqueId(base: string) {
    let id = base;
    let n = 2;
    while (findDevice(id, customDevices)) id = `${base}-${n++}`;
    return id;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit custom device" : "New custom device"}</DialogTitle>
          <DialogDescription>Any viewport, pixel ratio and frame. Saved in this browser only, and exportable as JSON.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[1fr_220px]">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label="Name" className="col-span-2">
              <Input value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Kiosk 15″" autoFocus />
            </Field>
            <Field label="Manufacturer">
              <Input value={d.manufacturer} onChange={(e) => set("manufacturer", e.target.value)} placeholder="Acme" />
            </Field>
            <Field label="Category">
              <Select value={d.category} onValueChange={(v) => set("category", v as DeviceCategory)}>
                <SelectTrigger>
                  <SelectValue>{(v: string) => CATEGORY_LABELS[v as DeviceCategory]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.filter((c) => c !== "custom").map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Viewport width (CSS px)">
              <Input inputMode="numeric" value={d.viewport.width || ""} onChange={(e) => set("viewport", { ...d.viewport, width: num(e.target.value) })} className="font-mono" />
            </Field>
            <Field label="Viewport height (CSS px)">
              <Input inputMode="numeric" value={d.viewport.height || ""} onChange={(e) => set("viewport", { ...d.viewport, height: num(e.target.value) })} className="font-mono" />
            </Field>
            <Field label="Device pixel ratio">
              <Input inputMode="decimal" value={d.devicePixelRatio || ""} onChange={(e) => set("devicePixelRatio", num(e.target.value))} className="font-mono" />
            </Field>
            <Field label="Default orientation">
              <Select value={d.defaultOrientation} onValueChange={(v) => set("defaultOrientation", v as DeviceProfile["defaultOrientation"])} disabled={!rotatable}>
                <SelectTrigger>
                  <SelectValue>{(v: string) => (v === "landscape" ? "Landscape" : "Portrait")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="portrait">Portrait</SelectItem>
                  <SelectItem value="landscape">Landscape</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Frame style">
              <Select value={d.frame.style} onValueChange={(v) => set("frame", { ...d.frame, style: v as FrameStyle })}>
                <SelectTrigger>
                  <SelectValue>{(v: string) => FRAME_LABELS[v as FrameStyle]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {FRAME_STYLES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {FRAME_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Bezel">
                <Input inputMode="numeric" value={d.frame.bezel} onChange={(e) => set("frame", { ...d.frame, bezel: num(e.target.value) })} className="font-mono" />
              </Field>
              <Field label="Corner radius">
                <Input inputMode="numeric" value={d.frame.cornerRadius} onChange={(e) => set("frame", { ...d.frame, cornerRadius: num(e.target.value) })} className="font-mono" />
              </Field>
            </div>
            <Field label="User agent" className="col-span-2">
              <Select
                value={uaMode}
                onValueChange={(v) => {
                  const mode = String(v);
                  setUaMode(mode);
                  set("userAgent", mode === "custom" ? "" : mode);
                }}
              >
                <SelectTrigger>
                  <SelectValue>{(v: string) => UA_LABELS[v]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {[...UA_PRESETS, "custom"].map((u) => (
                    <SelectItem key={u} value={u}>
                      {UA_LABELS[u]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {uaMode === "custom" && (
                <Input className="mt-2 font-mono text-xs" value={d.userAgent} onChange={(e) => set("userAgent", e.target.value)} placeholder="Mozilla/5.0 (…)" />
              )}
            </Field>
            <div className="col-span-2 flex flex-wrap gap-x-6 gap-y-2 pt-1">
              <CheckField label="Can rotate" checked={rotatable} onChange={(v) => set("orientations", v ? ["portrait", "landscape"] : [d.defaultOrientation])} />
              <CheckField label="Touch screen" checked={d.touch} onChange={(v) => set("touch", v)} />
              <CheckField label="No browser (interface preview)" checked={d.kind === "interface-preview"} onChange={(v) => set("kind", v ? "interface-preview" : "browser")} />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-[var(--canvas)] p-4 canvas-dots">
            <div style={{ width: preview.g.width * preview.scale, height: preview.g.height * preview.scale }}>
              <div style={{ transform: `scale(${preview.scale})`, transformOrigin: "0 0" }}>
                <DeviceFrame device={{ ...d, viewport: preview.vp }} viewport={preview.vp} showFrame color="#e3e4e6" bars={{ kind: "none", top: 0, bottom: 0, homeIndicator: false }} barTone="dark">
                  <div className="flex size-full items-center justify-center bg-neutral-100 font-mono text-[40px] text-neutral-400">
                    {preview.vp.width}×{preview.vp.height}
                  </div>
                </DeviceFrame>
              </div>
            </div>
            <p className="font-mono text-[11px] text-muted-foreground tabular">
              {Math.round(preview.vp.width * d.devicePixelRatio)} × {Math.round(preview.vp.height * d.devicePixelRatio)} physical px
            </p>
          </div>
        </div>

        {errors.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!editing && (
            <Button variant="secondary" onClick={() => submit(false)}>
              Save
            </Button>
          )}
          <Button onClick={() => submit(!editing)}>{editing ? "Save changes" : "Save and show"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="mb-1.5 block text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px]">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(!!v)} />
      {label}
    </label>
  );
}
