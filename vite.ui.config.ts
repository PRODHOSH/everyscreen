import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The in-page UI: one self-contained script (CSS and fonts inlined) that the
// service worker injects into a tab when the toolbar button is clicked.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "chrome120",
    chunkSizeWarningLimit: 1500,
    lib: {
      entry: resolve(import.meta.dirname, "src/content/ui.ts"),
      formats: ["iife"],
      name: "EveryScreenUi",
      fileName: () => "ui.js",
    },
  },
});
