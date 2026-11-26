import { expect, test, toggleOverlay } from "./fixtures";

test("opens on a page that forbids embedding and shows it as an iPhone", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  await toggleOverlay(worker);

  const overlay = page.locator("everyscreen-ui");
  await expect(overlay.getByRole("button", { name: "Devices" })).toBeVisible();

  // The device frame renders the page despite X-Frame-Options: DENY …
  const device = page.frameLocator('iframe[title$="preview"]');
  // … and the server received the device's user agent, not the desktop one.
  await expect(device.locator("#ua")).toContainText("iPhone");

  // The page's own JavaScript sees the device too.
  const frame = page.frames().find((f) => f.name().startsWith("everyscreen:"))!;
  expect(await frame.evaluate(() => navigator.userAgent)).toContain("iPhone");
  expect(await frame.evaluate(() => window.devicePixelRatio)).toBe(3);
  // Page viewport = 402×874 screen minus the 54px status bar.
  expect(await frame.evaluate(() => [innerWidth, innerHeight])).toEqual([402, 820]);
});

test("keeps you signed in inside the preview", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site + "login");
  await page.goto(site);
  await expect(page.locator("#auth")).toHaveText("signed in");
  await toggleOverlay(worker);
  // The device frame is a same-site child of the page, so the site's cookies come along.
  await expect(page.frameLocator('iframe[title$="preview"]').locator("#auth")).toHaveText("signed in");
});

test("rotates, switches device and closes cleanly", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  const before = await page.evaluate(() => document.documentElement.style.overflow);
  await toggleOverlay(worker);
  const overlay = page.locator("everyscreen-ui");
  const deviceFrame = () => page.frames().find((f) => f.name().startsWith("everyscreen:"));

  await expect(overlay.locator('iframe[title$="preview"]')).toBeVisible();
  await overlay.getByRole("button", { name: "Rotate", exact: true }).click();
  await expect.poll(async () => (await deviceFrame()?.evaluate(() => innerWidth).catch(() => null)) ?? null).toBe(874);

  await overlay.getByRole("button", { name: "Devices" }).click();
  await overlay.getByRole("button", { name: /^MacBook Air 13" \(M5\)/ }).click();
  await expect.poll(async () => (await deviceFrame()?.evaluate(() => [innerWidth, innerHeight]).catch(() => null)) ?? null).toEqual([1470, 919]);
  await expect(page.frameLocator('iframe[title$="preview"]').locator("#ua")).toContainText("Macintosh");

  await overlay.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("everyscreen-ui")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe(before);
});

test("shows several devices side by side and keeps links in sync", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  await toggleOverlay(worker);
  const overlay = page.locator("everyscreen-ui");
  await expect(overlay.locator('iframe[title$="preview"]')).toHaveCount(1);

  await overlay.getByRole("button", { name: "Devices" }).click();
  await overlay.getByRole("button", { name: "Show another device side by side" }).click();
  await overlay.getByRole("button", { name: /^Pixel 11 Pro$/ }).click();
  await expect(overlay.locator('iframe[title$="preview"]')).toHaveCount(2);
  // Wait until both pages have loaded before clicking, like a person would.
  const deviceFrames = () => page.frames().filter((f) => f.name().startsWith("everyscreen:"));
  await expect.poll(async () => (await Promise.all(deviceFrames().map((f) => f.evaluate(() => document.readyState).catch(() => "")))).join()).toBe("complete,complete");

  // Follow a link in the first device; the second follows.
  // Clicked from inside the page: the frames are CSS-scaled and re-fit as devices
  // are added, which makes coordinate-based clicks from the test runner racy.
  const first = deviceFrames()[0];
  await first.evaluate(() => (document.getElementById("next") as HTMLAnchorElement).click());
  await expect
    .poll(async () => page.frames().filter((f) => f.name().startsWith("everyscreen:")).map((f) => new URL(f.url()).pathname))
    .toEqual(["/next", "/next"]);
});

