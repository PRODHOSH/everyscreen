import { describe, expect, it } from "vitest";
import renders from "@/devices/watch-renders.json";
import { findDevice } from "@/devices/library";
import { frameGeometry } from "@/lib/frame-geometry";

describe("rendered watch frames", () => {
  it("line up exactly with the live screen of every watch they're used for", () => {
    const r = renders as { shapes: Record<string, { width: number; height: number; screen: object; body: object; cases: string[] }>; devices: Record<string, string> };
    expect(Object.keys(r.devices).length).toBeGreaterThan(0);
    for (const [id, key] of Object.entries(r.devices)) {
      const d = findDevice(id)!;
      const g = frameGeometry(d.frame.style, d.viewport, d.frame.bezel, d.frame.cornerRadius, true);
      const shape = r.shapes[key];
      expect(shape.screen, id).toEqual(g.screen);
      expect(shape.body, id).toEqual(g.body);
      expect(shape.width).toBe(Math.ceil(g.width));
      // every colour the watch comes in has a rendered case
      for (const c of d.colors ?? []) expect(shape.cases, `${id} ${c.name}`).toContain(c.hex.toLowerCase());
    }
  });
});
