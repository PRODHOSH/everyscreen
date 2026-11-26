import { forwardRef, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import watchRenders from "@/devices/watch-renders.json";
import type { BandType, DeviceProfile, Size } from "@/devices/schema";
import { frameGeometry, type FrameGeometry } from "@/lib/frame-geometry";
import type { SystemBars } from "@/lib/system-bars";
import { finishFrom, type Finish } from "@/lib/colors";

interface Props {
  device: DeviceProfile;
  /** Full screen size (CSS px). */
  viewport: Size;
  showFrame: boolean;
  /** Finish colour (hex) the device is drawn in. */
  color: string;
  /** Watches: band style and colour. */
  band?: { type: BandType; hex: string };
  bars: SystemBars;
  /** Light status bar text on dark background, or the reverse. */
  barTone: "light" | "dark";
  /** The page area (iframe). Placed below/above the system bars. */
  children: ReactNode;
  screenRef?: (el: HTMLDivElement | null) => void;
}

/* Brushed metal: several soft reflections across the band. */
const metal = (f: Finish, angle = 135) =>
  `linear-gradient(${angle}deg, ${f.light} 0%, ${f.mid} 16%, ${f.dark} 34%, ${f.mid} 50%, ${f.light} 64%, ${f.mid} 82%, ${f.dark} 100%)`;
const GLASS = "#050506";

/**
 * Draws a realistic device around a screen of exactly `viewport` CSS px using
 * only CSS: no vendor imagery. The screen never changes size; the frame grows
 * outward from it.
 */
export const DeviceFrame = forwardRef<HTMLDivElement, Props>(function DeviceFrame({ device, viewport, showFrame, color, band, bars, barTone, children, screenRef }, ref) {
  const style = device.frame.style;
  const g = frameGeometry(style, viewport, device.frame.bezel, device.frame.cornerRadius, showFrame);
  const f = finishFrom(color);
  const framed = showFrame && style !== "none";
  const landscape = viewport.width > viewport.height;

  return (
    <div ref={ref} className="relative" style={{ width: g.width, height: g.height }} data-frame-style={style}>
      {framed && <Body style={style} g={g} f={f} device={device} landscape={landscape} strap={band} />}

      <div
        ref={screenRef}
        className="absolute flex flex-col overflow-hidden bg-white"
        style={{ left: g.screen.left, top: g.screen.top, width: g.screen.width, height: g.screen.height, borderRadius: g.screen.radius, isolation: "isolate" }}
        data-screen
      >
        {bars.top > 0 && <TopBar bars={bars} width={viewport.width} tone={barTone} device={device} />}
        <div className="relative min-h-0 flex-1">{children}</div>
        {bars.bottom > 0 && <Taskbar height={bars.bottom} />}
        {framed && <Cutouts device={device} viewport={viewport} landscape={landscape} />}
        {bars.homeIndicator && <HomeIndicator kind={bars.kind} tone={barTone} />}
      </div>
      {framed && (style === "watch" || style === "round") && (renderedWatch(device.id) ? <RenderedGlare id={device.id} /> : <WatchGlass g={g} ultra={/ultra/i.test(device.name)} round={style === "round"} />)}
    </div>
  );
});

/* ───────────────────────────── bodies ───────────────────────────── */

function Body({ style, g, f, device, landscape, strap }: { style: DeviceProfile["frame"]["style"]; g: FrameGeometry; f: Finish; device: DeviceProfile; landscape: boolean; strap?: { type: BandType; hex: string } }) {
  const b = g.body;
  const box: CSSProperties = { left: b.left, top: b.top, width: b.width, height: b.height };

  switch (style) {
    case "laptop":
      return <Laptop g={g} f={f} device={device} />;
    case "monitor":
      return <Monitor g={g} f={f} apple={device.manufacturer === "Apple"} />;
    case "imac":
      return <IMac g={g} accent={f.mid} />;
    case "tv":
      return <TV g={g} />;
    case "smart-display":
      return <SmartDisplay g={g} />;
    case "watch":
    case "round":
      return renderedWatch(device.id) ? (
        <RenderedWatch id={device.id} g={g} caseHex={f.mid} band={strap ?? { type: "sport", hex: device.frame.accent ?? "#2c2c30" }} />
      ) : (
        <Watch g={g} f={f} round={style === "round"} ultra={/ultra/i.test(device.name)} band={strap ?? { type: "sport", hex: device.frame.accent ?? "#2c2c30" }} />
      );
    case "homeview":
      return <HomeView g={g} f={f} />;
    case "speaker":
      return <Speaker g={g} />;
  }

  // Phones and tablets: metal band, black glass, buttons.
  const band = Math.max(2, Math.round(device.frame.bezel * (device.category === "tablet" ? 0.22 : 0.3)));
  const isPhone = device.category === "phone";
  return (
    <>
      {isPhone && <SideButtons b={b} f={f} landscape={landscape} />}
      <div
        className="absolute"
        style={{
          ...box,
          borderRadius: b.radius,
          background: metal(f),
          boxShadow: "0 50px 80px -40px rgb(0 0 0 / 0.65), 0 18px 30px -18px rgb(0 0 0 / 0.5), inset 0 0 0 0.5px rgb(255 255 255 / 0.35)",
        }}
      >
        <div
          className="absolute"
          style={{
            inset: band,
            borderRadius: Math.max(0, b.radius - band),
            background: GLASS,
            boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.06), inset 0 0 6px rgb(0 0 0 / 0.9)",
          }}
        />
        {(style === "home-button" || style === "tablet-home-button") && <HomeButtonFace g={g} landscape={landscape} f={f} />}
        {device.category === "tablet" && style === "tablet" && <TabletCamera g={g} landscape={landscape} />}
      </div>
    </>
  );
}

function SideButtons({ b, f, landscape }: { b: FrameGeometry["body"]; f: Finish; landscape: boolean }) {
  const btn = (s: CSSProperties) => <div className="absolute rounded-[3px]" style={{ background: `linear-gradient(90deg, ${f.dark}, ${f.light} 45%, ${f.mid})`, ...s }} />;
  if (landscape) {
    return (
      <>
        {btn({ top: b.top - 3.5, left: b.left + b.width * 0.16, width: 30, height: 5 })}
        {btn({ top: b.top - 3.5, left: b.left + b.width * 0.23, width: 52, height: 5 })}
        {btn({ top: b.top - 3.5, left: b.left + b.width * 0.31, width: 52, height: 5 })}
        {btn({ top: b.top + b.height - 1.5, left: b.left + b.width * 0.27, width: 86, height: 5 })}
      </>
    );
  }
  return (
    <>
      {btn({ left: b.left - 3.5, top: b.top + b.height * 0.16, width: 5, height: 30 })}
      {btn({ left: b.left - 3.5, top: b.top + b.height * 0.23, width: 5, height: 52 })}
      {btn({ left: b.left - 3.5, top: b.top + b.height * 0.31, width: 5, height: 52 })}
      {btn({ left: b.left + b.width - 1.5, top: b.top + b.height * 0.27, width: 5, height: 86 })}
    </>
  );
}