test("folds and unfolds iPhone Duo, and changes its colour", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  await toggleOverlay(worker);
  const overlay = page.locator("everyscreen-ui");
  // Frames are swapped while devices change, so read their size defensively.
  const size = async () => (await page.frames().find((f) => f.name().startsWith("everyscreen:"))?.evaluate(() => [innerWidth, innerHeight]).catch(() => null)) ?? null;

  await overlay.getByRole("button", { name: "Devices" }).click();
  await overlay.getByRole("button", { name: /^iPhone Duo/ }).click();
  // Unfolded: the wide 904×640 inner screen (iOS hides the status bar in landscape).
  await expect.poll(size).toEqual([904, 640]);

  await overlay.getByRole("button", { name: "Fold", exact: true }).click();
  // Folded: 474×696 cover screen minus the status bar.
  await expect.poll(size).toEqual([474, 642]);

  await overlay.getByRole("button", { name: "Unfold", exact: true }).click();
  await expect.poll(async () => (await size())?.[0]).toBe(904);

  await overlay.getByRole("button", { name: "Device info" }).click();
  await overlay.getByRole("button", { name: "Star White" }).last().click();
  await expect(overlay.getByText("Star White", { exact: true }).first()).toBeVisible();
});

test("stays on across pages until you press ×", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  await toggleOverlay(worker);
  await expect(page.locator("everyscreen-ui")).toHaveCount(1);

  // Typing a new address in the same tab: EveryScreen opens again by itself.
  await page.goto(site + "somewhere-else");
  await expect(page.locator("everyscreen-ui")).toHaveCount(1);
  await expect(page.frameLocator('iframe[title$="preview"]').locator("#ua")).toContainText("iPhone");

  // × turns it off for good.
  await page.locator("everyscreen-ui").getByRole("button", { name: "Close EveryScreen", exact: true }).click();
  await expect(page.locator("everyscreen-ui")).toHaveCount(0);
  await page.goto(site + "after-close");
  await page.waitForTimeout(800);
  await expect(page.locator("everyscreen-ui")).toHaveCount(0);
});

test("page zoom changes the page's viewport, not the device", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  await toggleOverlay(worker);
  const ui = page.locator("everyscreen-ui");
  const width = async () => (await page.frames().find((f) => f.name().startsWith("everyscreen:"))?.evaluate(() => innerWidth).catch(() => -1)) ?? -1;
  await expect.poll(width).toBe(402);
  await ui.getByRole("button", { name: "Zoom", exact: true }).click();
  await ui.getByRole("button", { name: "125%", exact: true }).click();
  // Like Chrome's zoom: 125% leaves 402 / 1.25 ≈ 322 CSS px of width.
  await expect.poll(width).toBe(322);
});

test("the address bar follows the device, and other sites take the tab along", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site);
  await toggleOverlay(worker);
  const device = () => page.frames().find((f) => f.name().startsWith("everyscreen:"));
  await expect.poll(async () => (await device()?.evaluate(() => document.readyState).catch(() => "")) ?? "").toBe("complete");

  // Same site: the device navigates and the tab's address follows, without a reload.
  await device()!.evaluate(() => (document.getElementById("next") as HTMLAnchorElement).click());
  await expect.poll(() => page.url()).toBe(site + "next");
  await expect(page.locator("everyscreen-ui")).toHaveCount(1);

  // Another site (127.0.0.1 → localhost is a different origin): the tab goes there
  // and EveryScreen opens again on it, so nothing is blocked inside the frame.
  const other = site.replace("127.0.0.1", "localhost") + "elsewhere";
  await expect.poll(async () => (await device()?.evaluate(() => document.readyState).catch(() => "")) ?? "").toBe("complete");
  await device()!.evaluate((u) => {
    const a = document.createElement("a");
    a.href = u;
    document.body.appendChild(a);
    a.click();
  }, other);
  await expect.poll(() => page.url(), { timeout: 10_000 }).toBe(other);
  await expect(page.locator("everyscreen-ui")).toHaveCount(1, { timeout: 10_000 });
  await expect(page.frameLocator('iframe[title$="preview"]').locator("#ua")).toContainText("iPhone");
});

