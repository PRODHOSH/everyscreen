import { useEffect, useState, type ReactNode } from "react";
import { Camera, Info, Keyboard, MonitorSmartphone, RotateCw, Settings2, Square, Video, X, ZoomIn, FileImage, Images, BookOpen, Share2, Link2, Mail, Copy } from "lucide-react";
import { toast } from "sonner";
import { BRAND } from "@/lib/brand";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/kbd";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { useDevice, useWorkspace } from "@/store/workspace";
import { useRuntime } from "@/store/runtime";
import { fullPageScreenshot, screenshot, screenshotAll, toggleFold, toggleRecording } from "@/core/actions";

function RailButton({
  label,
  shortcut,
  active,
  onClick,
  children,
  danger,
  disabled,
}: {
  label: string;
  shortcut?: string;
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            aria-pressed={active}
            className={cn(
              "flex size-10 items-center justify-center rounded-xl text-white/70 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-primary/60 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[19px]",
              active && "bg-primary text-white hover:bg-primary hover:text-white",
              danger && "text-[var(--live)] hover:text-[var(--live)]",
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="left" sideOffset={10}>
        <span>{label}</span>
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

const Divider = () => <div className="mx-auto my-1.5 h-px w-6 bg-white/12" />;

export function Rail({ standalone, onClose, onOpenSettings, onOpenShortcuts }: { standalone: boolean; onClose: () => void; onOpenSettings: () => void; onOpenShortcuts: () => void }) {
  const panel = useWorkspace((s) => s.panel);
  const togglePanel = useWorkspace((s) => s.togglePanel);
  const selectedId = useWorkspace((s) => s.selectedId);
  const instance = useWorkspace((s) => s.instances.find((i) => i.id === s.selectedId));
  const rotate = useWorkspace((s) => s.rotate);
  const multiple = useWorkspace((s) => s.instances.length > 1);
  const device = useDevice(instance?.deviceId);
  const recording = useRuntime((s) => s.recording);
  const connected = useRuntime((s) => (selectedId ? !!s.frames[selectedId]?.connected : false));
  const canRotate = !!device && device.orientations.length > 1;

  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 z-30 flex flex-col items-end gap-2 p-3">
      {!standalone && (
        <div className="pointer-events-auto flex flex-col gap-0.5">
          <RailButton label="Close EveryScreen" shortcut="Esc" onClick={onClose}>
            <X />
          </RailButton>
          <ShareMenu />
        </div>
      )}

      <nav aria-label="EveryScreen tools" className="pointer-events-auto mt-1 flex flex-col gap-0.5">
        <RailButton label="Devices" shortcut="D" active={panel === "devices"} onClick={() => togglePanel("devices")}>
          <MonitorSmartphone />
        </RailButton>
        <RailButton label="Device info" shortcut="I" active={panel === "info"} onClick={() => togglePanel("info")}>
          <Info />
        </RailButton>
        <RailButton label={canRotate ? "Rotate" : "This device doesn't rotate"} shortcut="R" disabled={!canRotate} onClick={() => selectedId && rotate(selectedId)}>
          <RotateCw />
        </RailButton>
        {device?.fold && (
          <RailButton label={instance?.folded ? "Unfold" : "Fold"} shortcut="U" active={!instance?.folded} onClick={() => selectedId && void toggleFold(selectedId)}>
            <BookOpen />
          </RailButton>
        )}
        <div className="relative">
          <RailButton label="Zoom" shortcut="Z" active={panel === "zoom"} onClick={() => togglePanel("zoom")}>
            <ZoomIn />
          </RailButton>
          {panel === "zoom" && <ZoomPopover />}
        </div>

        <Divider />

        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      aria-label="Screenshot"
                      className="flex size-10 items-center justify-center rounded-xl text-white/70 transition-colors outline-none hover:bg-white/10 hover:text-white aria-expanded:bg-primary aria-expanded:text-white [&_svg]:size-[19px]"
                    />
                  }
                />
              }
            >
              <Camera />
            </TooltipTrigger>
            <TooltipContent side="left" sideOffset={10}>
              Screenshot <Kbd>S</Kbd>
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent side="left" align="start" sideOffset={10} className="w-60">
            <DropdownMenuItem onClick={() => selectedId && void screenshot(selectedId, { format: "png" })}>
              <Camera /> Save as PNG <DropdownMenuShortcut>S</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => selectedId && void screenshot(selectedId, { format: "jpeg" })}>
              <Camera /> Save as JPEG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => selectedId && void screenshot(selectedId, { format: "webp" })}>
              <Camera /> Save as WebP
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => selectedId && void screenshot(selectedId, { copy: true })}>
              <Copy /> Copy to clipboard
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!connected} onClick={() => selectedId && void fullPageScreenshot(selectedId)}>
              <FileImage /> Full page
            </DropdownMenuItem>
            {multiple && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void screenshotAll()}>
                  <Images /> All devices <DropdownMenuShortcut>⇧S</DropdownMenuShortcut>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <RailButton label={recording ? "Stop recording" : "Record this device"} shortcut="V" danger={!!recording} onClick={() => selectedId && void toggleRecording(selectedId)}>
          {recording ? <Square className="fill-current" /> : <Video />}
        </RailButton>

        <Divider />

        <RailButton label="Keyboard shortcuts" shortcut="?" onClick={onOpenShortcuts}>
          <Keyboard />
        </RailButton>
        <RailButton label="Settings" shortcut="," onClick={onOpenSettings}>
          <Settings2 />
        </RailButton>
      </nav>

      <div className="pointer-events-auto mt-auto mr-2 opacity-50 transition-opacity hover:opacity-100" title="EveryScreen">
        <LogoMark className="size-6" />
      </div>
    </div>
  );
}