function HomeButtonFace({ g, landscape, f }: { g: FrameGeometry; landscape: boolean; f: Finish }) {
  const b = g.body;
  const s = g.screen;
  const chinAfter = landscape ? b.width - (s.left + s.width) : b.height - (s.top + s.height);
  const r = Math.round(chinAfter * 0.3);
  const cx = landscape ? s.left + s.width + chinAfter / 2 : b.width / 2;
  const cy = landscape ? b.height / 2 : s.top + s.height + chinAfter / 2;
  const chinBefore = landscape ? s.left : s.top;
  const ex = landscape ? chinBefore / 2 : b.width / 2;
  const ey = landscape ? b.height / 2 : chinBefore / 2;
  return (
    <>
      <div className="absolute rounded-full" style={{ left: cx - r, top: cy - r, width: r * 2, height: r * 2, background: "radial-gradient(circle at 50% 40%, #1b1b1d, #0a0a0b)", boxShadow: `inset 0 0 0 1.5px ${f.mid}` }} />
      <div
        className="absolute rounded-full"
        style={landscape ? { left: ex - 3, top: ey - 24, width: 6, height: 48, background: "#1d1d20" } : { left: ex - 24, top: ey - 3, width: 48, height: 6, background: "#1d1d20" }}
      />
      <div className="absolute rounded-full" style={landscape ? { left: ex - 4, top: ey - 44, width: 8, height: 8, background: "#141418" } : { left: ex - 44, top: ey - 4, width: 8, height: 8, background: "#141418" }} />
    </>
  );
}

function TabletCamera({ g, landscape }: { g: FrameGeometry; landscape: boolean }) {
  const b = g.body;
  const s = g.screen;
  // Modern iPads and Android tablets put the front camera on the long edge.
  const style: CSSProperties = landscape
    ? { left: b.width / 2 - 3.5, top: s.top / 2 - 3.5 }
    : { left: s.left / 2 - 3.5, top: b.height / 2 - 3.5 };
  return <div className="absolute size-[7px] rounded-full" style={{ ...style, background: "radial-gradient(circle at 35% 35%, #2a3550, #0a0a0e 60%)" }} />;
}

function Laptop({ g, f, device }: { g: FrameGeometry; f: Finish; device: DeviceProfile }) {
  const b = g.body;
  const d = g.base!;
  const s = g.screen;
  const chin = b.top + b.height - (s.top + s.height);
  const r = b.radius;
  return (
    <>
      {/* soft contact shadow */}
      <div className="absolute rounded-[50%]" style={{ left: d.left + d.width * 0.04, top: d.top + d.height - 10, width: d.width * 0.92, height: 26, background: "rgb(0 0 0 / 0.55)", filter: "blur(14px)" }} />
      {/* lid: thin metal edge, black glass */}
      <div className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: `${r}px ${r}px ${r * 0.25}px ${r * 0.25}px`, background: metal(f, 180), padding: 2 }}>
        <div className="size-full" style={{ borderRadius: `${r - 2}px ${r - 2}px ${r * 0.2}px ${r * 0.2}px`, background: GLASS, boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.05)" }} />
      </div>
      {!device.frame.notch && <div className="absolute size-[6px] rounded-full" style={{ left: b.left + b.width / 2 - 3, top: s.top / 2 - 3, background: "radial-gradient(circle at 35% 35%, #3a4560, #0b0b0f 65%)" }} />}
      {device.frame.brand && <BrandMark brand={device.frame.brand} left={b.left} top={s.top + s.height} width={b.width} height={chin} />}
      {device.frame.label && (
        <div className="absolute flex items-center justify-center" style={{ left: b.left, top: s.top + s.height, width: b.width, height: chin, color: "#9a9aa0", fontSize: Math.max(11, chin * 0.42), letterSpacing: "0.02em", fontFamily: "-apple-system, 'Helvetica Neue', Arial, sans-serif" }}>
          {device.frame.label}
        </div>
      )}
      {/* deck */}
      <div className="absolute" style={{ left: d.left, top: d.top, width: d.width, height: d.height }}>
        <div className="absolute inset-x-[2%] top-0 h-[3px]" style={{ background: `linear-gradient(90deg, transparent, ${f.dark} 8%, ${f.dark} 92%, transparent)` }} />
        <div
          className="absolute inset-0 top-[2px]"
          style={{
            background: `linear-gradient(180deg, ${f.light} 0%, ${f.mid} 30%, ${f.dark} 100%)`,
            borderRadius: `3px 3px ${d.height * 3}px ${d.height * 3}px / 3px 3px ${d.height * 1.4}px ${d.height * 1.4}px`,
            boxShadow: `inset 0 1px 0 ${f.light}`,
          }}
        />
        <div className="absolute top-[2px] left-1/2 -translate-x-1/2" style={{ width: d.width * 0.13, height: d.height * 0.42, background: `linear-gradient(180deg, ${f.dark}, ${f.mid})`, borderRadius: `0 0 ${d.height * 0.5}px ${d.height * 0.5}px` }} />
      </div>
    </>
  );
}

