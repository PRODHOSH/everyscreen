// Renders the logo SVGs to the PNG sizes Chrome and the Web Store need.
import sharp from "sharp";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const svg = await readFile(resolve(root, "assets/logo/mark.svg"));
await mkdir(resolve(root, "public/icons"), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  await sharp(svg, { density: 600 }).resize(size, size).png().toFile(resolve(root, `public/icons/icon-${size}.png`));
}
await sharp(svg, { density: 800 }).resize(512, 512).png().toFile(resolve(root, "assets/logo/mark-512.png"));
console.log("✓ icons written to public/icons");
