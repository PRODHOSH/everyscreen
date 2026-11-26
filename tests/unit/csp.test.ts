import { describe, expect, it } from "vitest";
import { cspAllowsOwnFrames } from "@/lib/csp";

const gh = "default-src 'none'; child-src github.githubassets.com github.com/assets-cdn/worker/ github.com/assets/; frame-src viewscreen.githubusercontent.com notebooks.githubusercontent.com; frame-ancestors 'none'";

describe("cspAllowsOwnFrames", () => {
  it("spots pages that forbid frames from their own site, like github.com", () => {
    expect(cspAllowsOwnFrames(gh, "https://github.com/PRODHOSH")).toBe(false);
    // path-limited host sources only allow those paths
    expect(cspAllowsOwnFrames("frame-src github.com/assets/", "https://github.com/")).toBe(false);
    expect(cspAllowsOwnFrames("default-src 'none'", "https://a.dev/")).toBe(false);
    expect(cspAllowsOwnFrames("frame-src 'self'", "https://a.dev/") && cspAllowsOwnFrames("frame-src 'self', frame-src https://x.com", "https://a.dev/")).toBe(false);
  });
  it("lets through pages that allow it", () => {
    expect(cspAllowsOwnFrames(null, "https://a.dev/")).toBe(true);
    expect(cspAllowsOwnFrames("frame-ancestors 'none'", "https://a.dev/")).toBe(true);
    expect(cspAllowsOwnFrames("frame-src 'self'", "https://a.dev/")).toBe(true);
    expect(cspAllowsOwnFrames("default-src 'self'", "https://a.dev/x")).toBe(true);
    expect(cspAllowsOwnFrames("frame-src https:", "https://a.dev/")).toBe(true);
    expect(cspAllowsOwnFrames("frame-src *.a.dev", "https://www.a.dev/")).toBe(true);
    expect(cspAllowsOwnFrames("frame-src https://a.dev", "https://a.dev/p")).toBe(true);
    // frame-src wins over child-src and default-src
    expect(cspAllowsOwnFrames("default-src 'none'; frame-src *", "https://a.dev/")).toBe(true);
  });
});