function Monitor({ g, f, apple }: { g: FrameGeometry; f: Finish; apple: boolean }) {
  const b = g.body;
  const st = g.base!;
  const neckW = Math.min(b.width * (apple ? 0.2 : 0.1), apple ? 420 : 200);
  const footW = Math.min(b.width * (apple ? 0.3 : 0.34), 640);
  const footH = Math.max(10, st.height * 0.1);
  const silver = finishFrom("#e3e4e6");
  const stand = apple ? `linear-gradient(90deg, ${silver.dark}, ${silver.light} 30%, ${silver.mid} 70%, ${silver.dark})` : "linear-gradient(90deg, #1a1a1c, #3a3a3e 45%, #222224)";
  return (
    <>
      <div className="absolute rounded-[50%]" style={{ left: b.width / 2 - footW * 0.6, top: st.top + st.height - 14, width: footW * 1.2, height: 28, background: "rgb(0 0 0 / 0.5)", filter: "blur(14px)" }} />
      <div className="absolute" style={{ left: b.width / 2 - neckW / 2, top: st.top - 4, width: neckW, height: st.height - footH + 6, background: stand, clipPath: apple ? "polygon(8% 0, 92% 0, 100% 100%, 0 100%)" : "polygon(20% 0, 80% 0, 70% 100%, 30% 100%)" }} />
      <div className="absolute" style={{ left: b.width / 2 - footW / 2, top: st.top + st.height - footH, width: footW, height: footH, background: stand, borderRadius: apple ? 4 : "50% / 100% 100% 0 0" }} />
      <div className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: b.radius, background: apple ? metal(f, 180) : "linear-gradient(180deg, #2a2a2d, #141416)", padding: apple ? 2 : 1, boxShadow: "0 40px 70px -40px rgb(0 0 0 / 0.7)" }}>
        <div className="size-full" style={{ borderRadius: Math.max(0, b.radius - 2), background: GLASS }} />
      </div>
      {!apple && <div className="absolute h-[3px] w-10 rounded-full" style={{ left: b.width / 2 - 20, top: g.screen.top + g.screen.height + (b.height - g.screen.top - g.screen.height) / 2 - 1.5, background: "#3a3a3e" }} />}
    </>
  );
}

function IMac({ g, accent }: { g: FrameGeometry; accent: string }) {
  const b = g.body;
  const st = g.base!;
  const chinTop = g.screen.top + g.screen.height + (g.screen.top - b.top);
  const standW = b.width * 0.24;
  return (
    <>
      <div className="absolute rounded-[50%]" style={{ left: b.width / 2 - standW * 0.7, top: st.top + st.height - 14, width: standW * 1.4, height: 28, background: "rgb(0 0 0 / 0.45)", filter: "blur(14px)" }} />
      <div className="absolute" style={{ left: b.width / 2 - standW / 2, top: st.top - 6, width: standW, height: st.height + 2, background: `linear-gradient(90deg, color-mix(in oklch, ${accent} 70%, black), ${accent} 40%, color-mix(in oklch, ${accent} 85%, black))`, clipPath: "polygon(6% 0, 94% 0, 100% 100%, 0 100%)" }} />
      <div className="absolute overflow-hidden" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: b.radius, background: "#f3f3f1", boxShadow: "0 40px 70px -40px rgb(0 0 0 / 0.6)" }}>
        <div className="absolute inset-x-0 bottom-0" style={{ top: chinTop, background: `linear-gradient(180deg, color-mix(in oklch, ${accent} 92%, white), ${accent})` }} />
      </div>
    </>
  );
}

function TV({ g }: { g: FrameGeometry }) {
  const b = g.body;
  const st = g.base!;
  const footW = b.width * 0.36;
  return (
    <>
      <div className="absolute rounded-[50%]" style={{ left: b.width / 2 - footW * 0.6, top: st.top + st.height - 12, width: footW * 1.2, height: 24, background: "rgb(0 0 0 / 0.5)", filter: "blur(12px)" }} />
      <div className="absolute" style={{ left: b.width / 2 - b.width * 0.05, top: st.top - 2, width: b.width * 0.1, height: st.height * 0.7, background: "linear-gradient(90deg, #1b1b1d, #3b3b3f 50%, #1b1b1d)" }} />
      <div className="absolute" style={{ left: b.width / 2 - footW / 2, top: st.top + st.height * 0.62, width: footW, height: st.height * 0.38, background: "linear-gradient(180deg, #48484d, #1c1c1f)", borderRadius: "40% 40% 8px 8px / 100% 100% 8px 8px" }} />
      <div className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: b.radius, background: "linear-gradient(180deg, #2c2c30, #0f0f11)", padding: 1.5, boxShadow: "0 40px 70px -40px rgb(0 0 0 / 0.7)" }}>
        <div className="size-full" style={{ borderRadius: b.radius - 1, background: GLASS }} />
      </div>
      <div className="absolute h-[2px] w-8 rounded-full" style={{ left: b.width / 2 - 16, top: b.height - g.screen.top / 2 - 1, background: "#4a4a50" }} />
    </>
  );
}

function SmartDisplay({ g }: { g: FrameGeometry }) {
  const b = g.body;
  const base = g.base!;
  return (
    <>
      <div className="absolute rounded-[50%]" style={{ left: b.width * 0.1, top: base.top + base.height - 14, width: b.width * 0.8, height: 28, background: "rgb(0 0 0 / 0.45)", filter: "blur(14px)" }} />
      <div
        className="absolute"
        style={{
          left: b.width * 0.08,
          top: base.top - b.height * 0.4,
          width: b.width * 0.84,
          height: base.height + b.height * 0.4,
          borderRadius: `${b.height * 0.06}px ${b.height * 0.06}px ${base.height * 0.6}px ${base.height * 0.6}px`,
          backgroundColor: "#8e8e93",
          backgroundImage: "radial-gradient(rgb(0 0 0 / 0.22) 0.8px, transparent 1.2px)",
          backgroundSize: "5px 5px",
        }}
      />
      <div className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: b.radius, background: "#f5f5f4", boxShadow: "0 30px 50px -30px rgb(0 0 0 / 0.6)" }} />
    </>
  );
}

/** Surface pattern for each band type, layered over the band colour. */
function bandSurface(type: BandType, hex: string): CSSProperties {
  const shade = `color-mix(in srgb, ${hex} 70%, black)`;
  const light = `color-mix(in srgb, ${hex} 70%, white)`;
  const edge = `linear-gradient(90deg, rgb(0 0 0 / 0.28), transparent 18%, transparent 82%, rgb(0 0 0 / 0.28))`;
  switch (type) {
    case "sport-loop":
    case "trail":
      return { backgroundColor: hex, backgroundImage: `${edge}, repeating-linear-gradient(0deg, ${shade} 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, ${light} 0 1px, transparent 1px 4px)` };
    case "braided":
      return { backgroundColor: hex, backgroundImage: `${edge}, repeating-linear-gradient(45deg, ${shade} 0 2px, transparent 2px 5px), repeating-linear-gradient(-45deg, ${light} 0 1px, transparent 1px 5px)` };
    case "alpine":
      return { backgroundColor: hex, backgroundImage: `${edge}, repeating-linear-gradient(0deg, ${shade} 0 3px, ${hex} 3px 9px), repeating-linear-gradient(90deg, rgb(255 255 255 / 0.08) 0 2px, transparent 2px 6px)` };
    case "milanese":
      return { backgroundColor: hex, backgroundImage: `${edge}, repeating-linear-gradient(0deg, ${light} 0 1px, ${shade} 1px 2px)` };
    case "link":
      return { backgroundColor: hex, backgroundImage: `${edge}, repeating-linear-gradient(0deg, ${light} 0 2px, ${hex} 2px 12px, ${shade} 12px 14px), linear-gradient(90deg, transparent 32%, ${shade} 33%, transparent 34%, transparent 66%, ${shade} 67%, transparent 68%)` };
    case "ocean":
      return { backgroundColor: hex, opacity: 0.92, backgroundImage: `${edge}, repeating-linear-gradient(0deg, rgb(255 255 255 / 0.18) 0 2px, transparent 2px 10px)` };
    default:
      // sport and solo: smooth fluoroelastomer with a soft sheen
      return { backgroundColor: hex, backgroundImage: `${edge}, linear-gradient(90deg, transparent 30%, rgb(255 255 255 / 0.12) 50%, transparent 70%)` };
  }
}

