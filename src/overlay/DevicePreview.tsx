import { memo, useEffect, useMemo } from "react";
import { BookOpen, RotateCw, X } from "lucide-react";
import { toggleFold } from "@/core/actions";
import { deviceState, viewportFor } from "@/devices/schema";
import { colorOf } from "@/lib/colors";
import { bandOf } from "@/lib/bands";
import { resolveUserAgent } from "@/devices/user-agents";
import { FRAME_NAME_PREFIX } from "@/lib/brand";
import { encodeFrameName, SESSION_KEY } from "@/lib/protocol";
import { frameGeometry } from "@/lib/frame-geometry";
import { pageViewport, systemBars } from "@/lib/system-bars";
import { cn } from "@/lib/utils";
import { useRuntime } from "@/store/runtime";
import { useDevice, useWorkspace, type Instance } from "@/store/workspace";
import { DeviceFrame } from "@/core/DeviceFrame";
import { markFollowing, postTo, registerFrame } from "@/core/engine";
import { elements } from "@/core/elements";

/** Everything a normal page needs, but no top-level navigation (stops frame-busting scripts). */
const SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-pointer-lock allow-presentation allow-storage-access-by-user-activation";

export const DevicePreview = memo(function DevicePreview({ instance, scale, multiple }: { instance: Instance; scale: number; multiple: boolean }) {
  const base = useDevice(instance.deviceId);
  const device = useMemo(() => (base ? deviceState(base, !!instance.folded) : undefined), [base, instance.folded]);
  const foldPhase = useRuntime((s) => s.folding[instance.id]);
  const foldShot = useRuntime((s) => s.foldShots[instance.id]);
  const coverShot = useRuntime((s) => s.foldShots[`${instance.id}:cover`]);
  // The hinge swings on the open phone; the cover phone shrinks to / grows from the closed book.
  const folding = !instance.folded && (foldPhase === "closing" || foldPhase === "opening") ? foldPhase : undefined;
  const coverPhase = instance.folded && foldPhase === "settle" ? foldPhase : undefined;
  const selected = useWorkspace((s) => s.selectedId === instance.id);
  const settings = useWorkspace((s) => s.settings);
  const select = useWorkspace((s) => s.select);
  const remove = useWorkspace((s) => s.removeInstance);
  const rotate = useWorkspace((s) => s.rotate);
  const frame = useRuntime((s) => s.frames[instance.id]);
  const recording = useRuntime((s) => s.recording?.target === instance.id);

  useEffect(() => {
    const rt = useRuntime.getState();
    if (!rt.frames[instance.id]) {
      markFollowing(instance.id);
      rt.ensureFrame(instance.id, useWorkspace.getState().url);
    }
    return () => {
      if (!useWorkspace.getState().instances.some((i) => i.id === instance.id)) useRuntime.getState().dropFrame(instance.id);
    };
  }, [instance.id]);

  const screen = useMemo(() => (device ? viewportFor(device, instance.orientation) : { width: 1, height: 1 }), [device, instance.orientation]);
  const bars = device ? systemBars(device, screen, settings.showSystemBars) : null;
  // The screen size the page is told about. iOS and iPadOS always report the
  // portrait size (screen.width and CSS device-width don't change on rotation),
  // so an open iPhone Duo is 640 wide to the page, not 904. Android reports the
  // rotated size, like Chrome on Android.
  const apple = device?.userAgent === "ios-safari" || device?.userAgent === "ipados-safari";
  const reported = apple ? { width: Math.min(screen.width, screen.height), height: Math.max(screen.width, screen.height) } : screen;
  const page = bars ? pageViewport(screen, bars) : screen;
  // Browser zoom inside the device: the CSS viewport shrinks and the page is drawn larger.
  // Page zoom, plus the device's own minimum layout width (scaled down to fit).
  const fit = device?.minLayoutWidth && page.width < device.minLayoutWidth ? page.width / device.minLayoutWidth : 1;
  const pz = (instance.pageZoom ?? 1) * fit;
  const css = { width: Math.round(page.width / pz), height: Math.round(page.height / pz) };
  // Book foldables hinge along the long edge of the open screen in its natural orientation.
  const hingeVertical = base?.fold ? instance.orientation === base.defaultOrientation || !base.orientations.includes(instance.orientation) : true;
  const setColor = useWorkspace((s) => s.setColor);
  const setBand = useWorkspace((s) => s.setBand);

  // What the page is told about the device. The screen size is included for the
  // first load; after that rotate/fold updates it live (see the effect below), so
  // it's left out of `frameKey` and changing it never reloads the page.
  const frameKey = useMemo(() => {
    if (!device) return "";
    const ua = settings.emulateUserAgent ? resolveUserAgent(device) ?? "" : "";
    return encodeFrameName(FRAME_NAME_PREFIX, { i: instance.id, ua, dpr: device.devicePixelRatio, touch: device.touch, hs: device.touch && settings.hideTouchScrollbars, k: SESSION_KEY });
  }, [device, instance.id, settings.emulateUserAgent, settings.hideTouchScrollbars]);
  const frameName = useMemo(() => {
    if (!device) return "";
    const ua = settings.emulateUserAgent ? resolveUserAgent(device) ?? "" : "";
    return encodeFrameName(FRAME_NAME_PREFIX, { i: instance.id, ua, dpr: device.devicePixelRatio, touch: device.touch, hs: device.touch && settings.hideTouchScrollbars, k: SESSION_KEY, sw: reported.width, sh: reported.height });
  }, [device, instance.id, settings.emulateUserAgent, settings.hideTouchScrollbars, reported.width, reported.height]);
  useEffect(() => {
    postTo(instance.id, { type: "screen", sw: reported.width, sh: reported.height });
  }, [instance.id, reported.width, reported.height]);

  if (!device || !bars) return null;
  const g = frameGeometry(device.frame.style, screen, device.frame.bezel, device.frame.cornerRadius, settings.showFrames);

  const onLoad = () => useRuntime.getState().setFrame(instance.id, { loading: false });

  // A foldable's cover screen packs its pixels tighter than the inner screen (the
  // Fold8's cover is 1972 px tall, the inner 1848, yet both are the same height in
  // your hand). So the folded phone is drawn at real size: as tall as the open one,
  // and about half as wide. The page still gets the cover screen's own CSS size.
  let phys = 1;
  let flip = { x: 1, y: 1 };
  if (base?.fold && instance.folded) {
    const open = viewportFor(base, base.defaultOrientation);
    const go = frameGeometry(base.frame.style, open, base.frame.bezel, base.frame.cornerRadius, settings.showFrames);
    const vertical = open.width >= open.height;
    const half = vertical ? { w: go.width / 2, h: go.height } : { w: go.width, h: go.height / 2 };
    const cover = viewportFor(device, device.defaultOrientation);
    const gc = frameGeometry(device.frame.style, cover, device.frame.bezel, device.frame.cornerRadius, settings.showFrames);
    // the closed book's long side matches the cover phone's long side
    const k = Math.max(half.w, half.h) / Math.max(gc.width, gc.height);
    if (k > 0.75 && k < 1.33) phys = k;
    if (coverPhase) {
      // The cover phone grows from (or shrinks to) exactly the closed book.
      const x = half.w / (g.width * phys);
      const y = half.h / (g.height * phys);
      if (x > 0.8 && x < 1.25 && y > 0.8 && y < 1.25) flip = { x, y };
    }
  }
  const s = scale * phys;
  const shell: React.CSSProperties = {
    width: g.width * s,
    height: g.height * s,
    ["--es-shift-x" as string]: `${(hingeVertical ? g.width : 0) * scale * 0.25}px`,
    ["--es-shift-y" as string]: `${(hingeVertical ? 0 : g.height) * scale * 0.25}px`,
    ["--es-fx" as string]: flip.x,
    ["--es-fy" as string]: flip.y,
  };

  return (
    <div className="group/device flex shrink-0 flex-col items-center" onPointerDown={() => !selected && select(instance.id)} data-instance={instance.id}>
      <div style={shell} className={folding ? `es-fold-shift-${folding}` : coverPhase ? `es-fold-${coverPhase}` : undefined}>
        <div style={{ transform: `scale(${s})`, transformOrigin: "0 0", width: g.width, height: g.height, position: "relative", perspective: Math.round(g.width * 2.2), perspectiveOrigin: "50% 50%" }}>
          {folding && <FoldFlap g={g} hex={colorOf(device, instance.color).hex} phase={folding} vertical={hingeVertical} shot={foldShot} back={apple ? foldShot : undefined} cover={apple && folding === "opening" ? coverShot : undefined} ios={apple} />}
          {folding && <div className={`pointer-events-none absolute z-20 es-fold-cast-${folding}`} style={castStyle(g, hingeVertical)} />}
          <div className={folding ? `es-fold-half-${folding}-${hingeVertical ? "y" : "x"}` : undefined}>
          <DeviceFrame
            ref={(el) => {
              elements.setDevice(instance.id, el);
            }}
            screenRef={(el) => {
              elements.setScreen(instance.id, el);
            }}
            device={device}
            viewport={screen}
            showFrame={settings.showFrames}
            color={colorOf(device, instance.color).hex}
            band={base?.bands ? bandOf(base, instance.band) : undefined}
            bars={bars}
            barTone={settings.statusBarTone}
          >
            {frame && (
              <iframe
                key={`${frame.nonce}:${frameKey}`}
                ref={(el) => registerFrame(instance.id, el)}
                name={frameName}
                src={frame.src}
                title={`${device.name} preview`}
                sandbox={SANDBOX}
                allow="fullscreen; clipboard-write; autoplay; encrypted-media; picture-in-picture; web-share"
                onLoad={onLoad}
                className="block border-0 bg-white"
                style={{ width: css.width, height: css.height, transform: pz === 1 ? undefined : `scale(${pz})`, transformOrigin: "0 0" }}
              />
            )}
            {coverPhase && <div className={`pointer-events-none absolute inset-0 z-40 ${apple ? `es-fold-screen-${coverPhase}` : `bg-black es-fold-plain-${coverPhase}`}`} />}
            {frame?.loading && (
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[3px] overflow-hidden">
                <div className="loading-bar h-full w-2/5 bg-black/35" />
              </div>
            )}
          </DeviceFrame>
          </div>
        </div>
      </div>

      {settings.showLabels && (
        <div
          className={cn(
            "mt-4 flex h-7 items-center gap-2 rounded-full px-3 text-xs transition-colors",
            selected && multiple ? "bg-white/12 text-white" : "text-white/60",
          )}
        >
          {recording && <span className="rec-dot size-2 rounded-full bg-[var(--live)]" />}
          <span className="font-medium text-white/90">{device.name}</span>
          {base?.fold && <span>{instance.folded ? "Folded" : "Unfolded"}</span>}
          <span className="font-mono text-[11px] tabular">
            {page.width}×{page.height}
          </span>
          {device.orientations.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                rotate(instance.id);
              }}
              className="-mr-0.5 rounded-full p-1 text-white/70 hover:bg-white/15 hover:text-white"
              aria-label={`Rotate ${device.name}`}
              title="Rotate (R)"
            >
              <RotateCw className="size-3.5" />
            </button>
          )}
          {base?.fold && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void toggleFold(instance.id);
              }}
              className="-mr-0.5 rounded-full p-1 text-white/70 hover:bg-white/15 hover:text-white"
              aria-label={instance.folded ? `Unfold ${device.name}` : `Fold ${device.name}`}
              title={instance.folded ? "Unfold (U)" : "Fold (U)"}
            >
              <BookOpen className="size-3.5" />
            </button>
          )}
          {multiple && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                remove(instance.id);
              }}
              className="-mr-1.5 hidden rounded-full p-0.5 hover:bg-white/15 hover:text-white group-hover/device:block"
              aria-label={`Remove ${device.name}`}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}
      {base?.colors && base.colors.length > 1 && (
        <div className="mt-2 flex items-center gap-1.5" aria-label="Colour">
          {base.colors.map((c) => {
            const active = c.hex === colorOf(base, instance.color).hex;
            return (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                aria-label={c.name}
                aria-pressed={active}
                onClick={(e) => {
                  e.stopPropagation();
                  setColor(instance.id, c.hex);
                }}
                className={cn("size-4 rounded-full ring-offset-2 ring-offset-[var(--canvas)] transition", active ? "ring-2 ring-white" : "ring-1 ring-white/20 hover:ring-white/60")}
                style={{ background: c.hex }}
              />
            );
          })}
        </div>
      )}
      {base?.bands && <BandPicker bands={base.bands} current={bandOf(base, instance.band)} onPick={(v) => setBand(instance.id, v)} />}
    </div>
  );
});

