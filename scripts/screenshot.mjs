// Loads the e2e build in Chromium, opens EveryScreen on a page and saves a screenshot.
// Used for the README and store images. Run `npm run build:e2e` first.
// Usage: [W=1280 H=800 NAME=file CLICK=Devices COLOR=#hex FOLD=1] node scripts/screenshot.mjs <url> <outDir> [deviceId...]
import { chromium } from "@playwright/test";
import { resolve } from "node:path";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";

const [, , url = "https://en.wikipedia.org/wiki/Smartphone", out = "shots", ...devices] = process.argv;
const ext = resolve(import.meta.dirname, "../dist");
const ctx = await chromium.launchPersistentContext(await mkdtemp(resolve(tmpdir(), "es-")), {
  channel: "chromium",
  headless: true,
  viewport: { width: Number(process.env.W ?? 1512), height: Number(process.env.H ?? 900) },
  deviceScaleFactor: 1,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
if (devices.length) {
  // Seed the saved state so EveryScreen opens with these devices.
  await sw.evaluate(
    async ({ ids, color, fold, theme }) => {
      const state = {
        state: {
          instances: ids.map((id, n) => ({ id: "t" + n, deviceId: id, ...(color && n === 0 ? { color } : {}), ...(fold ? { folded: true } : {}) })),
          settings: { rememberDevices: true, ...(theme ? { theme } : {}) },
        },
        version: 2,
      };
      await chrome.storage.local.set({ everyscreen: JSON.stringify(state) });
    },
    { ids: devices, color: process.env.COLOR, fold: !!process.env.FOLD, theme: process.env.THEME },
  );
}
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("[page error]", e.message));
await page.goto(url, { waitUntil: "domcontentloaded" });
await sw.evaluate(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["ui.js"] });
});
await page.waitForTimeout(6000);
const ui = page.locator("everyscreen-ui");
for (const label of (process.env.CLICK ?? "").split(",").filter(Boolean)) {
  await ui.getByRole("button", { name: label, exact: true }).first().click();
  await page.waitForTimeout(Number(process.env.WAIT ?? 800));
}
const name = process.env.NAME ?? (devices.join("+") || "default");
await page.screenshot({ path: resolve(out, `${name}.png`) });
console.log("saved", name);
await ctx.close();