const ZOOM_PRESETS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

/** Zooms the page inside the selected device, like Chrome's own zoom. */
function ZoomPopover() {
  const inst = useWorkspace((s) => s.instances.find((i) => i.id === s.selectedId));
  const setPageZoom = useWorkspace((s) => s.setPageZoom);
  const z = inst?.pageZoom ?? 1;
  const [draft, setDraft] = useState(String(Math.round(z * 100)));
  useEffect(() => setDraft(String(Math.round(z * 100))), [z]);
  if (!inst) return null;
  const set = (v: number) => setPageZoom(inst.id, v);
  const commit = () => {
    const n = parseFloat(draft);
    if (Number.isFinite(n) && n >= 25 && n <= 500) set(n / 100);
    else setDraft(String(Math.round(z * 100)));
  };
  const step = (dir: 1 | -1) => set(dir > 0 ? (ZOOM_PRESETS.find((p) => p > z + 0.001) ?? 2) : ([...ZOOM_PRESETS].reverse().find((p) => p < z - 0.001) ?? 0.5));
  return (
    <div className="absolute top-0 right-full mr-3 w-72 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-xl" onPointerDown={(e) => e.stopPropagation()}>
      <p className="text-sm font-semibold">Page zoom</p>
      <p className="mt-0.5 mb-3 text-xs text-muted-foreground">Zooms the website inside the device, like ⌘+ in Chrome.</p>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => step(-1)} className="flex size-9 items-center justify-center rounded-lg bg-muted text-lg font-medium hover:bg-muted/70" aria-label="Zoom out">
          −
        </button>
        <label className="relative flex-1">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ""))}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
            inputMode="numeric"
            aria-label="Zoom percentage"
            className="h-9 w-full rounded-lg border border-input bg-transparent pr-7 text-center font-mono text-sm outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/25"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">%</span>
        </label>
        <button type="button" onClick={() => step(1)} className="flex size-9 items-center justify-center rounded-lg bg-muted text-lg font-medium hover:bg-muted/70" aria-label="Zoom in">
          +
        </button>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {[0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => set(p)}
            className={cn("h-7 rounded-md text-xs font-medium transition-colors", Math.abs(z - p) < 0.001 ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/70")}
          >
            {Math.round(p * 100)}%
          </button>
        ))}
      </div>
    </div>
  );
}

const SHARE_TEXT = "EveryScreen: see your site on every phone, tablet, laptop and TV. Free Chrome extension.";

const ShareIcon = ({ bg, children }: { bg: string; children: ReactNode }) => (
  <span className="flex size-6 items-center justify-center rounded-md text-white" style={{ background: bg }}>
    {children}
  </span>
);

function ShareMenu() {
  const url = BRAND.site;
  const open = (href: string) => window.open(href, "_blank", "noopener,noreferrer");
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied", { description: url });
  };
  const item = "gap-3 py-2";
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="Share EveryScreen"
                  className="flex size-10 items-center justify-center rounded-xl text-white/70 transition-colors outline-none hover:bg-white/10 hover:text-white aria-expanded:bg-primary aria-expanded:text-white [&_svg]:size-[19px]"
                />
              }
            />
          }
        >
          <Share2 />
        </TooltipTrigger>
        <TooltipContent side="left" sideOffset={10}>
          Share EveryScreen
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent side="left" align="start" sideOffset={10} className="w-60 p-1.5">
        <DropdownMenuItem className={item} onClick={() => open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(SHARE_TEXT)}&url=${encodeURIComponent(url)}`)}>
          <ShareIcon bg="#000">
            <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
              <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.17h1.7L7.4 4.73H5.58z" />
            </svg>
          </ShareIcon>
          Post on X
        </DropdownMenuItem>
        <DropdownMenuItem className={item} onClick={() => open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`)}>
          <ShareIcon bg="#0a66c2">
            <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
              <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3zM9.5 9.75h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1V21h-4v-4.98c0-1.19-.02-2.72-1.66-2.72-1.66 0-1.92 1.3-1.92 2.63V21h-4z" />
            </svg>
          </ShareIcon>
          Share on LinkedIn
        </DropdownMenuItem>
        <DropdownMenuItem className={item} onClick={() => open(`https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${url}`)}`)}>
          <ShareIcon bg="#25d366">
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.5c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.3.1.5.1.6-.1l.9-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.4.2.5.3 0 .2 0 .8-.2 1.5z" />
            </svg>
          </ShareIcon>
          Send on WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem className={item} onClick={() => open(`mailto:?subject=${encodeURIComponent("EveryScreen")}&body=${encodeURIComponent(`${SHARE_TEXT}\n\n${url}`)}`)}>
          <ShareIcon bg="#6b7280">
            <Mail className="size-3.5" />
          </ShareIcon>
          Email
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={item} onClick={() => void copy()}>
          <ShareIcon bg="var(--primary)">
            <Link2 className="size-3.5" />
          </ShareIcon>
          Copy link
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