type Geo = { width: number; height: number; body: { radius: number } };

/** The shadow the swinging half casts on the half that stays put. */
function castStyle(g: Geo, vertical: boolean): React.CSSProperties {
  const r = g.body.radius;
  return vertical
    ? { left: 0, top: 0, width: "50%", height: "100%", borderRadius: `${r}px 0 0 ${r}px`, background: "linear-gradient(to left, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.18) 45%, transparent 80%)" }
    : { left: 0, top: 0, width: "100%", height: "50%", borderRadius: `${r}px ${r}px 0 0`, background: "linear-gradient(to top, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.18) 45%, transparent 80%)" };
}

/**
 * The hinged half swinging over (closing) or back open (opening). Its front is
 * a picture of the real screen, so the moment it lifts off is seamless; its back
 * is the cover screen in the phone's own colour (on the iPhone Duo, the page out of focus).
 */
function FoldFlap({ g, hex, phase, vertical, shot, back, cover, ios }: { g: Geo; hex: string; phase: "closing" | "opening"; vertical: boolean; shot?: string; back?: string; cover?: string; ios: boolean }) {
  const r = g.body.radius;
  const hingeR = Math.round(r * 0.35);
  const half: React.CSSProperties = vertical
    ? { left: "50%", top: 0, width: "50%", height: "100%", transformOrigin: "0% 50%" }
    : { left: 0, top: "50%", width: "100%", height: "50%", transformOrigin: "50% 0%" };
  const face: React.CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" };
  const frontRadius = vertical ? `0 ${r}px ${r}px 0` : `0 0 ${r}px ${r}px`;
  // The back lands on the other half, so its rounded corners are on the far side.
  const backRadius = vertical ? `${r}px ${hingeR}px ${hingeR}px ${r}px` : `${r}px ${r}px ${hingeR}px ${hingeR}px`;
  const front: React.CSSProperties = shot
    ? { backgroundImage: `url("${shot}")`, backgroundSize: `${g.width}px ${g.height}px`, backgroundPosition: vertical ? `-${g.width / 2}px 0` : `0 -${g.height / 2}px` }
    : { background: "linear-gradient(135deg, #1b1c20, #050506 60%)", boxShadow: "inset 0 0 0 10px #0b0b0d" };
  const rim = `linear-gradient(135deg, color-mix(in srgb, ${hex} 65%, white), ${hex} 40%, color-mix(in srgb, ${hex} 70%, black))`;
  return (
    <div className={cn("absolute z-30 will-change-transform", `es-fold-flap-${phase}-${vertical ? "y" : "x"}`)} style={{ ...half, transformStyle: "preserve-3d" }}>
      <div className={cn("es-fold-front", ios && "es-fold-front-ios")} style={{ ...face, ...front, borderRadius: frontRadius }}>
        <div className="es-fold-shade absolute inset-0 bg-black" />
      </div>
      <div style={{ ...face, transform: vertical ? "rotateY(180deg)" : "rotateX(180deg)", borderRadius: backRadius, background: rim, padding: 3 }}>
        {/* the cover screen, asleep */}
        <div className="relative size-full overflow-hidden bg-[#050506]" style={{ borderRadius: `calc(${backRadius.split(" ")[0]} - 3px)`, boxShadow: "inset 0 0 0 7px #000" }}>
          {/* the page, out of focus, as the cover screen takes over (like iOS) */}
          {back && <div className="absolute inset-0" style={{ backgroundImage: `url("${back}")`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(18px) saturate(1.3)", transform: "scale(1.15)" }} />}
          <div className="absolute inset-0" style={{ background: "linear-gradient(125deg, rgb(255 255 255 / 0.10), transparent 38%, transparent 70%, rgb(255 255 255 / 0.04))" }} />
          {ios ? (
            <div className="absolute top-[14px] left-1/2 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-black" />
          ) : (
            <div className="absolute top-[14px] left-1/2 size-[11px] -translate-x-1/2 rounded-full bg-black" style={{ boxShadow: "0 0 0 1.5px rgb(30 30 34)" }} />
          )}
        </div>
        {/* opening: the cover screen as it was, going out of focus as it turns away */}
        {cover && <div className="es-fold-cover-out absolute inset-0" style={{ borderRadius: backRadius, backgroundImage: `url("${cover}")`, backgroundSize: "100% 100%" }} />}
        <div className="es-fold-light absolute inset-0 bg-black" style={{ borderRadius: backRadius }} />
      </div>
    </div>
  );
}

function BandPicker({ bands, current, onPick }: { bands: { name: string; colors: { name: string; hex: string }[] }[]; current: { name: string; hex: string }; onPick: (v: string) => void }) {
  const band = bands.find((b) => b.name === current.name) ?? bands[0];
  return (
    <div className="mt-2 flex items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
      <select
        value={band.name}
        onChange={(e) => {
          const next = bands.find((b) => b.name === e.target.value)!;
          onPick(`${next.name}|${next.colors[0].hex}`);
        }}
        aria-label="Band"
        className="h-7 rounded-full border border-white/15 bg-white/8 px-2.5 text-xs text-white outline-none hover:bg-white/12 [&>option]:text-black"
      >
        {bands.map((b) => (
          <option key={b.name}>{b.name}</option>
        ))}
      </select>
      {band.colors.map((c) => (
        <button
          key={c.hex}
          type="button"
          title={c.name}
          aria-label={`${band.name} ${c.name}`}
          onClick={() => onPick(`${band.name}|${c.hex}`)}
          className={cn("size-4 rounded-full ring-offset-2 ring-offset-[var(--canvas)]", c.hex === current.hex ? "ring-2 ring-white" : "ring-1 ring-white/20 hover:ring-white/60")}
          style={{ background: c.hex }}
        />
      ))}
    </div>
  );
}
