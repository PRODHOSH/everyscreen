/// <reference types="vitest/config" />
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Builds the overlay page (the UI shown on top of a tab). The service worker and the
// in-frame agents are bundled separately by scripts/build-extension.mjs because
// they must be self-contained files with no shared chunks.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "chrome120",
    // One local bundle; nothing is downloaded over the network, so splitting buys little.
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        overlay: resolve(import.meta.dirname, "overlay.html"),
        offscreen: resolve(import.meta.dirname, "offscreen.html"),
        recording: resolve(import.meta.dirname, "recording.html"),
        mic: resolve(import.meta.dirname, "mic.html"),
      },
    },
  },
  server: { port: 5199, open: false },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