/**
 * Apple Watch / Galaxy Watch, drawn to look solid rather than flat:
 * - the case is lit from the top left (a bright rim, darker on the right and below),
 *   with a thin dark gap where the glass meets the metal;
 * - Series: a soft, rounded aluminium case and domed glass that runs to the edge;
 *   Ultra: brushed titanium with a raised polished rim around flat sapphire,
 *   a crown guard on the right and the orange Action button on the left;
 * - the Digital Crown is a ridged cylinder with an end cap;
 * - straps leave the lugs and curve away from you, so they narrow and darken
 *   towards their ends.
 * The glare on the glass is drawn over the live screen by <WatchGlass>.
 */
function Watch({ g, f, round, ultra, band }: { g: FrameGeometry; f: Finish; round: boolean; ultra: boolean; band: { type: BandType; hex: string } }) {
  const b = g.body;
  const metalBand = band.type === "milanese" || band.type === "link";
  const titanium = ultra;
  // Brushed titanium shows fine horizontal grain; aluminium is smooth with a soft bloom.
  const caseFill = titanium
    ? `repeating-linear-gradient(0deg, rgb(255 255 255 / 0.05) 0 1px, transparent 1px 3px), linear-gradient(155deg, ${f.light} 0%, ${f.mid} 32%, ${f.dark} 72%, ${f.mid} 100%)`
    : `radial-gradient(120% 90% at 25% 12%, ${f.light} 0%, ${f.mid} 38%, ${f.dark} 78%, ${f.dark} 100%)`;
  const caseShade = [
    "inset 0 1.5px 0.5px rgb(255 255 255 / 0.55)", // lit top edge
    "inset 2px 0 3px rgb(255 255 255 / 0.22)",
    "inset 0 -3px 5px rgb(0 0 0 / 0.38)", // shadowed underside
    "inset -4px 0 8px rgb(0 0 0 / 0.3)",
    "0 40px 50px -26px rgb(0 0 0 / 0.75)",
    "0 12px 18px -10px rgb(0 0 0 / 0.5)",
  ].join(", ");

  const strap = (r: FrameGeometry["base"], topSide: boolean) => {
    if (!r) return null;
    const tip = r.width * 0.2;
    return (
      <div className="absolute" style={{ left: r.left, top: r.top, width: r.width, height: r.height, perspective: r.height * 3, perspectiveOrigin: topSide ? "50% 100%" : "50% 0%" }}>
        <div
          className="absolute inset-0 overflow-hidden"
          style={{
            transformOrigin: topSide ? "50% 100%" : "50% 0%",
            transform: `rotateX(${topSide ? 16 : -16}deg)`,
            borderRadius: topSide ? `${tip}px ${tip}px 2px 2px` : `2px 2px ${tip}px ${tip}px`,
            boxShadow: metalBand ? "inset 0 0 0 1px rgb(0 0 0 / 0.25)" : "inset 0 0 0 0.5px rgb(0 0 0 / 0.2)",
            ...bandSurface(band.type, band.hex),
          }}
        >
          {/* rounded across its width, and falling away into shadow towards the end */}
          <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgb(0 0 0 / 0.38), rgb(0 0 0 / 0.06) 14%, rgb(255 255 255 / 0.1) 46%, rgb(0 0 0 / 0.04) 70%, rgb(0 0 0 / 0.42))" }} />
          <div className="absolute inset-0" style={{ background: `linear-gradient(${topSide ? "0deg" : "180deg"}, rgb(0 0 0 / 0.18), transparent 22%, transparent 55%, rgb(0 0 0 / 0.45))` }} />
          {/* sport band: pin holes below, and the pin on the strap above */}
          {band.type === "sport" && !topSide && (
            <div className="absolute inset-x-0 flex flex-col items-center" style={{ top: r.height * 0.34, gap: r.height * 0.07 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="rounded-full" style={{ width: r.width * 0.045, height: r.width * 0.045, background: "rgb(0 0 0 / 0.45)", boxShadow: "0 1px 0 rgb(255 255 255 / 0.15)" }} />
              ))}
            </div>
          )}
          {band.type === "sport" && topSide && (
            <span className="absolute left-1/2 -translate-x-1/2 rounded-full" style={{ top: r.height * 0.3, width: r.width * 0.06, height: r.width * 0.06, background: `linear-gradient(135deg, ${f.light}, ${f.dark})` }} />
          )}
          {/* loops: the tuck strap / hook */}
          {(band.type === "alpine" || band.type === "trail" || band.type === "sport-loop" || band.type === "braided") && topSide && (
            <div
              className="absolute inset-x-[12%] rounded-[3px]"
              style={{
                top: r.height * 0.42,
                height: Math.max(6, r.height * 0.07),
                background: band.type === "alpine" ? `linear-gradient(180deg, ${f.light}, ${f.dark})` : "rgb(0 0 0 / 0.28)",
                boxShadow: "0 1px 2px rgb(0 0 0 / 0.35)",
              }}
            />
          )}
        </div>
        {/* where the strap slides into the case */}
        <div className="absolute inset-x-[3%]" style={{ [topSide ? "bottom" : "top"]: 0, height: 7, background: "linear-gradient(90deg, rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.22) 50%, rgb(0 0 0 / 0.4))", borderRadius: 2 } as CSSProperties} />
      </div>
    );
  };

  const crownTop = b.top + b.height * (round ? 0.22 : ultra ? 0.2 : 0.18);
  const crownH = round ? b.height * 0.12 : b.height * (ultra ? 0.24 : 0.2);
  const crownW = (g.width - b.left - b.width) * 0.95;
  const buttonTop = b.top + b.height * (round ? 0.62 : ultra ? 0.56 : 0.5);
  const buttonH = b.height * (round ? 0.12 : ultra ? 0.2 : 0.26);
  return (
    <>
      {/* soft contact shadow under the whole watch */}
      <div className="absolute rounded-[50%]" style={{ left: b.left + b.width * 0.08, top: b.top + b.height * 0.55, width: b.width * 0.84, height: b.height * 0.6, background: "rgb(0 0 0 / 0.45)", filter: `blur(${b.width * 0.08}px)` }} />
      {strap(g.top, true)}
      {strap(g.base, false)}

      {/* Digital Crown: a ridged cylinder, lit from above, with an end cap */}
      <div className="absolute" style={{ left: b.left + b.width - 6, top: crownTop, width: crownW + 6, height: crownH, borderRadius: `3px ${crownH * 0.18}px ${crownH * 0.18}px 3px`, background: `repeating-linear-gradient(180deg, rgb(255 255 255 / 0.28) 0 1px, rgb(0 0 0 / 0.22) 1px 2.5px), linear-gradient(180deg, ${f.dark} 0%, ${f.light} 22%, ${f.mid} 55%, ${f.dark} 100%)`, boxShadow: "1px 1px 2px rgb(0 0 0 / 0.45)" }}>
        <div className="absolute inset-y-[6%] right-0 rounded-r-[40%]" style={{ width: Math.max(2, crownW * 0.18), background: `linear-gradient(180deg, ${f.light}, ${f.mid} 50%, ${f.dark})`, boxShadow: "inset 1px 0 1px rgb(255 255 255 / 0.35)" }} />
        {ultra && <div className="absolute inset-y-[18%] right-[22%] w-[2px] rounded-full" style={{ background: "#ff6a1a" }} />}
      </div>
      {/* side button */}
      <div className="absolute" style={{ left: b.left + b.width - 5, top: buttonTop, width: crownW * 0.55 + 5, height: buttonH, borderRadius: `2px ${crownW * 0.4}px ${crownW * 0.4}px 2px`, background: `linear-gradient(180deg, ${f.light}, ${f.mid} 40%, ${f.dark})`, boxShadow: "1px 1px 2px rgb(0 0 0 / 0.4)" }} />
      {/* Ultra: crown guard around the crown and button, and the orange Action button on the left */}
      {ultra && (
        <>
          <div className="absolute" style={{ left: b.left + b.width - 8, top: crownTop - b.height * 0.04, width: crownW * 0.5 + 8, height: buttonTop + buttonH - crownTop + b.height * 0.08, borderRadius: `4px ${crownW * 0.5}px ${crownW * 0.5}px 4px`, background: caseFill, boxShadow: "inset -2px 0 3px rgb(0 0 0 / 0.35), inset 0 1px 0 rgb(255 255 255 / 0.4)" }} />
          <div className="absolute" style={{ left: b.left - g.body.left * 0.9, top: b.top + b.height * 0.24, width: g.body.left * 0.9 + 6, height: b.height * 0.2, borderRadius: `${b.left}px 2px 2px ${b.left}px`, background: "linear-gradient(180deg, #ff8a3d, #f25c05 55%, #b73f00)", boxShadow: "-1px 1px 2px rgb(0 0 0 / 0.4)" }} />
        </>
      )}

      {/* the case */}
      <div className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: b.radius, background: caseFill, boxShadow: caseShade }}>
        {ultra ? (
          <>
            {/* raised, polished titanium rim protecting the flat sapphire */}
            <div className="absolute" style={{ inset: 3, borderRadius: Math.max(0, b.radius - 3), background: `linear-gradient(160deg, ${f.light}, ${f.mid} 45%, ${f.dark} 80%, ${f.mid})`, boxShadow: "inset 0 0 0 0.5px rgb(255 255 255 / 0.5), 0 0 0 0.5px rgb(0 0 0 / 0.35)" }} />
            <div className="absolute" style={{ inset: 6, borderRadius: Math.max(0, b.radius - 6), background: GLASS, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.9), inset 0 0 8px rgb(0 0 0 / 0.9)" }} />
          </>
        ) : (
          /* domed glass running almost to the edge, with a dark seam against the case */
          <div className="absolute" style={{ inset: 2.5, borderRadius: Math.max(0, b.radius - 2.5), background: GLASS, boxShadow: "0 0 0 0.75px rgb(0 0 0 / 0.55), inset 0 0 0 1px rgb(255 255 255 / 0.1), inset 0 0 10px 2px rgb(0 0 0 / 0.95)" }} />
        )}
      </div>
    </>
  );
}