test("device-width media queries follow the device, not the monitor", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site + "device-page");
  await toggleOverlay(worker);
  const metrics = async () =>
    (await page.frames().find((f) => f.name().startsWith("everyscreen:"))?.evaluate(() => [innerWidth, document.documentElement.scrollWidth]).catch(() => null)) ?? null;
  // The cross-origin stylesheet's phone rule applies: no sideways scrolling on the iPhone.
  await expect.poll(metrics, { timeout: 10_000 }).toEqual([402, 402]);
});

test("works on a site whose own page forbids frames, like github.com", async ({ context, worker, site }) => {
  const page = await context.newPage();
  await page.goto(site + "strict");
  await toggleOverlay(worker);
  // EveryScreen sees the page's CSP when it opens, lifts it for this tab and reloads once.
  await expect.poll(() => worker.evaluate(async () => (await chrome.declarativeNetRequest.getSessionRules()).some((r) => r.condition.resourceTypes?.includes("main_frame" as chrome.declarativeNetRequest.ResourceType))), { timeout: 10_000 }).toBe(true);
  // Rule ids are small numbers of their own, never worked out from the tab id
  // (real tab ids can be over two billion, past the largest id Chrome accepts).
  const rules = await worker.evaluate(async () => (await chrome.declarativeNetRequest.getSessionRules()).map((r) => r.id));
  expect(rules.length).toBe(2);
  expect(Math.max(...rules)).toBeLessThan(10);
  const device = page.frameLocator('iframe[title$="preview"]');
  await expect(device.locator("#ua")).toContainText("iPhone", { timeout: 15_000 });
  // Links inside the device work, and the tab's address follows along.
  await device.locator("#next").click();
  await expect.poll(() => page.url(), { timeout: 10_000 }).toBe(site + "strict-next");
  await expect(device.locator("#ua")).toContainText("iPhone");
  // Opening another page of the site in the tab: EveryScreen comes back and the devices still load.
  await page.goto(site + "strict");
  await expect(device.locator("#ua")).toContainText("iPhone", { timeout: 15_000 });
  await device.locator("#next").click();
  await expect.poll(() => page.url(), { timeout: 10_000 }).toBe(site + "strict-next");
});

test("shows a finished recording in a pop-up on the page, not a new window", async ({ context, worker, site }) => {
  // A recording waiting to be saved, stored the way the recorder stores it.
  const extOrigin = worker.url().replace(/\/[^/]*$/, "");
  await worker.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("everyscreen-recordings", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("recordings", { keyPath: "id" });
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction("recordings", "readwrite");
          tx.objectStore("recordings").put({ id: "rec-test", name: "test", createdAt: Date.now(), durationMs: 2000, width: 800, height: 600, webm: new Blob(["x"], { type: "video/webm" }) });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  const page = await context.newPage();
  await page.goto(site);
  const pagesBefore = context.pages().length;
  // The pop-up is the extension's save page in a frame on the website.
  await page.evaluate((src) => {
    const f = document.createElement("iframe");
    f.id = "rec";
    f.src = src;
    f.style.cssText = "width:900px;height:600px";
    document.body.prepend(f);
    (window as Window & { __closed?: boolean }).__closed = false;
    addEventListener("message", (e) => {
      if ((e.data as { __esRec?: string })?.__esRec === "close") (window as Window & { __closed?: boolean }).__closed = true;
    });
  }, `${extOrigin}/recording.html?id=rec-test&embed=1`);
  const save = page.frameLocator("#rec");
  await expect(save.locator("#meta")).toHaveText("0:02 · 800×600");
  await expect(save.getByRole("button", { name: /Download WebM/ })).toBeEnabled();
  await save.getByRole("button", { name: "Discard" }).click();
  await expect.poll(() => page.evaluate(() => (window as Window & { __closed?: boolean }).__closed)).toBe(true);
  // Discarding removed it from storage, and no window or tab was opened.
  const left = await worker.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open("everyscreen-recordings", 1);
        req.onsuccess = () => {
          const r = req.result.transaction("recordings").objectStore("recordings").count();
          r.onsuccess = () => resolve(r.result);
        };
      }),
  );
  expect(left).toBe(0);
  expect(context.pages().length).toBe(pagesBefore);
});
