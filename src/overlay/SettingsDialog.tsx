import { useState } from "react";
import { Camera, Download, Hand, Keyboard, Monitor, Palette, Pencil, Shield, Smartphone, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FilterPills } from "@/components/ui/filter-pills";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LogoMark } from "@/components/logo";
import { BUILT_IN_DEVICES, findDevice } from "@/devices/library";
import type { DeviceProfile } from "@/devices/schema";
import { BRAND } from "@/lib/brand";
import { extensionVersion, isExtension } from "@/lib/env";
import { cn } from "@/lib/utils";
import type { Settings } from "@/store/settings";
import { useWorkspace } from "@/store/workspace";
import { exportDevices, importDevicesFromFile } from "@/core/devices-io";
import { ShortcutList } from "./ShortcutsDialog";
import { reload } from "@/core/engine";

const SECTIONS = [
  { id: "device", label: "Device", icon: Smartphone },
  { id: "display", label: "Display", icon: Palette },
  { id: "behaviour", label: "Behaviour", icon: Hand },
  { id: "capture", label: "Screenshots & video", icon: Camera },
  { id: "custom", label: "My devices", icon: Monitor },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
  { id: "privacy", label: "Privacy & about", icon: Shield },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

export function SettingsDialog({ open, onOpenChange, onEditDevice }: { open: boolean; onOpenChange: (v: boolean) => void; onEditDevice: (d: DeviceProfile | null) => void }) {
  const [section, setSection] = useState<Section>("device");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(620px,88vh)] max-w-[820px] gap-0 overflow-hidden p-0">
        <nav className="flex w-56 shrink-0 flex-col border-r border-border bg-muted/30 p-3">
          <DialogTitle className="px-2 pt-1 pb-4 text-lg">Settings</DialogTitle>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                section === s.id ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <s.icon className="size-4" />
              {s.label}
            </button>
          ))}
          <div className="mt-auto flex items-center gap-2 px-2 pt-4 text-[11px] text-muted-foreground">
            <LogoMark className="size-5" />
            {BRAND.name} {isExtension && extensionVersion() ? `v${extensionVersion()}` : ""}
          </div>
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
          {section === "device" && <DeviceSection />}
          {section === "display" && <DisplaySection />}
          {section === "behaviour" && <BehaviourSection />}
          {section === "capture" && <CaptureSection />}
          {section === "custom" && <CustomSection onEditDevice={onEditDevice} />}
          {section === "shortcuts" && (
            <>
              <Heading title="Keyboard shortcuts" text="They work while the pointer is outside the device screen." />
              <ShortcutList columns={1} />
            </>
          )}
          {section === "privacy" && <PrivacySection />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function useSettings(): [Settings, (p: Partial<Settings>) => void] {
  return [useWorkspace((s) => s.settings), useWorkspace((s) => s.updateSettings)];
}

function Heading({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {text && <p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p>}
    </div>
  );
}

function Item({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-border py-3.5 last:border-0">
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{title}</p>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** iOS-style switch, built on a native checkbox for keyboard and screen readers. */
function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="h-6 w-10 rounded-full bg-muted-foreground/30 transition-colors peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/40" />
      <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-background shadow transition-transform peer-checked:translate-x-4" />
    </label>
  );
}

function Pick<T extends string>({ value, onChange, options, width = "w-48" }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; width?: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger className={width}>
        <SelectValue>{(v: string) => options.find((o) => o.value === v)?.label ?? v}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DeviceSection() {
  const [s, update] = useSettings();
  const custom = useWorkspace((st) => st.customDevices);
  const instances = useWorkspace((st) => st.instances);
  const names = s.defaultDevices.map((id) => findDevice(id, custom)?.name ?? id).join(", ");
  const options = [...BUILT_IN_DEVICES, ...custom].map((d) => ({ value: d.id, label: d.variant ? `${d.name} (${d.variant})` : d.name }));
  return (
    <div>
      <Heading title="Device" text="What you see when EveryScreen opens on a page." />
      <Item title="Remember my devices" description="Open with the devices you used last time.">
        <Switch label="Remember my devices" checked={s.rememberDevices} onChange={(v) => update({ rememberDevices: v })} />
      </Item>
      <Item title="Default device" description={s.rememberDevices ? "Used the first time, and after a reset." : `Opens with: ${names}`}>
        <Pick value={s.defaultDevices[0] ?? "iphone-17-pro"} onChange={(v) => update({ defaultDevices: [v] })} options={options} width="w-56" />
      </Item>
      {instances.length > 1 && (
        <Item title="Use the current set as default" description={`${instances.length} devices side by side`}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              update({ defaultDevices: instances.map((i) => i.deviceId), rememberDevices: false });
              toast.success("Saved as the default set");
            }}
          >
            Save set
          </Button>
        </Item>
      )}
    </div>
  );
}