/* ── Rendered watches ──
 * The Apple Watch and Galaxy Watch frames are rendered with Three.js at build time
 * (scripts/render-watches.mjs): each case in each colour, the glass reflections,
 * and each strap type in neutral light. Straps are coloured here: the strap colour,
 * multiplied by the rendered light and shade, plus the rendered sheen on top.
 */
type WatchShape = { kind: string; width: number; height: number; cases: string[]; bands: string[]; metal: string[] };
const RENDERS = watchRenders as { shapes: Record<string, WatchShape>; devices: Record<string, string> };

function watchAsset(key: string, file: string): string | null {
  try {
    return typeof chrome !== "undefined" && chrome.runtime?.getURL ? chrome.runtime.getURL(`watch/${key}/${file}`) : null;
  } catch {
    return null;
  }
}
function renderedWatch(id: string) {
  const key = RENDERS.devices[id];
  return key && watchAsset(key, "glare.webp") ? key : null;
}
const toRgb3 = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The rendered case colour closest to the one picked. */
function nearestCase(shape: WatchShape, hex: string) {
  const [r, g, b] = toRgb3(hex.toLowerCase());
  let best = shape.cases[0];
  let dist = Infinity;
  for (const c of shape.cases) {
    const [r2, g2, b2] = toRgb3(c);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < dist) [best, dist] = [c, d];
  }
  return best;
}

