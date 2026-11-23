import { describe, expect, it } from "vitest";
import { BUILT_IN_DEVICES, FAMILY_FILES, findDevice, searchDevices } from "@/devices/library";
import { aspectRatio, deviceState, physicalResolution, validateDevice, viewportFor } from "@/devices/schema";
import { resolveUserAgent, USER_AGENTS } from "@/devices/user-agents";

describe("device library", () => {
  it("has a valid profile for every device", () => {
    for (const d of BUILT_IN_DEVICES) expect(validateDevice(d), d.id).toEqual([]);
  });

  it("uses unique ids", () => {
    const ids = BUILT_IN_DEVICES.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ships the devices people ask for", () => {
    for (const id of ["iphone-18-pro-max", "iphone-18-pro", "iphone-duo", "galaxy-z-fold8", "galaxy-s26-ultra", "pixel-11-pro", "oneplus-15", "xiaomi-17", "nothing-phone-3", "oppo-find-x9-pro", "vivo-x300-pro", "macbook-neo-13", "macbook-air-13-m5", "macbook-pro-16", "dell-xps-13", "thinkpad-x1-carbon", "imac-24", "studio-display", "tv-samsung-tizen", "apple-watch-ultra-3", "apple-homeview", "echo-show-8", "apple-watch-ultra-4"]) {
      expect(findDevice(id), id).toBeDefined();
    }
  });

  it("covers every category", () => {
    const cats = new Set(BUILT_IN_DEVICES.map((d) => d.category));
    for (const c of ["phone", "tablet", "laptop", "desktop", "display"]) expect(cats.has(c as never)).toBe(true);
  });

  it("keeps each family file self-consistent", () => {
    for (const f of FAMILY_FILES) {
      expect(f.devices.length).toBeGreaterThan(0);
      expect(f.defaults.kind).toBeDefined();
    }
  });

  it("marks screenless products as interface previews", () => {
    expect(findDevice("apple-homeview")?.kind).toBe("interface-preview");
    expect(findDevice("apple-watch-ultra-3")?.kind).toBe("interface-preview");
  });

  it("resolves every UA preset to a real string", () => {
    for (const d of BUILT_IN_DEVICES) {
      const ua = resolveUserAgent(d);
      if (d.userAgent !== "none") expect(ua).toMatch(/^Mozilla\/5\.0 /);
    }
    expect(Object.keys(USER_AGENTS).length).toBeGreaterThan(5);
  });
});

describe("colours and folding", () => {
  it("gives every device at least one real finish", () => {
    for (const d of BUILT_IN_DEVICES) {
      expect(d.colors?.length, d.id).toBeGreaterThan(0);
      for (const c of d.colors!) expect(c.hex, `${d.id} ${c.name}`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("leads with the signature colour where there is one", () => {
    expect(findDevice("iphone-18-pro")!.colors![0].name).toBe("Burgundy");
    expect(findDevice("macbook-neo-13")!.colors![0].name).toBe("Citrus");
  });

  it("swaps to the cover screen when folded", () => {
    const duo = findDevice("iphone-duo")!;
    expect(deviceState(duo, false).viewport).toEqual({ width: 904, height: 640 });
    const folded = deviceState(duo, true);
    expect(folded.viewport).toEqual({ width: 474, height: 696 });
    expect(folded.frame.style).toBe("island");
    expect(deviceState(findDevice("galaxy-z-fold8")!, true).frame.style).toBe("punch-hole");
    // Folding a book foldable in half gives roughly the cover phone (so the animation lands on it).
    for (const d of BUILT_IN_DEVICES.filter((x) => x.fold)) {
      const open = d.viewport;
      const cover = d.fold!.viewport;
      expect(open.width).toBeGreaterThan(open.height);
      expect(Math.abs(open.width / 2 - cover.width) / cover.width).toBeLessThan(0.1);
      expect(Math.abs(open.height - cover.height) / cover.height).toBeLessThan(0.12);
    }
    // Non-foldables are unaffected.
    const pro = findDevice("iphone-18-pro")!;
    expect(deviceState(pro, true)).toBe(pro);
  });
});

describe("viewport helpers", () => {
  const iphone = findDevice("iphone-17-pro")!;
  const mac = findDevice("macbook-air-13-m5")!;

  it("swaps width and height when rotated", () => {
    expect(viewportFor(iphone, "portrait")).toEqual({ width: 402, height: 874 });
    expect(viewportFor(iphone, "landscape")).toEqual({ width: 874, height: 402 });
  });

  it("never rotates devices that can't rotate", () => {
    expect(viewportFor(mac, "portrait")).toEqual({ width: 1470, height: 956 });
  });

  it("computes physical pixels and aspect ratio", () => {
    expect(physicalResolution({ width: 402, height: 874 }, 3)).toEqual({ width: 1206, height: 2622 });
    expect(aspectRatio({ width: 1920, height: 1080 })).toBe("16:9");
    expect(aspectRatio({ width: 1440, height: 900 })).toBe("16:10");
  });

  it("searches by name, maker and size", () => {
    expect(searchDevices(BUILT_IN_DEVICES, "duo").map((d) => d.id)).toEqual(["iphone-duo"]);
    expect(searchDevices(BUILT_IN_DEVICES, "402x874").length).toBeGreaterThan(2);
    expect(searchDevices(BUILT_IN_DEVICES, "samsung tv").map((d) => d.id)).toContain("tv-samsung-tizen");
  });
});

describe("validateDevice", () => {
  it("explains what is wrong", () => {
    expect(validateDevice({})).toContain('"name" is required.');
    expect(validateDevice({ ...findDevice("pixel-10")!, devicePixelRatio: 0 })).toContain('"devicePixelRatio" must be between 0 and 8.');
    expect(validateDevice({ ...findDevice("pixel-10")!, id: "Bad Id" })).toContain('"id" may only contain a-z, 0-9 and dashes.');
  });
});
