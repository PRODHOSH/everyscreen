import { describe, expect, it } from "vitest";
import { normalizeUrl, displayUrl, urlSlug } from "@/lib/url";
import { decodeFrameName, encodeFrameName } from "@/lib/protocol";
import { DEFAULT_SETTINGS, migrateSettings } from "@/store/settings";
import { parseDeviceImport } from "@/devices/device-import";
import { findDevice } from "@/devices/library";
import { colorOf, finishFrom } from "@/lib/colors";

describe("normalizeUrl", () => {
  it.each([
    ["example.com", "https://example.com/"],
    ["localhost:3000", "http://localhost:3000/"],
    ["127.0.0.1:8080/app", "http://127.0.0.1:8080/app"],
    ["myapp.test", "http://myapp.test/"],
    ["https://site.dev/a?b=1", "https://site.dev/a?b=1"],
  ])("%s → %s", (input, out) => {
    expect(normalizeUrl(input)).toEqual({ ok: true, url: out });
  });

  it.each(["", "javascript:alert(1)", "file:///etc/passwd", "chrome://settings", "not a url", "https://user:pass@x.com"])("rejects %s", (input) => {
    expect(normalizeUrl(input).ok).toBe(false);
  });

  it("formats for display and filenames", () => {
    expect(displayUrl("https://example.com/")).toBe("example.com");
    expect(urlSlug("https://example.com/a/b?x=1")).toBe("example-com-a-b");
  });
});

describe("frame names", () => {
  it("round-trips the frame config", () => {
    const cfg = { i: "abc", ua: "Mozilla/5.0 (iPhone; …) ✓", dpr: 3, touch: true, hs: true, k: "key123" };
    const name = encodeFrameName("everyscreen:", cfg);
    expect(name.startsWith("everyscreen:")).toBe(true);
    expect(decodeFrameName("everyscreen:", name)).toEqual(cfg);
  });

  it("ignores other frames", () => {
    expect(decodeFrameName("everyscreen:", "some-other-frame")).toBeNull();
    expect(decodeFrameName("everyscreen:", "everyscreen:%%%")).toBeNull();
  });
});

describe("migrateSettings", () => {
  it("fills defaults and drops junk", () => {
    const s = migrateSettings({ theme: "dark", touchCursor: "yes", stageColor: "red", defaultZoom: 7, unknown: 1 });
    expect(s.theme).toBe("dark");
    expect(s.touchCursor).toBe(DEFAULT_SETTINGS.touchCursor);
    expect(s.stageColor).toBeNull();
    expect(s.defaultZoom).toBe("fit");
    expect("unknown" in s).toBe(false);
  });
});

describe("parseDeviceImport", () => {
  const good = { ...findDevice("pixel-10")!, id: "my-kiosk", name: "My kiosk" };

  it("accepts an export file, an array or a single device", () => {
    expect(parseDeviceImport(JSON.stringify({ format: "everyscreen.devices", devices: [good] })).devices).toHaveLength(1);
    expect(parseDeviceImport(JSON.stringify([good, good])).devices).toHaveLength(2);
    expect(parseDeviceImport(JSON.stringify(good)).devices[0].custom).toBe(true);
  });

  it("never overwrites a built-in device", () => {
    expect(parseDeviceImport(JSON.stringify(findDevice("pixel-10"))).devices[0].id).toBe("custom-pixel-10");
  });

  it("reports invalid entries", () => {
    const res = parseDeviceImport(JSON.stringify([good, { name: "broken" }]));
    expect(res.devices).toHaveLength(1);
    expect(res.problems[0]).toMatch(/^broken:/);
    expect(parseDeviceImport("{nope").problems[0]).toMatch(/valid JSON/);
  });
});

describe("colours", () => {
  it("builds lighter and darker tones around the finish", () => {
    const f = finishFrom("#5d1e2b");
    expect(f.mid).toBe("#5d1e2b");
    expect(f.isLight).toBe(false);
    expect(finishFrom("#e4e4e2").isLight).toBe(true);
  });

  it("falls back to the first finish", () => {
    const d = findDevice("iphone-18-pro")!;
    expect(colorOf(d).name).toBe("Burgundy");
    expect(colorOf(d, "#b9cfe0").name).toBe("Glacier Blue");
    expect(colorOf(d, "#000000").name).toBe("Burgundy");
  });
});
