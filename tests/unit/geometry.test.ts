import { describe, expect, it } from "vitest";
import { BUILT_IN_DEVICES, findDevice } from "@/devices/library";
import { deviceState, viewportFor } from "@/devices/schema";
import { fitScale, frameGeometry, packRows } from "@/lib/frame-geometry";
import { pageViewport, systemBars } from "@/lib/system-bars";

describe("frameGeometry", () => {
  it("never changes the screen size, for every device and orientation, framed or not", () => {
    for (const base of BUILT_IN_DEVICES) {
      for (const d of base.fold ? [deviceState(base, false), deviceState(base, true)] : [base])
      for (const o of d.orientations) {
        const vp = viewportFor(d, o);
        for (const framed of [true, false]) {
          const g = frameGeometry(d.frame.style, vp, d.frame.bezel, d.frame.cornerRadius, framed);
          expect(g.screen.width, d.id).toBe(vp.width);
          expect(g.screen.height, d.id).toBe(vp.height);
          expect(g.screen.left + g.screen.width).toBeLessThanOrEqual(g.width + 0.01);
          expect(g.screen.top + g.screen.height).toBeLessThanOrEqual(g.height + 0.01);
        }
      }
    }
  });

  it("gives laptops a base wider than the lid", () => {
    const d = findDevice("macbook-pro-16")!;
    const g = frameGeometry("laptop", d.viewport, d.frame.bezel, d.frame.cornerRadius, true);
    expect(g.base!.width).toBeGreaterThan(g.body.width);
  });
});

describe("fitScale / packRows", () => {
  const phone = { width: 426, height: 898 };
  const laptop = { width: 1740, height: 1040 };

  it("is 1 when everything fits", () => {
    expect(fitScale([phone], { width: 1400, height: 1000 })).toBe(1);
  });

  it("shrinks until the packed layout fits", () => {
    const s = fitScale([phone, laptop], { width: 1300, height: 800 });
    expect(s).toBeLessThan(1);
    const rows = packRows([phone, laptop], s, 1300, 56);
    const h = rows.reduce((t, r, i) => t + (i ? 56 : 0) + Math.max(...r.map((n) => [phone, laptop][n].height * s)) + 44, 0);
    expect(h).toBeLessThanOrEqual(800);
  });

  it("wraps devices that don't fit side by side", () => {
    expect(packRows([phone, phone, phone], 1, 1000, 56)).toEqual([[0, 1], [2]]);
  });

  it("respects the minimum label width", () => {
    expect(packRows([{ width: 100, height: 100 }, { width: 100, height: 100 }], 1, 400, 0, 250)).toEqual([[0], [1]]);
  });
});

describe("systemBars", () => {
  it("takes the iOS status bar from the page viewport", () => {
    const d = findDevice("iphone-17-pro")!;
    const vp = viewportFor(d, "portrait");
    const bars = systemBars(d, vp, true);
    expect(bars.kind).toBe("ios");
    expect(pageViewport(vp, bars)).toEqual({ width: 402, height: 820 });
  });

  it("hides the iPhone status bar in landscape", () => {
    const d = findDevice("iphone-17-pro")!;
    expect(systemBars(d, viewportFor(d, "landscape"), true).top).toBe(0);
  });

  it("uses the macOS menu bar and the Windows taskbar", () => {
    const mac = findDevice("macbook-air-13-m5")!;
    expect(systemBars(mac, mac.viewport, true)).toMatchObject({ kind: "macos", top: 37 });
    const win = findDevice("dell-xps-13")!;
    expect(systemBars(win, win.viewport, true)).toMatchObject({ kind: "windows", bottom: 48 });
  });

  it("returns the full screen when bars are off", () => {
    const d = findDevice("pixel-10")!;
    expect(pageViewport(d.viewport, systemBars(d, d.viewport, false))).toEqual(d.viewport);
  });
});