function RenderedWatch({ id, g, caseHex, band }: { id: string; g: FrameGeometry; caseHex: string; band: { type: BandType; hex: string } }) {
  const key = RENDERS.devices[id];
  const shape = RENDERS.shapes[key];
  const b = g.body;
  const type = shape.bands.includes(band.type) ? band.type : shape.bands[0];
  const metal = shape.metal.includes(type);
  const box: CSSProperties = { position: "absolute", left: 0, top: 0, width: shape.width, height: shape.height };
  const strap = (side: "top" | "bottom") => {
    const shade = watchAsset(key, `band-${type}-${side}-${metal ? "metal" : "diffuse"}.webp`)!;
    const sheen = metal ? null : watchAsset(key, `band-${type}-${side}-specular.webp`);
    return (
      <div
        style={{
          ...box,
          backgroundColor: band.hex,
          backgroundImage: sheen ? `url("${sheen}"), url("${shade}")` : `url("${shade}")`,
          backgroundSize: "100% 100%",
          backgroundBlendMode: sheen ? "screen, multiply" : "multiply",
          maskImage: `url("${shade}")`,
          maskSize: "100% 100%",
          WebkitMaskImage: `url("${shade}")`,
          WebkitMaskSize: "100% 100%",
        }}
      />
    );
  };
  return (
    <>
      <div className="absolute rounded-[50%]" style={{ left: b.left + b.width * 0.08, top: b.top + b.height * 0.55, width: b.width * 0.84, height: b.height * 0.6, background: "rgb(0 0 0 / 0.45)", filter: `blur(${b.width * 0.08}px)` }} />
      {strap("top")}
      {strap("bottom")}
      <img src={watchAsset(key, `case-${nearestCase(shape, caseHex).slice(1)}.webp`)!} alt="" draggable={false} style={box} />
    </>
  );
}

/** The rendered reflections on the glass, over the live screen (never blocks clicks). */
function RenderedGlare({ id }: { id: string }) {
  const key = RENDERS.devices[id];
  const shape = RENDERS.shapes[key];
  return <img src={watchAsset(key, "glare.webp")!} alt="" draggable={false} className="pointer-events-none absolute" style={{ left: 0, top: 0, width: shape.width, height: shape.height, mixBlendMode: "screen", opacity: 0.32, zIndex: 2 }} />;
}

/** Reflections on the watch glass, drawn over the live screen (they never block clicks). */
function WatchGlass({ g, ultra, round }: { g: FrameGeometry; ultra: boolean; round: boolean }) {
  const b = g.body;
  const inset = ultra ? 6 : 2.5;
  return (
    <div className="pointer-events-none absolute overflow-hidden" style={{ left: b.left + inset, top: b.top + inset, width: b.width - inset * 2, height: b.height - inset * 2, borderRadius: Math.max(0, b.radius - inset), zIndex: 2 }}>
      {ultra ? (
        // flat sapphire: one clean diagonal reflection
        <div className="absolute inset-0" style={{ background: "linear-gradient(125deg, rgb(255 255 255 / 0.13) 0%, rgb(255 255 255 / 0.05) 28%, transparent 29%, transparent 100%)" }} />
      ) : (
        <>
          {/* domed glass: light bends along the curved edge, brightest top left */}
          <div className="absolute inset-0" style={{ borderRadius: "inherit", boxShadow: `inset 0 0 0 ${round ? 2 : 1.5}px rgb(255 255 255 / 0.1), inset 3px 4px 6px -2px rgb(255 255 255 / 0.2)` }} />
          <div className="absolute" style={{ left: "-10%", top: "-35%", width: "85%", height: "75%", borderRadius: "50%", background: "radial-gradient(closest-side, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.04) 60%, transparent)" }} />
        </>
      )}
    </div>
  );
}

function HomeView({ g, f }: { g: FrameGeometry; f: Finish }) {
  const b = g.body;
  const base = g.base!;
  return (
    <>
      <div className="absolute rounded-[50%]" style={{ left: base.left - base.width * 0.05, top: base.top + base.height - 16, width: base.width * 1.1, height: 30, background: "rgb(0 0 0 / 0.5)", filter: "blur(14px)" }} />
      {/* fabric-covered speaker base */}
      <div
        className="absolute"
        style={{
          left: base.left,
          top: base.top,
          width: base.width,
          height: base.height,
          borderRadius: `${base.width * 0.12}px ${base.width * 0.12}px ${base.width * 0.48}px ${base.width * 0.48}px / ${base.height * 0.2}px ${base.height * 0.2}px ${base.height * 0.55}px ${base.height * 0.55}px`,
          backgroundColor: f.mid,
          backgroundImage: `radial-gradient(rgb(0 0 0 / 0.18) 0.9px, transparent 1.3px), linear-gradient(90deg, rgb(0 0 0 / 0.25), transparent 25%, transparent 75%, rgb(0 0 0 / 0.25))`,
          backgroundSize: "5px 5px, 100% 100%",
        }}
      />
      <div className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, borderRadius: b.radius, background: metal(f), padding: 3, boxShadow: "0 30px 50px -28px rgb(0 0 0 / 0.65)" }}>
        <div className="size-full" style={{ borderRadius: b.radius - 3, background: GLASS }} />
      </div>
    </>
  );
}

function Speaker({ g }: { g: FrameGeometry }) {
  const o = g.base!;
  const b = g.body;
  return (
    <>
      <div
        className="absolute rounded-full"
        style={{
          left: o.left,
          top: o.top,
          width: o.width,
          height: o.height,
          backgroundColor: "#d9d9dc",
          backgroundImage: "radial-gradient(rgb(0 0 0 / 0.16) 0.9px, transparent 1.3px), radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.55), transparent 60%)",
          backgroundSize: "5px 5px, 100% 100%",
          boxShadow: "inset 0 -20px 40px rgb(0 0 0 / 0.18), 0 40px 60px -30px rgb(0 0 0 / 0.6)",
        }}
      />
      <div className="absolute rounded-full" style={{ left: b.left, top: b.top, width: b.width, height: b.height, background: "radial-gradient(circle at 40% 30%, #2a2a2e, #050506 70%)", boxShadow: "0 0 0 2px rgb(255 255 255 / 0.4)" }} />
    </>
  );
}

/* ───────────────────────────── screen overlays ───────────────────────────── */

