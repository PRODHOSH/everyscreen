// Bundles the service worker and in-frame agents (self-contained files, no shared
// chunks) next to the Vite output in dist/, then writes manifest.json.
// EVERYSCREEN_E2E=1 keeps the code unminified for readable test failures and
// drops a marker file so the zip script never packs a test build.
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "dist");
const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
const e2e = process.env.EVERYSCREEN_E2E === "1";

const common = { bundle: true, minify: !e2e, target: "chrome120", logLevel: "warning", legalComments: "none" };

await Promise.all([
  build({ ...common, entryPoints: [resolve(root, "src/background/index.ts")], outfile: resolve(out, "background.js"), format: "esm" }),
  build({ ...common, entryPoints: [resolve(root, "src/content/agent.ts")], outfile: resolve(out, "agent.js"), format: "iife" }),
  build({ ...common, entryPoints: [resolve(root, "src/content/agent-main.ts")], outfile: resolve(out, "agent-main.js"), format: "iife" }),
]);

// <all_urls> (not just http/https) is what lets the extension picture the tab
// again after you navigate, for screenshots and the fold animation.
const hostPermissions = ["<all_urls>"];
const pageMatches = ["http://*/*", "https://*/*"];

const manifest = {
  manifest_version: 3,
  name: "EveryScreen",
  short_name: "EveryScreen",
  version: pkg.version,
  description: "Preview the page you're on as an iPhone, Android phone, iPad, MacBook, Windows laptop, TV or watch. Real viewports, realistic frames.",
  homepage_url: "https://everyscreen.pages.dev",
  minimum_chrome_version: "120",
  icons: { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" },
  action: {
    default_title: "EveryScreen: preview this page on other devices",
    default_icon: { 16: "icons/icon-16.png", 32: "icons/icon-32.png" },
  },
  background: { service_worker: "background.js", type: "module" },
  permissions: ["activeTab", "scripting", "storage", "contextMenus", "declarativeNetRequestWithHostAccess", "tabCapture", "offscreen"],
  // Needed to show any site inside the device frames: lets the frame-only header
  // rule apply to whatever site the preview lands on, and runs the in-frame
  // helper (inert everywhere except EveryScreen preview frames).
  host_permissions: hostPermissions,
  // The recording save page, so it can open as a pop-up over the page (it reads
  // the video from the extension's own storage), and the rendered watch images.
  web_accessible_resources: [{ resources: ["recording.html", "watch/*"], matches: ["http://*/*", "https://*/*"] }],
  content_scripts: [
    { matches: pageMatches, js: ["agent-main.js"], run_at: "document_start", all_frames: true, world: "MAIN" },
    { matches: pageMatches, js: ["agent.js"], run_at: "document_start", all_frames: true },
  ],
  commands: {
    "toggle-overlay": {
      suggested_key: { default: "Alt+Shift+E" },
      description: "Show or hide EveryScreen on the current page",
    },
  },
  content_security_policy: {
    extension_pages: "script-src 'self'; object-src 'self'",
  },
};

await writeFile(resolve(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
if (e2e) await writeFile(resolve(out, ".e2e-build"), "test build, do not publish\n");
console.log(`✓ extension built in dist/ (v${pkg.version}${e2e ? ", e2e" : ""})`);
