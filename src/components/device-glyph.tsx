import type { DeviceProfile } from "@/devices/schema";
import { luminance } from "@/lib/colors";
import { cn } from "@/lib/utils";

type GlyphDevice = Pick<DeviceProfile, "id" | "name" | "manufacturer" | "viewport" | "frame" | "category" | "defaultOrientation" | "colors" | "bands" | "fold">;

/**
 * A small drawing that makes each device recognisable at a glance: phones are
 * drawn from the back (camera layouts differ by maker), Macs with their notch,
 * iMacs with their coloured chin. Tinted with the device's own colour.
 */
export function DeviceGlyph({ device, className, tint = true }: { device: GlyphDevice; className?: string; tint?: boolean }) {
  const hex = tint ? (device.colors?.[0]?.hex ?? "#8e8e93") : "#8e8e93";
  const light = luminance(hex) > 0.55;
  const fill = hex;
  const line = light ? "rgb(0 0 0 / 0.35)" : "rgb(255 255 255 / 0.18)";
  const lens = "#121216";
  const cls = cn("size-10", className);
  const name = device.name.toLowerCase();
  const maker = device.manufacturer.toLowerCase();
  const style = device.frame.style;

  const svg = (children: React.ReactNode) => (
    <svg viewBox="0 0 40 40" className={cls} aria-hidden>
      {children}
    </svg>
  );

  // Foldables: an open book.
  if (device.fold) {
    return svg(
      <>
        <rect x="5" y="9" width="30" height="22" rx="3.5" fill={fill} stroke={line} />
        <line x1="20" y1="9" x2="20" y2="31" stroke={light ? "rgb(0 0 0 / 0.3)" : "rgb(255 255 255 / 0.3)"} />
        <rect x="8" y="12" width="7" height="6" rx="2" fill={lens} />
      </>,
    );
  }

  if (device.category === "phone") {
    const isFlip = /flip|razr/.test(name);
    const body = <rect x="12" y="4" width="16" height="32" rx="4.5" fill={fill} stroke={line} />;
    if (isFlip) {
      return svg(
        <>
          {body}
          <line x1="12" y1="20" x2="28" y2="20" stroke={line} />
          <rect x="14" y="6.5" width="12" height="11" rx="2.5" fill={lens} />
        </>,
      );
    }
    if (maker === "apple") {
      if (/air/.test(name))
        return svg(
          <>
            {body}
            <rect x="12.5" y="6" width="15" height="5" rx="2.5" fill={lens} opacity="0.85" />
            <circle cx="16" cy="8.5" r="1.4" fill="#2b3550" />
          </>,
        );
      if (/pro/.test(name))
        return svg(
          <>
            {body}
            <rect x="14" y="6" width="9.5" height="9.5" rx="2.6" fill={light ? "rgb(0 0 0 / 0.12)" : "rgb(255 255 255 / 0.12)"} />
            <circle cx="16.6" cy="8.6" r="1.7" fill={lens} />
            <circle cx="16.6" cy="12.9" r="1.7" fill={lens} />
            <circle cx="20.8" cy="10.75" r="1.7" fill={lens} />
          </>,
        );
      if (/se/.test(name))
        return svg(
          <>
            {body}
            <circle cx="16.5" cy="8.5" r="1.7" fill={lens} />
          </>,
        );
      return svg(
        <>
          {body}
          <rect x="14.2" y="6" width="5" height="9" rx="2.5" fill={light ? "rgb(0 0 0 / 0.12)" : "rgb(255 255 255 / 0.12)"} />
          <circle cx="16.7" cy="8.5" r="1.6" fill={lens} />
          <circle cx="16.7" cy="12.5" r="1.6" fill={lens} />
        </>,
      );
    }
    if (maker === "google")
      return svg(
        <>
          {body}
          <rect x="12" y="8" width="16" height="5" rx="2.5" fill={lens} opacity="0.9" />
          <circle cx="16" cy="10.5" r="1.3" fill="#2b3550" />
          <circle cx="20" cy="10.5" r="1.3" fill="#2b3550" />
        </>,
      );
    if (maker === "samsung")
      return svg(
        <>
          <rect x="12" y="4" width="16" height="32" rx={/ultra/.test(name) ? 2 : 4} fill={fill} stroke={line} />
          {[7.5, 11.5, 15.5].map((y) => (
            <circle key={y} cx="15.5" cy={y} r="1.6" fill={lens} />
          ))}
        </>,
      );
    if (maker === "nothing")
      return svg(
        <>
          {body}
          <rect x="15" y="7" width="7" height="5" rx="2" fill={lens} />
          <path d="M15 17h10M15 21h7M17 27h8" stroke={light ? "#111" : "#fff"} strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
        </>,
      );
    // OnePlus, Xiaomi, Oppo, vivo, Motorola: large round camera island
    return svg(
      <>
        {body}
        <circle cx={maker === "oneplus" ? 17.5 : 20} cy="11" r="4.6" fill={lens} />
        <circle cx={maker === "oneplus" ? 17.5 : 20} cy="11" r="1.6" fill="#2b3550" />
      </>,
    );
  }

  if (device.category === "tablet") {
    const landscape = device.viewport.width > device.viewport.height;
    const w = landscape ? 32 : 24;
    const h = landscape ? 23 : 31;
    return svg(
      <>
        <rect x={(40 - w) / 2} y={(40 - h) / 2} width={w} height={h} rx="3" fill={fill} stroke={line} />
        <rect x={(40 - w) / 2 + 2.2} y={(40 - h) / 2 + 2.2} width={w - 4.4} height={h - 4.4} rx="1.5" fill="#101014" />
      </>,
    );
  }

  if (style === "laptop") {
    const mac = maker === "apple";
    const thinkpad = /thinkpad/.test(name);
    return svg(
      <>
        <rect x="7" y="8" width="26" height="18" rx="2" fill={thinkpad ? "#1f1f21" : fill} stroke={line} />
        <rect x="8.6" y="9.6" width="22.8" height="15" rx="1" fill="#101014" />
        {mac && device.frame.notch && <rect x="18" y="9.6" width="4" height="1.8" rx="0.6" fill="#000" />}
        <path d="M4 27.5h32l-1.6 2.6H5.6z" fill={thinkpad ? "#2a2a2c" : fill} stroke={line} />
        {thinkpad && <circle cx="30" cy="22" r="0.9" fill="#e2231a" />}
      </>,
    );
  }

  if (style === "imac") {
    return svg(
      <>
        <rect x="6" y="7" width="28" height="21" rx="1.8" fill="#f4f4f2" stroke={line} />
        <rect x="7.5" y="8.5" width="25" height="14" fill="#101014" />
        <rect x="6" y="23.6" width="28" height="4.4" fill={fill} />
        <path d="M16.5 28h7l1.2 5h-9.4z" fill={fill} />
      </>,
    );
  }

  if (style === "monitor" || style === "tv") {
    const apple = maker === "apple";
    return svg(
      <>
        <rect x="5" y="8" width="30" height="19" rx="1.5" fill={apple ? "#d9dadc" : "#1f1f21"} stroke={line} />
        <rect x="6.3" y="9.3" width="27.4" height="16.4" fill="#101014" />
        {style === "tv" ? <path d="M14 27l-2 4M26 27l2 4" stroke="#6b6b70" strokeWidth="1.5" strokeLinecap="round" /> : <path d="M18 27h4l1 5h-6z" fill={apple ? "#c7c8cb" : "#3a3a3d"} />}
      </>,
    );
  }

  if (style === "watch" || style === "round") {
    const bandHex = device.bands?.[0]?.colors[0]?.hex ?? fill;
    return svg(
      <>
        <rect x="14" y="2" width="12" height="36" rx="3" fill={bandHex} />
        {style === "round" ? <circle cx="20" cy="20" r="9" fill={fill} stroke={line} /> : <rect x="11.5" y="10.5" width="17" height="19" rx="5" fill={fill} stroke={line} />}
        {style === "round" ? <circle cx="20" cy="20" r="6.8" fill="#101014" /> : <rect x="13.3" y="12.3" width="13.4" height="15.4" rx="3.6" fill="#101014" />}
        <rect x="28.6" y="16" width="1.8" height="4" rx="0.9" fill={fill} />
      </>,
    );
  }

  if (style === "homeview") {
    return svg(
      <>
        <path d="M13 26h14l2.5 9h-19z" fill={fill} stroke={line} />
        <rect x="9" y="5" width="22" height="22" rx="4" fill={fill} stroke={line} />
        <rect x="11" y="7" width="18" height="18" rx="2.6" fill="#101014" />
      </>,
    );
  }

  if (style === "smart-display") {
    return svg(
      <>
        <path d="M9 22h22l3 10H6z" fill={fill} stroke={line} />
        <rect x="6" y="9" width="28" height="17" rx="2.2" fill="#101014" stroke={line} />
      </>,
    );
  }

  return svg(<rect x="6" y="9" width="28" height="22" rx="2" fill="#101014" stroke={line} />);
}