function Cutouts({ device, viewport, landscape }: { device: DeviceProfile; viewport: Size; landscape: boolean }) {
  const style = device.frame.style;
  const lens = <span className="absolute top-1/2 size-[11px] -translate-y-1/2 rounded-full" style={{ right: 14, background: "radial-gradient(circle at 35% 35%, #26304a, #07070a 65%)" }} />;
  const common = "pointer-events-none absolute z-20 bg-black";
  if (style === "island") {
    const long = 124;
    const short = 36;
    return landscape ? (
      <div className={common} style={{ left: 11, top: viewport.height / 2 - long / 2, width: short, height: long, borderRadius: short }} />
    ) : (
      <div className={common} style={{ top: 11, left: viewport.width / 2 - long / 2, width: long, height: short, borderRadius: short }}>
        {lens}
      </div>
    );
  }
  if (style === "notch") {
    const long = Math.round(Math.min(viewport.width, viewport.height) * 0.42);
    return landscape ? (
      <div className={common} style={{ left: 0, top: viewport.height / 2 - long / 2, width: 31, height: long, borderRadius: "0 22px 22px 0" }} />
    ) : (
      <div className={common} style={{ top: 0, left: viewport.width / 2 - long / 2, width: long, height: 31, borderRadius: "0 0 22px 22px" }} />
    );
  }
  if (style === "punch-hole") {
    const d = 12;
    const pos = landscape ? { left: 12, top: viewport.height / 2 - d / 2 } : { top: 10, left: viewport.width / 2 - d / 2 };
    return <div className={`${common} rounded-full`} style={{ ...pos, width: d, height: d, boxShadow: "0 0 0 1.5px rgb(30 30 34)" }} />;
  }
  if (style === "foldable") {
    return landscape || viewport.width > viewport.height ? (
      <div className="pointer-events-none absolute inset-y-0 z-20 w-8" style={{ left: viewport.width / 2 - 16, background: "linear-gradient(90deg, transparent, rgb(0 0 0 / 0.07) 45%, rgb(255 255 255 / 0.08) 55%, transparent)" }} />
    ) : (
      <div className="pointer-events-none absolute inset-x-0 z-20 h-8" style={{ top: viewport.height / 2 - 16, background: "linear-gradient(180deg, transparent, rgb(0 0 0 / 0.07) 45%, rgb(255 255 255 / 0.08) 55%, transparent)" }} />
    );
  }
  if (style === "laptop" && device.frame.notch) {
    const w = Math.min(200, viewport.width * 0.13);
    return <div className={common} style={{ top: 0, left: viewport.width / 2 - w / 2, width: w, height: 32, borderRadius: "0 0 10px 10px" }} />;
  }
  return null;
}

function HomeIndicator({ kind, tone }: { kind: SystemBars["kind"]; tone: "light" | "dark" }) {
  const color = tone === "light" ? "rgb(255 255 255 / 0.85)" : "rgb(0 0 0 / 0.8)";
  const w = kind === "android" ? 108 : 134;
  return <div className="pointer-events-none absolute bottom-2 left-1/2 z-20 h-[5px] -translate-x-1/2 rounded-full mix-blend-normal" style={{ width: w, background: color }} />;
}

/* ───────────────────────────── system bars ───────────────────────────── */

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

const font = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

