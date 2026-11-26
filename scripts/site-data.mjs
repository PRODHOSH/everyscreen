// Writes the device lists on the website from the extension's own device data,
// so the site always matches what ships. Run after changing src/devices/data:
//   npm run site:data
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dataDir = resolve(root, "src/devices/data");
const order = ["apple-iphone.json", "android-phones.json", "tablets.json", "laptops.json", "desktops.json", "tv-and-home.json"];
const files = [...order, ...readdirSync(dataDir).filter((f) => f.endsWith(".json") && !order.includes(f))];

const devices = files.flatMap((f) => {
  const file = JSON.parse(readFileSync(resolve(dataDir, f), "utf8"));
  return file.devices.map((d) => ({ manufacturer: file.manufacturer, category: file.category, ...d }));
});

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const swatches = (d, max = 5) =>
  (d.colors ?? [])
    .slice(0, max)
    .map((c) => `<i class="sw" data-c="${esc(c.hex)}" title="${esc(c.name)}"></i>`)
    .join("");

const groups = [
  { id: "phones", label: "Phones", match: (d) => d.category === "phone" },
  { id: "tablets", label: "Tablets", match: (d) => d.category === "tablet" },
  { id: "laptops", label: "Laptops", match: (d) => d.category === "laptop" },
  { id: "desktops", label: "Desktops & monitors", match: (d) => d.category === "desktop" },
  { id: "more", label: "TVs, watches & home", match: (d) => d.category === "display" },
];

const tabs = groups
  .map((g, i) => `<button type="button" role="tab" class="tab" id="tab-${g.id}" aria-controls="panel-${g.id}" aria-selected="${i === 0}">${esc(g.label)} <span>${devices.filter(g.match).length}</span></button>`)
  .join("\n          ");
const panels = groups
  .map((g, i) => {
    const items = devices
      .filter(g.match)
      .map((d) => `<li><span class="dn">${esc(d.name)}</span><span class="dm">${esc(d.manufacturer)}</span><span class="sws">${swatches(d)}</span></li>`)
      .join("");
    return `<ul role="tabpanel" class="device-list" id="panel-${g.id}" aria-labelledby="tab-${g.id}"${i === 0 ? "" : " hidden"}>${items}</ul>`;
  })
  .join("\n        ");

// A few devices for the "picker" visual in the features grid.
const pickerIds = ["iphone-18-pro", "galaxy-s26-ultra", "pixel-11-pro", "macbook-neo-13", "iphone-duo", "galaxy-z-fold8", "ipad-pro-11", "apple-watch-ultra-4", "imac-24", "nothing-phone-3"];
const picker = pickerIds
  .map((id) => devices.find((d) => d.id === id))
  .filter(Boolean)
  .map((d) => `<li><span class="dn">${esc(d.name)}</span><span class="sws">${swatches(d, 4)}</span></li>`)
  .join("");

let html = readFileSync(resolve(root, "site/index.html"), "utf8");
const put = (name, content) => {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!re.test(html)) throw new Error(`Missing <!-- ${name}:start --> marker in site/index.html`);
  html = html.replace(re, `$1\n${content}\n$2`);
};
put("device-tabs", tabs);
put("device-panels", panels);
put("picker", picker);
html = html.replace(/(<span data-count="total">)\d+(<\/span>)/g, `$1${devices.length}$2`);
html = html.replace(/(<span data-count="brands">)\d+(<\/span>)/g, `$1${new Set(devices.map((d) => d.manufacturer).filter((m) => m !== "Generic")).size}$2`);
writeFileSync(resolve(root, "site/index.html"), html);
console.log(`✓ site/index.html: ${devices.length} devices`);
