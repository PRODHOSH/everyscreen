import type { FrameStyle, Size } from "@/devices/schema";

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FrameGeometry {
  /** Total footprint of the drawing in device CSS px (frame, stand, bands…). */
  width: number;
  height: number;
  /** The screen. Always exactly the device viewport. */
  screen: Rect & { radius: number };
  /** The part that holds the screen: phone shell, laptop lid, monitor panel, watch case. */
  body: Rect & { radius: number };
  /** Laptop deck / monitor or TV stand / iMac stand / speaker base / watch bands. */
  base?: Rect;
  /** Extra band area above the body (watch straps). */
  top?: Rect;
}

/**
 * Lays out a device drawing. The screen rectangle is the CSS viewport, untouched;
 * every frame is built outward from it, so frames can never distort layout.
 */
export function frameGeometry(style: FrameStyle, viewport: Size, bezel: number, cornerRadius: number, showFrame: boolean): FrameGeometry {
  const { width: w, height: h } = viewport;
  const landscape = w > h;
  const short = Math.min(w, h);

  if (!showFrame || style === "none") {
    const r = style === "round" || style === "speaker" ? short / 2 : showFrame ? cornerRadius : 0;
    const rect = { left: 0, top: 0, width: w, height: h };
    return { width: w, height: h, screen: { ...rect, radius: r }, body: { ...rect, radius: r } };
  }

  switch (style) {
    case "home-button":
    case "tablet-home-button": {
      const chin = style === "home-button" ? Math.round(short * 0.27) : Math.round(short * 0.09);
      const bw = landscape ? w + chin * 2 : w + bezel * 2;
      const bh = landscape ? h + bezel * 2 : h + chin * 2;
      return {
        width: bw,
        height: bh,
        screen: { left: landscape ? chin : bezel, top: landscape ? bezel : chin, width: w, height: h, radius: cornerRadius },
        body: { left: 0, top: 0, width: bw, height: bh, radius: style === "home-button" ? Math.round(short * 0.15) : Math.round(short * 0.05) },
      };
    }

    case "laptop": {
      const side = bezel;
      const topB = Math.round(bezel * 1.25);
      const chin = Math.round(bezel * 1.9);
      const lidW = w + side * 2;
      const lidH = h + topB + chin;
      const deckH = Math.max(14, Math.round(lidW * 0.022));
      const deckW = Math.round(lidW * 1.16);
      const off = Math.round((deckW - lidW) / 2);
      return {
        width: deckW,
        height: lidH + deckH,
        screen: { left: off + side, top: topB, width: w, height: h, radius: Math.max(0, cornerRadius - 6) },
        body: { left: off, top: 0, width: lidW, height: lidH, radius: cornerRadius + 6 },
        base: { left: 0, top: lidH - 2, width: deckW, height: deckH + 2 },
      };
    }

    case "monitor": {
      const chin = Math.round(bezel * 1.2);
      const pw = w + bezel * 2;
      const ph = h + bezel + chin;
      const standH = Math.round(Math.min(Math.max(h * 0.2, 70), 300));
      return {
        width: pw,
        height: ph + standH,
        screen: { left: bezel, top: bezel, width: w, height: h, radius: 0 },
        body: { left: 0, top: 0, width: pw, height: ph, radius: cornerRadius + 4 },
        base: { left: 0, top: ph, width: pw, height: standH },
      };
    }

    case "imac": {
      const chin = Math.round(h * 0.17);
      const pw = w + bezel * 2;
      const ph = h + bezel + chin;
      const standH = Math.round(h * 0.2);
      return {
        width: pw,
        height: ph + standH,
        screen: { left: bezel, top: bezel, width: w, height: h, radius: 0 },
        body: { left: 0, top: 0, width: pw, height: ph, radius: Math.round(bezel * 0.9) },
        base: { left: 0, top: ph, width: pw, height: standH },
      };
    }

    case "tv": {
      const pw = w + bezel * 2;
      const ph = h + bezel * 2;
      const standH = Math.round(Math.max(h * 0.09, 40));
      return {
        width: pw,
        height: ph + standH,
        screen: { left: bezel, top: bezel, width: w, height: h, radius: 0 },
        body: { left: 0, top: 0, width: pw, height: ph, radius: 6 },
        base: { left: 0, top: ph, width: pw, height: standH },
      };
    }

    case "homeview": {
      // Square screen floating above a round speaker base.
      const pw = w + bezel * 2;
      const ph = h + bezel * 2;
      const baseH = Math.round(h * 0.42);
      return {
        width: pw,
        height: ph + baseH,
        screen: { left: bezel, top: bezel, width: w, height: h, radius: cornerRadius },
        body: { left: 0, top: 0, width: pw, height: ph, radius: cornerRadius + bezel },
        base: { left: pw * 0.16, top: ph - 6, width: pw * 0.68, height: baseH + 6 },
      };
    }

    case "smart-display": {
      const pw = w + bezel * 2;
      const ph = h + bezel * 2;
      const baseH = Math.round(h * 0.2);
      return {
        width: pw,
        height: ph + baseH,
        screen: { left: bezel, top: bezel, width: w, height: h, radius: cornerRadius },
        body: { left: 0, top: 0, width: pw, height: ph, radius: cornerRadius + bezel },
        base: { left: 0, top: ph, width: pw, height: baseH },
      };
    }

    case "watch":
    case "round": {
      // Case, plus straps above and below. Crown/buttons stick out on the right.
      // A little room on the left too, for the Ultra's Action button.
      const cw = w + bezel * 2;
      const ch = h + bezel * 2;
      const strapH = Math.round(ch * 0.55);
      const crown = Math.round(cw * 0.08);
      const lead = Math.round(cw * 0.035);
      const radius = style === "round" ? cw / 2 : cornerRadius + bezel;
      return {
        width: lead + cw + crown,
        height: ch + strapH * 2,
        screen: { left: lead + bezel, top: strapH + bezel, width: w, height: h, radius: style === "round" ? w / 2 : cornerRadius },
        body: { left: lead, top: strapH, width: cw, height: ch, radius },
        top: { left: lead + cw * 0.12, top: 0, width: cw * 0.76, height: strapH + 10 },
        base: { left: lead + cw * 0.12, top: strapH + ch - 10, width: cw * 0.76, height: strapH + 10 },
      };
    }

    case "speaker": {
      // Seen from above: round display set into a fabric-covered body.
      const d = short + bezel * 2;
      const outer = Math.round(d * 1.38);
      const pad = (outer - d) / 2;
      return {
        width: outer,
        height: outer,
        screen: { left: pad + bezel, top: pad + bezel, width: w, height: h, radius: short / 2 },
        body: { left: pad, top: pad, width: d, height: d, radius: d / 2 },
        base: { left: 0, top: 0, width: outer, height: outer },
      };
    }

    default: {
      // island, notch, punch-hole, foldable, tablet: even bezel all round
      const bw = w + bezel * 2;
      const bh = h + bezel * 2;
      return {
        width: bw,
        height: bh,
        screen: { left: bezel, top: bezel, width: w, height: h, radius: cornerRadius },
        body: { left: 0, top: 0, width: bw, height: bh, radius: cornerRadius + bezel },
      };
    }
  }
}