function DisplaySection() {
  const [s, update] = useSettings();
  return (
    <div>
      <Heading title="Display" />
      <Item title="Theme">
        <FilterPills
          value={s.theme}
          onChange={(v) => update({ theme: v as Settings["theme"] })}
          pills={[
            { id: "dark", label: "Dark" },
            { id: "light", label: "Light" },
            { id: "system", label: "System" },
          ]}
        />
      </Item>
      <Item title="Show device frame" description="Turn off to see the bare screen. The viewport stays the same size either way.">
        <Switch label="Show device frame" checked={s.showFrames} onChange={(v) => update({ showFrames: v })} />
      </Item>
      <Item title="System bars" description="Status bar on phones, menu bar on Macs, taskbar on Windows. They take space like on the real device.">
        <Switch label="System bars" checked={s.showSystemBars} onChange={(v) => update({ showSystemBars: v })} />
      </Item>
      <Item title="Status bar style">
        <FilterPills
          value={s.statusBarTone}
          onChange={(v) => update({ statusBarTone: v as Settings["statusBarTone"] })}
          pills={[
            { id: "dark", label: "Light background" },
            { id: "light", label: "Dark background" },
          ]}
        />
      </Item>
      <Item title="Device name under each device">
        <Switch label="Device name under each device" checked={s.showLabels} onChange={(v) => update({ showLabels: v })} />
      </Item>
      <Item title="Background colour" description="Handy for screenshots on a brand colour.">
        <div className="flex items-center gap-2">
          <input type="color" value={s.stageColor ?? "#1c1c1e"} onChange={(e) => update({ stageColor: e.target.value })} className="h-8 w-10 cursor-pointer rounded-md border border-border bg-transparent" aria-label="Background colour" />
          <Button variant="ghost" size="sm" disabled={!s.stageColor} onClick={() => update({ stageColor: null })}>
            Default
          </Button>
        </div>
      </Item>
    </div>
  );
}

function BehaviourSection() {
  const [s, update] = useSettings();
  return (
    <div>
      <Heading title="Behaviour" text="How the page behaves inside the device." />
      <Item title="Touch cursor" description="A round, finger-sized pointer over phones and tablets.">
        <Switch label="Touch cursor" checked={s.touchCursor} onChange={(v) => update({ touchCursor: v })} />
      </Item>
      <Item title="Drag to scroll" description="Click and drag scrolls the page like a finger swipe.">
        <Switch label="Drag to scroll" checked={s.dragScroll} onChange={(v) => update({ dragScroll: v })} />
      </Item>
      <Item title="Device user agent" description="Sites see the phone or laptop you picked and serve its layout. Applies after the page reloads.">
        <Switch
          label="Device user agent"
          checked={s.emulateUserAgent}
          onChange={(v) => {
            update({ emulateUserAgent: v });
            reload();
          }}
        />
      </Item>
      <Item title="Hide scrollbars on touch devices" description="Phones and tablets use thin overlay scrollbars that take no room.">
        <Switch label="Hide scrollbars on touch devices" checked={s.hideTouchScrollbars} onChange={(v) => update({ hideTouchScrollbars: v })} />
      </Item>
      <Item title="Follow links across devices" description="With several devices open, clicking a link in one opens it in all of them.">
        <Switch label="Follow links across devices" checked={s.syncNavigation} onChange={(v) => update({ syncNavigation: v })} />
      </Item>
      <Item title="Scroll devices together">
        <Switch label="Scroll devices together" checked={s.syncScroll} onChange={(v) => update({ syncScroll: v })} />
      </Item>
    </div>
  );
}

