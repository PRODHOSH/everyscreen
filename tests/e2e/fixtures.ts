import { test as base, chromium, type BrowserContext, type Worker } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

/**
 * A local site that refuses to be embedded anywhere (X-Frame-Options: DENY and
 * CSP frame-ancestors 'none') and echoes the User-Agent it received, so tests
 * can prove the overlay unblocks framing and sends the device's user agent.
 */
function startSite(): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    // Like apple.com: desktop min-width unless the *device* is phone-sized.
    if (req.url === "/device.css") {
      res.writeHead(200, { "content-type": "text/css", "access-control-allow-origin": "null" });
      res.end("body{min-width:1024px}@media (max-width:1023px) and (max-device-width:736px){body{min-width:320px}}");
      return;
    }
    if (req.url?.startsWith("/device-page")) {
      const cssOrigin = `http://localhost:${(server.address() as { port: number }).port}`;
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="${cssOrigin}/device.css"><body style="margin:0"><p>Hello</p></body>`);
      return;
    }
    const ua = req.headers["user-agent"] ?? "";
    // A "login": the first visit sets a session cookie (SameSite=Lax, like most sites).
    const cookie = req.headers.cookie ?? "";
    const signedIn = cookie.includes("session=abc");
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "x-frame-options": "DENY",
      // "/strict…" pages are like github.com: their own CSP doesn't allow frames from the site itself.
      "content-security-policy": req.url?.startsWith("/strict") ? "frame-ancestors 'none'; frame-src https://example.com" : "frame-ancestors 'none'",
      ...(req.url === "/login" ? { "set-cookie": "session=abc; Path=/; HttpOnly; SameSite=Lax" } : {}),
    });
    res.end(`<!doctype html><title>Test page</title><meta name="viewport" content="width=device-width">
      <body style="margin:0;font:16px system-ui"><h1 id="ua">${ua.replace(/</g, "&lt;")}</h1><p id="auth">${signedIn ? "signed in" : "signed out"}</p>
      <a id="next" href="${req.url?.startsWith("/strict") ? "/strict-next" : "/next"}">Next page</a>${"<p>Lorem ipsum dolor sit amet.</p>".repeat(200)}</body>`);
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r({ server, url: `http://127.0.0.1:${(server.address() as { port: number }).port}/` })));
}

export const test = base.extend<{ context: BrowserContext; worker: Worker; site: string }>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const ext = resolve(import.meta.dirname, "../../dist");
    const ctx = await chromium.launchPersistentContext(await mkdtemp(resolve(tmpdir(), "everyscreen-")), {
      channel: "chromium",
      headless: true,
      viewport: { width: 1440, height: 900 },
      args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    });
    await use(ctx);
    await ctx.close();
  },
  worker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker")));
  },
  // eslint-disable-next-line no-empty-pattern
  site: async ({}, use) => {
    const { server, url } = await startSite();
    await use(url);
    server.close();
  },
});

/** Same as clicking the toolbar button: injects the overlay host into the active tab. */
export async function toggleOverlay(worker: Worker) {
  await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.scripting.executeScript({ target: { tabId: tab.id! }, files: ["ui.js"] });
  });
}

export const expect = test.expect;