/**
 * Splits devices into rows that fit `availableWidth` at `scale`, in order.
 * Used both to compute "fit" and to render, so the two can never disagree.
 */
export function packRows(footprints: Size[], scale: number, availableWidth: number, gap: number, minWidth = 0): number[][] {
  const rows: number[][] = [];
  let rowW = 0;
  footprints.forEach((f, i) => {
    // A device is never narrower than its name label underneath.
    const w = Math.max(f.width * scale, (f as Size & { min?: number }).min ?? minWidth);
    if (rows.length && rowW > 0 && rowW + gap + w <= availableWidth) {
      rows[rows.length - 1].push(i);
      rowW += gap + w;
    } else {
      rows.push([i]);
      rowW = w;
    }
  });
  return rows;
}

/** Height of a packed layout at `scale` (rows of devices plus their labels). */
function layoutHeight(footprints: Size[], rows: number[][], scale: number, gap: number, labelH: number) {
  return rows.reduce((h, row, r) => h + (r ? gap : 0) + Math.max(...row.map((i) => footprints[i].height * scale)) + labelH, 0);
}

/** Largest scale (≤ 1) at which every device fits the area. */
export function fitScale(footprints: Size[], available: Size, gap = 56, labelH = 44, minWidth = 0): number {
  if (!footprints.length || available.width <= 0 || available.height <= 0) return 1;
  const fits = (sc: number) => {
    if (footprints.some((f) => f.width * sc > available.width)) return false;
    return layoutHeight(footprints, packRows(footprints, sc, available.width, gap, minWidth), sc, gap, labelH) <= available.height;
  };
  if (fits(1)) return 1;
  let lo = MIN_SCALE;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return clampScale(Math.floor(lo * 1000) / 1000);
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 2;
export function clampScale(s: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.floor(s * 1000) / 1000));
}
