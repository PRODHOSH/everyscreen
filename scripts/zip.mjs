// Packs dist/ into release/everyscreen-<version>.zip for the Chrome Web Store.
// Refuses to pack a test build.
import { zipSync } from "fflate";
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const manifest = JSON.parse(readFileSync(join(dist, "manifest.json"), "utf8"));
if (existsSync(join(dist, ".e2e-build"))) {
  console.error("✗ dist/ is a test build. Run `npm run build` first.");
  process.exit(1);
}

const files = {};
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name === ".DS_Store" || name === ".e2e-build") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else files[relative(dist, p).split("\\").join("/")] = readFileSync(p);
  }
};
walk(dist);

mkdirSync(join(root, "release"), { recursive: true });
const out = join(root, "release", `everyscreen-${manifest.version}.zip`);
writeFileSync(out, zipSync(files, { level: 9 }));
console.log(`✓ ${relative(root, out)} (${Object.keys(files).length} files, ${(statSync(out).size / 1024).toFixed(0)} KB)`);
