import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Globe } from "lucide-react";
import { toast } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/theme";
import { findDevice } from "@/devices/library";
import type { DeviceProfile } from "@/devices/schema";
import { platformFor, resolveUserAgent } from "@/devices/user-agents";
import { contextAlive, isExtension, sendToBackground, STALE_MESSAGE } from "@/lib/env";
import type { BackgroundResponse, UaHeader } from "@/lib/protocol";
import { normalizeUrl } from "@/lib/url";
import { closeUi, uiRoot } from "@/lib/root";
import { useWorkspace } from "@/store/workspace";
import { useRuntime } from "@/store/runtime";
import { navigateAll, startEngine } from "@/core/engine";
import { CustomDeviceDialog } from "./CustomDeviceDialog";
import { DevicePanel } from "./DevicePanel";
import { InfoPanel } from "./InfoPanel";
import { Rail } from "./Rail";
import { RecorderBar } from "./RecorderBar";
import { RecordingResult } from "./RecordingResult";
import { SettingsDialog } from "./SettingsDialog";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { Stage } from "./Stage";
import { useShortcuts } from "./shortcuts";

/** The User-Agent header servers should see: the selected device's. */
function headerFor(): UaHeader | null {
  const ws = useWorkspace.getState();
  if (!ws.settings.emulateUserAgent) return null;
  const inst = ws.instances.find((i) => i.id === ws.selectedId) ?? ws.instances[0];
  const device = inst && findDevice(inst.deviceId, ws.customDevices);
  const ua = device ? resolveUserAgent(device) : null;
  if (!ua) return null;
  const p = platformFor(ua);
  const platform = p === "iPhone" ? "iOS" : p === "MacIntel" ? "macOS" : p.startsWith("Linux arm") ? "Android" : p === "Win32" ? "Windows" : "Linux";
  return { userAgent: ua, mobile: /Mobile|iPhone/.test(ua), platform };
}

/** × : turns EveryScreen off for this tab (the in-page script tells the service worker). */
function closeOverlay() {
  closeUi();
}

/** Registers this tab with the service worker and keeps the User-Agent rule current. */
/**
 * Registers this tab with the service worker and keeps the User-Agent rule
 * current. Returns true once the rule for the saved devices is in place: the
 * previews mustn't start loading before then, or a site that refuses to be
 * embedded would load before the rule that allows it, and show an error.
 */
function useBackground(): boolean {
  const hydrated = useWorkspace((s) => s.hydrated);
  const [ready, setReady] = useState(!isExtension);
  useEffect(() => startEngine(), []);
  useEffect(() => {
    if (!isExtension || !hydrated) return;
    let last = JSON.stringify(headerFor());
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setReady(true);
      }
    };
    void sendToBackground<BackgroundResponse>({ type: "register", ua: headerFor() }).then(finish, finish);
    // Never leave the stage empty if the worker is slow to answer.
    const fallback = window.setTimeout(finish, 1500);
    const unsub = useWorkspace.subscribe((s, prev) => {
      if (s.selectedId === prev.selectedId && s.instances === prev.instances && s.settings.emulateUserAgent === prev.settings.emulateUserAgent) return;
      const key = JSON.stringify(headerFor());
      if (key === last) return;
      last = key;
      void sendToBackground({ type: "set-ua", ua: headerFor() }).catch(() => {});
    });
    return () => {
      window.clearTimeout(fallback);
      unsub();
    };
  }, [hydrated]);
  return ready;
}

/**
 * After the extension is reloaded or updated, an overlay that was already open
 * can no longer talk to Chrome. Detect that, swallow the resulting errors, and
 * tell the person instead of failing silently.
 */
function useStaleContext(): boolean {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!isExtension) return;
    const isStale = (msg: unknown) => String(msg ?? "").includes(STALE_MESSAGE);
    const onError = (e: ErrorEvent) => {
      if (isStale(e.message) || isStale(e.error?.message)) {
        e.preventDefault();
        setStale(true);
      }
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      if (isStale(e.reason?.message ?? e.reason)) {
        e.preventDefault();
        setStale(true);
      }
    };
    const timer = window.setInterval(() => !contextAlive() && setStale(true), 2000);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return stale;
}