function CaptureSection() {
  const [s, update] = useSettings();
  return (
    <div>
      <Heading title="Screenshots & video" text="Files are saved straight to your Downloads folder." />
      <Item title="Image format">
        <Pick
          value={s.screenshotFormat}
          onChange={(v) => update({ screenshotFormat: v })}
          options={[
            { value: "png", label: "PNG" },
            { value: "jpeg", label: "JPEG" },
            { value: "webp", label: "WebP" },
          ]}
        />
      </Item>
      {s.screenshotFormat === "jpeg" && (
        <Item title="JPEG quality" description={`${Math.round(s.jpegQuality * 100)}%`}>
          <input type="range" min={50} max={100} value={Math.round(s.jpegQuality * 100)} onChange={(e) => update({ jpegQuality: Number(e.target.value) / 100 })} className="w-48 accent-[var(--primary)]" aria-label="JPEG quality" />
        </Item>
      )}
      <Item title="Include the device frame" description="Off saves just the screen, with rounded corners kept transparent in PNG.">
        <Switch label="Include the device frame" checked={s.screenshotIncludeFrame} onChange={(v) => update({ screenshotIncludeFrame: v })} />
      </Item>
      <Item title="Fallback video codec" description="Only used if Chrome asks you to pick the tab to record. Normal recordings save as MP4, WebM or GIF.">
        <Pick
          value={s.recordingCodec}
          onChange={(v) => update({ recordingCodec: v })}
          options={[
            { value: "vp9", label: "VP9" },
            { value: "vp8", label: "VP8" },
          ]}
        />
      </Item>
      <Item title="Frame rate">
        <Pick
          value={String(s.recordingFps) as "30" | "60"}
          onChange={(v) => update({ recordingFps: Number(v) as 30 | 60 })}
          options={[
            { value: "30", label: "30 fps" },
            { value: "60", label: "60 fps" },
          ]}
        />
      </Item>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Screenshots use the size shown on screen times your display's pixel density. Zoom to 100% for a 1:1 image. When recording, Chrome asks which tab to share; pick this tab and the video is cropped
        to the device.
      </p>
    </div>
  );
}

function CustomSection({ onEditDevice }: { onEditDevice: (d: DeviceProfile | null) => void }) {
  const custom = useWorkspace((st) => st.customDevices);
  const del = useWorkspace((st) => st.deleteCustomDevice);
  return (
    <div>
      <Heading title="My devices" text="Devices you made. Saved in this browser; export them to share with your team." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onEditDevice(null)}>
          New device
        </Button>
        <Button variant="outline" size="sm" onClick={importDevicesFromFile}>
          <Upload /> Import JSON
        </Button>
        <Button variant="outline" size="sm" disabled={!custom.length} onClick={() => exportDevices(custom)}>
          <Download /> Export all
        </Button>
      </div>
      {custom.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">No devices yet. Make one for a kiosk, an in-car screen or anything else.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {custom.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{d.name}</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {d.viewport.width}×{d.viewport.height} @{d.devicePixelRatio}x
                </p>
              </div>
              <Button variant="ghost" size="icon-xs" onClick={() => onEditDevice(d)} aria-label={`Edit ${d.name}`}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon-xs" onClick={() => exportDevices([d], `${d.id}.json`)} aria-label={`Export ${d.name}`}>
                <Download />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                className="hover:text-destructive"
                onClick={() => {
                  del(d.id);
                  toast.success(`Deleted ${d.name}`);
                }}
                aria-label={`Delete ${d.name}`}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PrivacySection() {
  const reset = useWorkspace((s) => s.resetSettings);
  return (
    <div>
      <Heading title="Privacy & about" />
      <div className="space-y-2 text-[13px] leading-relaxed text-muted-foreground">
        <p>EveryScreen has no account, no analytics and no tracking. The pages you preview, your screenshots and your recordings never leave this computer. Settings are stored in Chrome on this device.</p>
        <p>
          Chrome lists EveryScreen as able to "read and change data on all websites" because it has to display any site inside its device frames. It only acts inside its own preview, after
          you click its button.{" "}
          <a className="text-foreground underline underline-offset-3" href={BRAND.privacy} target="_blank" rel="noopener noreferrer">
            Privacy policy
          </a>
        </p>
      </div>
      <Item title="Reset all settings" description="Your devices and custom devices are kept.">
        <Button
          variant="destructive"
          size="sm"
          onClick={() => {
            reset();
            toast.success("Settings reset");
          }}
        >
          Reset
        </Button>
      </Item>
      <div className="mt-6 flex flex-wrap gap-4 text-[13px]">
        <a className="underline-offset-3 hover:underline" href={BRAND.repo} target="_blank" rel="noopener noreferrer">
          Source code
        </a>
        <a className="underline-offset-3 hover:underline" href={BRAND.issues} target="_blank" rel="noopener noreferrer">
          Report a problem or request a device
        </a>
      </div>
    </div>
  );
}
