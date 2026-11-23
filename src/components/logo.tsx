import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

/**
 * The EveryScreen mark: three nested screens (desktop, tablet, phone) sharing
 * a baseline, drawn as a single monochrome glyph so it works at 16 px.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <defs>
        <linearGradient id="es-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f97ff" />
          <stop offset="1" stopColor="#1f5fe0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#es-logo)" />
      <rect x="4.5" y="8" width="17" height="12" rx="1.8" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M3 22.5h14" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <rect x="18" y="11" width="10" height="16" rx="2.4" fill="#2a6ef0" stroke="#fff" strokeWidth="2" />
      <rect x="21.3" y="13.3" width="3.4" height="1.4" rx="0.7" fill="#fff" />
    </svg>
  );
}

export function Logo({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {showName && <span className="text-[15px] font-semibold tracking-tight">{BRAND.name}</span>}
    </span>
  );
}
