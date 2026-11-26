// Renders the device pictures on the website: real EveryScreen frames showing
// the site itself, on a transparent background. Needs the e2e build:
//   npm run build:e2e && node scripts/site-shots.mjs
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { createServer } from "node:http";
import { readFile, mkdtemp, mkdir } from "node:fs/promises";
import { extname, resolve, join } from "node:path";
import { tmpdir } from "node:os";

const root = resolve(import.meta.dirname, "..");
const siteDir = resolve(root, "site");
const out = resolve(siteDir, "img/devices");
await mkdir(out, { recursive: true });

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  try {
    const body = await readFile(join(siteDir, path));
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const site = `http://127.0.0.1:${server.address().port}/`;

const shots = [
  { name: "macbook", id: "macbook-neo-13", width: 1600 },
  { name: "iphone", id: "iphone-18-pro", width: 460 },
  { name: "ipad", id: "ipad-pro-11", width: 620 },
  { name: "watch", id: "apple-watch-ultra-4", width: 300 },
  { name: "fold-open", id: "iphone-duo", width: 900 },
  { name: "fold-closed", id: "iphone-duo", folded: true, width: 460 },
];

const ext = resolve(root, "dist");
const ctx = await chromium.launchPersistentContext(await mkdtemp(resolve(tmpdir(), "es-shots-")), {
  channel: "chromium",
  headless: true,
  viewport: { width: 1800, height: 1100 },
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));

for (const s of shots) {
  await sw.evaluate(async ({ id, folded }) => {
    const state = { state: { instances: [{ id: "s0", deviceId: id, ...(folded ? { folded: true } : {}) }], settings: { rememberDevices: true, showLabels: false } }, version: 2 };
    await chrome.storage.local.set({ everyscreen: JSON.stringify(state) });
  }, s);
  const page = await ctx.newPage();
  await page.goto(site, { waitUntil: "load" });
  await sw.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["ui.js"] });
  });
  await page.waitForTimeout(6000);
  // Only the device: everything around it transparent.
  await page.evaluate(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.visibility = "hidden";
    document.body.style.background = "transparent";
    const host = document.querySelector("everyscreen-ui");
    const device = host.shadowRoot.querySelector("[data-instance] > div");
    for (let el = device; el; el = el.parentElement) el.style.background = "transparent";
    host.shadowRoot.querySelector(".es-root").style.background = "transparent";
    for (const el of host.shadowRoot.querySelectorAll("aside, nav, [role=toolbar]")) el.style.visibility = "hidden";
  });
  const el = page.locator("everyscreen-ui").locator("[data-instance] > div").first();
  const png = await el.screenshot({ omitBackground: true });
  const file = resolve(out, `${s.name}.webp`);
  const info = await sharp(png).trim({ threshold: 1 }).resize({ width: s.width }).webp({ quality: 88, alphaQuality: 100 }).toFile(file);
  console.log(`✓ ${s.name}.webp ${info.width}×${info.height}`);
  await page.close();
}
// The picture shown when the site is shared (1200×630).
const og = await ctx.newPage();
await og.setViewportSize({ width: 1200, height: 630 });
await og.goto(site, { waitUntil: "load" });
await og.waitForTimeout(3500);
await sharp(await og.screenshot()).resize(1200, 630).png({ compressionLevel: 9 }).toFile(resolve(siteDir, "img/og.png"));
console.log("✓ og.png 1200×630");

await ctx.close();
server.close();
