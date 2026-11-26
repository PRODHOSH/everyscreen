// Renders the smartwatch frames with Three.js (scripts/watch-render/scene.js):
// each case in each colour, the glass reflections, and every strap type once in
// neutral light (straps are coloured live in the frame, so any colour works).
// Output: public/watch/<shape>/*.webp and src/devices/watch-renders.json.
//   npm run watch:render
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const SCALE = 3;

// Watches from the device data, with their family defaults applied.
const file = JSON.parse(readFileSync(resolve(root, "src/devices/data/tv-and-home.json"), "utf8"));
const watches = file.devices
  .map((d) => ({ ...file.defaults, ...d, frame: { ...file.defaults.frame, ...d.frame } }))
  .filter((d) => d.frame.style === "watch" || d.frame.style === "round");

/** Same numbers as the "watch"/"round" case in src/lib/frame-geometry.ts (a unit test keeps them equal). */
function geometry(style, w, h, bezel, cornerRadius) {
  const cw = w + bezel * 2;
  const ch = h + bezel * 2;
  const strapH = Math.round(ch * 0.55);
  const crown = Math.round(cw * 0.08);
  const lead = Math.round(cw * 0.035);
  const radius = style === "round" ? cw / 2 : cornerRadius + bezel;
  return {
    width: lead + cw + crown,
    height: ch + strapH * 2,
    screen: { left: lead + bezel, top: strapH + bezel, width: w, height: h, radius: style === "round" ? w / 2 : cornerRadius },
    body: { left: lead, top: strapH, width: cw, height: ch, radius },
    top: { left: lead + cw * 0.12, top: 0, width: cw * 0.76, height: strapH + 10 },
    base: { left: lead + cw * 0.12, top: strapH + ch - 10, width: cw * 0.76, height: strapH + 10 },
  };
}

const kindOf = (d) => (d.frame.style === "round" ? "round" : /ultra/i.test(d.name) ? "ultra" : "series");
const METAL = new Set(["milanese", "link"]);

// One render set per distinct shape (Ultra 3 and 4 share one, Series 11 and 12 another).
const shapes = new Map();
for (const d of watches) {
  const kind = kindOf(d);
  const key = `${kind}-${d.viewport.width}x${d.viewport.height}-b${d.frame.bezel}-r${d.frame.cornerRadius}`;
  const s = shapes.get(key) ?? { key, kind, g: geometry(d.frame.style, d.viewport.width, d.viewport.height, d.frame.bezel, d.frame.cornerRadius), cases: new Set(), bands: new Set(), devices: [] };
  for (const c of d.colors ?? []) s.cases.add(c.hex.toLowerCase());
  for (const b of d.bands ?? []) s.bands.add(b.type);
  s.devices.push(d.id);
  shapes.set(key, s);
}

// A tiny server for the render page and Three.js.
const types = { ".js": "text/javascript", ".html": "text/html" };
const page = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">import { render } from "/scene.js"; window.render = render; window.ready = true;</script></body></html>`;
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  try {
    if (path === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page);
    const file = path.startsWith("/three/") ? join(root, "node_modules", path) : join(import.meta.dirname, "watch-render", path);
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));

const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const tab = await browser.newPage();
tab.on("pageerror", (e) => console.log("[render error]", e.message));
tab.on("console", (m) => m.type() === "error" && console.log("[render]", m.text()));
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
await tab.waitForFunction(() => window.ready === true);

const outRoot = resolve(root, "public/watch");
await rm(outRoot, { recursive: true, force: true });
const registry = { scale: SCALE, shapes: {}, devices: {} };
let bytes = 0;

async function shot(job, file) {
  const url = await tab.evaluate((j) => window.render(j), job);
  const png = Buffer.from(url.split(",")[1], "base64");
  const info = await sharp(png).webp({ quality: 86, alphaQuality: 100, effort: 6 }).toFile(file);
  bytes += info.size;
}

for (const s of shapes.values()) {
  const dir = resolve(outRoot, s.key);
  await mkdir(dir, { recursive: true });
  const base = { W: Math.ceil(s.g.width), H: Math.ceil(s.g.height), scale: SCALE, kind: s.kind, ...s.g };
  for (const hex of s.cases) await shot({ ...base, part: "case", caseHex: hex }, resolve(dir, `case-${hex.slice(1)}.webp`));
  await shot({ ...base, part: "glare" }, resolve(dir, "glare.webp"));
  for (const type of s.bands)
    for (const side of ["top", "bottom"]) {
      if (METAL.has(type)) await shot({ ...base, part: "band", bandType: type, side, pass: "metal" }, resolve(dir, `band-${type}-${side}-metal.webp`));
      else {
        await shot({ ...base, part: "band", bandType: type, side, pass: "diffuse" }, resolve(dir, `band-${type}-${side}-diffuse.webp`));
        await shot({ ...base, part: "band", bandType: type, side, pass: "specular" }, resolve(dir, `band-${type}-${side}-specular.webp`));
      }
    }
  registry.shapes[s.key] = { kind: s.kind, width: base.W, height: base.H, body: s.g.body, screen: s.g.screen, cases: [...s.cases], bands: [...s.bands], metal: [...s.bands].filter((t) => METAL.has(t)) };
  for (const id of s.devices) registry.devices[id] = s.key;
  console.log(`✓ ${s.key}: ${s.cases.size} cases, ${s.bands.size} straps (${s.devices.join(", ")})`);
}
await writeFile(resolve(root, "src/devices/watch-renders.json"), JSON.stringify(registry, null, 2) + "\n");
console.log(`✓ public/watch: ${(bytes / 1024).toFixed(0)} KB`);
await browser.close();
server.close();