export function App({ standalone }: { standalone: boolean }) {
  const stale = useStaleContext();
  const hydrated = useWorkspace((s) => s.hydrated);
  const panel = useWorkspace((s) => s.panel);
  const recording = useRuntime((s) => !!s.recording);
  const url = useWorkspace((s) => s.url);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [deviceOpen, setDeviceOpen] = useState(false);
  const [deviceDraft, setDeviceDraft] = useState<DeviceProfile | null>(null);

  const ready = useBackground();
  useEffect(() => {
    const onBlur = () => useWorkspace.getState().setPanel(null);
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, []);

  const editDevice = useCallback((d: DeviceProfile | null) => {
    setDeviceDraft(d);
    setDeviceOpen(true);
  }, []);

  const handlers = useMemo(
    () => ({
      openSettings: () => setSettingsOpen(true),
      openShortcuts: () => setShortcutsOpen(true),
      close: () => !standalone && closeOverlay(),
      currentScale: () => {
        const el = uiRoot().querySelector<HTMLElement>("[data-screen]");
        return el ? el.getBoundingClientRect().width / el.offsetWidth || 1 : 1;
      },
    }),
    [standalone],
  );
  useShortcuts(handlers);

  return (
    <TooltipProvider delay={300}>
      <div className="relative h-dvh w-full overflow-hidden bg-[var(--canvas)] text-foreground">
        {hydrated && ready && url && <Stage />}
        {standalone && <AddressBar empty={!url} />}
        {/* while recording, the record controls take the toolbar's place */}
        {!recording && <Rail standalone={standalone} onClose={closeOverlay} onOpenSettings={() => setSettingsOpen(true)} onOpenShortcuts={() => setShortcutsOpen(true)} />}
        {panel === "devices" && <DevicePanel onNewDevice={() => editDevice(null)} />}
        {panel === "info" && <InfoPanel />}
        <RecorderBar />
        <RecordingResult />
        {stale && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm">
            <div className="max-w-sm rounded-2xl bg-popover p-6 text-center text-popover-foreground shadow-2xl">
              <p className="text-base font-semibold">EveryScreen was updated</p>
              <p className="mt-1.5 text-sm text-muted-foreground">Close this preview and click the EveryScreen button again to use the new version.</p>
              <button type="button" onClick={() => closeUi()} className="mt-5 h-9 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground">
                Close
              </button>
            </div>
          </div>
        )}
      </div>
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onEditDevice={(d) => {
          setSettingsOpen(false);
          editDevice(d);
        }}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <CustomDeviceDialog open={deviceOpen} onOpenChange={setDeviceOpen} initial={deviceDraft} />
      <Toaster />
    </TooltipProvider>
  );
}

/** Only in standalone mode (opened on a page Chrome doesn't let extensions run on). */
function AddressBar({ empty }: { empty: boolean }) {
  const url = useWorkspace((s) => s.url);
  const [draft, setDraft] = useState(url);
  useEffect(() => setDraft(url), [url]);
  const go = () => {
    const res = normalizeUrl(draft);
    if (!res.ok) return toast.error(res.error);
    navigateAll(res.url);
  };
  return (
    <div className={empty ? "absolute inset-0 z-10 flex items-center justify-center p-8" : "absolute top-3 left-1/2 z-10 w-[min(560px,calc(100%-200px))] -translate-x-1/2"}>
      <form
        className={empty ? "w-full max-w-lg" : "w-full"}
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        {empty && (
          <>
            <h1 className="mb-1 text-2xl font-semibold tracking-tight">Preview a page</h1>
            <p className="mb-5 text-sm text-muted-foreground">Chrome doesn't let extensions run on this tab. Type an address, including localhost, to preview it here.</p>
          </>
        )}
        <div className="relative">
          <Globe className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="localhost:3000 or example.com"
            aria-label="Page address"
            autoFocus={empty}
            spellCheck={false}
            className="h-11 w-full rounded-xl border border-border bg-popover/90 pr-12 pl-10 font-mono text-sm shadow-lg backdrop-blur-xl outline-none placeholder:font-sans focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
          />
          <button type="submit" className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg bg-primary text-primary-foreground" aria-label="Preview">
            <ArrowRight className="size-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