function TopBar({ bars, width, tone, device }: { bars: SystemBars; width: number; tone: "light" | "dark"; device: DeviceProfile }) {
  const now = useClock();
  const hhmm = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: false });
  const fg = tone === "light" ? "#fff" : "#000";
  const bg = tone === "light" ? "#000" : "#fff";

  if (bars.kind === "macos") {
    const day = now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    return (
      <div className="flex shrink-0 items-center justify-between px-4 text-[13px]" style={{ height: bars.top, background: "rgb(236 236 238)", color: "#1d1d1f", fontFamily: font }}>
        <div className="flex items-center gap-5">
          <svg width="13" height="15" viewBox="0 0 17 20" aria-hidden fill="#1d1d1f">
            <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.4c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.7-1-2.7-4.1zM11.5 3c.7-.9 1.2-2 1.1-3.1-1 0-2.2.7-2.9 1.6-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.8-1.5z" />
          </svg>
          <span className="font-semibold">Chrome</span>
          {["File", "Edit", "View", "History", "Bookmarks", "Window", "Help"].map((m) => (
            <span key={m} className="hidden sm:inline">
              {m}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3.5">
          <WifiIcon color="#1d1d20" />
          <BatteryIcon color="#1d1d20" />
          <span>
            {day} {hhmm}
          </span>
        </div>
      </div>
    );
  }

  if (bars.kind === "android") {
    return (
      <div className="flex shrink-0 items-center justify-between px-5 text-[13px] font-medium" style={{ height: bars.top, background: bg, color: fg, fontFamily: "Roboto, " + font }}>
        <span>{hhmm}</span>
        <div className="flex items-center gap-1.5">
          <WifiIcon color={fg} />
          <SignalIcon color={fg} />
          <BatteryIcon color={fg} />
        </div>
      </div>
    );
  }

  if (bars.kind === "ipados") {
    return (
      <div className="flex shrink-0 items-center justify-between px-5 text-[12px] font-semibold" style={{ height: bars.top, background: bg, color: fg, fontFamily: font }}>
        <span>
          {hhmm} <span className="font-normal">{now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <WifiIcon color={fg} />
          <BatteryIcon color={fg} />
        </div>
      </div>
    );
  }

  // iOS. Time and icons sit either side of the island / notch.
  const island = device.frame.style === "island" || device.frame.style === "foldable";
  const pad = island ? Math.max(28, width * 0.08) : 22;
  return (
    <div className="flex shrink-0 items-center justify-between text-[16px] font-semibold" style={{ height: bars.top, paddingLeft: pad + 8, paddingRight: pad, paddingTop: island ? 6 : 0, background: bg, color: fg, fontFamily: font }}>
      <span className="tracking-tight">{hhmm}</span>
      <div className="flex items-center gap-1.5">
        <SignalIcon color={fg} />
        <WifiIcon color={fg} />
        <BatteryIcon color={fg} />
      </div>
    </div>
  );
}

function Taskbar({ height }: { height: number }) {
  const now = useClock();
  const icon = "relative flex size-10 items-center justify-center rounded-md";
  return (
    <div className="flex shrink-0 items-center justify-between px-3 text-[12px] text-white" style={{ height, background: "rgb(28 30 36 / 0.94)", fontFamily: "'Segoe UI', " + font, borderTop: "1px solid rgb(255 255 255 / 0.07)" }}>
      <div className="flex w-40 items-center gap-2 text-[11px] text-white/80">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="6" fill="#f6c343" />
          <path d="M5 17a5 5 0 0 1 4-7 6 6 0 0 1 11 2 4 4 0 0 1-1 8H8a3 3 0 0 1-3-3z" fill="#e8edf4" />
        </svg>
        <span>21°C · Sunny</span>
      </div>
      <div className="flex items-center gap-0.5">
        {/* Start */}
        <span className={icon} style={{ background: "rgb(255 255 255 / 0.06)" }}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
            <defs>
              <linearGradient id="es-win" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#3fb5ff" />
                <stop offset="1" stopColor="#0a67d6" />
              </linearGradient>
            </defs>
            <rect x="1" y="1" width="8.4" height="8.4" rx="1" fill="url(#es-win)" />
            <rect x="10.6" y="1" width="8.4" height="8.4" rx="1" fill="url(#es-win)" />
            <rect x="1" y="10.6" width="8.4" height="8.4" rx="1" fill="url(#es-win)" />
            <rect x="10.6" y="10.6" width="8.4" height="8.4" rx="1" fill="url(#es-win)" />
          </svg>
        </span>
        {/* Search */}
        <span className="mx-1 flex h-8 w-36 items-center gap-2 rounded-full px-3 text-[12px] text-white/70" style={{ background: "rgb(255 255 255 / 0.09)" }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5 14 14" strokeLinecap="round" />
          </svg>
          Search
        </span>
        {/* File Explorer */}
        <span className={icon}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h5l2 2h10A1.5 1.5 0 0 1 22 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18z" fill="#f2b632" />
            <path d="M2 9.5h20V18a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18z" fill="#ffd35c" />
          </svg>
        </span>
        {/* Browser (active) */}
        <span className={icon} style={{ background: "rgb(255 255 255 / 0.08)" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="10" fill="#db4437" />
            <path d="M12 2a10 10 0 0 1 8.66 5H12a5 5 0 0 0-4.33 2.5L3.34 7A10 10 0 0 1 12 2z" fill="#db4437" />
            <path d="M3.34 7l4.33 7.5A5 5 0 0 0 12 17l-4.33 4.73A10 10 0 0 1 3.34 7z" fill="#0f9d58" />
            <path d="M20.66 7A10 10 0 0 1 7.67 21.73L12 17a5 5 0 0 0 4.33-7.5z" fill="#ffcd40" />
            <circle cx="12" cy="12" r="4" fill="#fff" />
            <circle cx="12" cy="12" r="3.1" fill="#4285f4" />
          </svg>
          <span className="absolute mt-9 h-[3px] w-4 rounded-full bg-[#5fb2ff]" />
        </span>
        {/* Mail */}
        <span className={icon}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <rect x="2" y="5" width="20" height="14" rx="2" fill="#1f7ae0" />
            <path d="m3 7 9 6 9-6" fill="none" stroke="#cfe6ff" strokeWidth="1.6" />
          </svg>
        </span>
        {/* Store */}
        <span className={icon}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <path d="M4 8h16l-1 12H5z" fill="#2b2f3a" stroke="#8ab4f8" strokeWidth="1" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="#8ab4f8" strokeWidth="1.4" />
            <rect x="8" y="11" width="3.4" height="3.4" fill="#f25022" />
            <rect x="12.6" y="11" width="3.4" height="3.4" fill="#7fba00" />
            <rect x="8" y="15.2" width="3.4" height="3.4" fill="#00a4ef" />
            <rect x="12.6" y="15.2" width="3.4" height="3.4" fill="#ffb900" />
          </svg>
        </span>
      </div>
      <div className="flex w-40 items-center justify-end gap-3">
        <WifiIcon color="#fff" />
        <BatteryIcon color="#fff" />
        <div className="text-right leading-tight">
          <div>{now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</div>
          <div className="text-[11px] text-white/75">{now.toLocaleDateString()}</div>
        </div>
      </div>
    </div>
  );
}

/** Maker's marks on laptop chins, drawn as type so no logo files are bundled. */
function BrandMark({ brand, left, top, width, height }: { brand: NonNullable<DeviceProfile["frame"]["brand"]>; left: number; top: number; width: number; height: number }) {
  const size = Math.max(11, height * 0.42);
  const wrap: CSSProperties = { left, top, width, height };
  if (brand === "dell") {
    return (
      <div className="absolute flex items-center justify-center" style={wrap}>
        <span className="flex items-center justify-center rounded-full font-bold tracking-tight" style={{ width: size * 2.3, height: size * 2.3 * 0.62, fontSize: size * 0.62, color: "#9a9aa0", border: `${Math.max(1, size * 0.08)}px solid #8a8a90`, fontFamily: "Arial, sans-serif" }}>
          DELL
        </span>
      </div>
    );
  }
  if (brand === "hp") {
    return (
      <div className="absolute flex items-center justify-center" style={wrap}>
        <span className="flex items-center justify-center rounded-full font-bold italic" style={{ width: size * 1.35, height: size * 1.35, fontSize: size * 0.78, color: "#111", background: "#b5b6ba", fontFamily: "Arial, sans-serif" }}>
          hp
        </span>
      </div>
    );
  }
  if (brand === "thinkpad") {
    return (
      <div className="absolute flex items-center" style={{ ...wrap, paddingLeft: width * 0.05 }}>
        <span className="relative font-semibold" style={{ fontSize: size * 0.85, color: "#c9c9cc", fontFamily: "Arial, sans-serif", letterSpacing: "-0.01em" }}>
          Th
          <span className="relative">
            ı<span className="absolute rounded-full" style={{ left: "0.02em", top: "0.05em", width: "0.22em", height: "0.22em", background: "#e2231a" }} />
          </span>
          nkPad
        </span>
      </div>
    );
  }
  if (brand === "asus") {
    return (
      <div className="absolute flex items-center justify-center" style={wrap}>
        <span className="font-bold" style={{ fontSize: size * 0.8, color: "#9ea3ab", letterSpacing: "0.12em", fontFamily: "Arial, sans-serif" }}>
          ASUS
        </span>
      </div>
    );
  }
  // surface: four-square mark
  return (
    <div className="absolute flex items-center justify-center" style={wrap}>
      <span className="grid grid-cols-2 gap-[1.5px]" style={{ width: size * 0.9, height: size * 0.9 }}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} style={{ background: "#8d8f94" }} />
        ))}
      </span>
    </div>
  );
}

function SignalIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={i * 4.6} y={9 - i * 3} width="3.2" height={3 + i * 3} rx="0.9" fill={color} />
      ))}
    </svg>
  );
}

function WifiIcon({ color }: { color: string }) {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round">
      <path d="M1.5 4.2a9.5 9.5 0 0 1 13 0" />
      <path d="M4 6.9a6 6 0 0 1 8 0" />
      <circle cx="8" cy="10" r="1.2" fill={color} stroke="none" />
    </svg>
  );
}

function BatteryIcon({ color }: { color: string }) {
  return (
    <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden>
      <rect x="0.75" y="0.75" width="22" height="10.5" rx="3.2" fill="none" stroke={color} strokeOpacity="0.45" strokeWidth="1.2" />
      <rect x="2.4" y="2.4" width="17" height="7.2" rx="1.8" fill={color} />
      <rect x="23.8" y="4" width="1.6" height="4" rx="0.8" fill={color} fillOpacity="0.45" />
    </svg>
  );
}
