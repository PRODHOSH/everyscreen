import type { StateStorage } from "zustand/middleware";
import { contextAlive, isExtension } from "./env";
import { isInPage } from "./root";

/**
 * Async key/value storage for zustand's persist middleware.
 * Uses chrome.storage.local inside the extension (survives clearing site data,
 * shared by popup and workspace) and falls back to localStorage in dev.
 */
export const extensionStorage: StateStorage = {
  async getItem(name) {
    try {
      if (isExtension) {
        if (!contextAlive()) return null;
        const v = (await chrome.storage.local.get(name))[name];
        return typeof v === "string" ? v : null;
      }
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  async setItem(name, value) {
    try {
      if (isExtension) {
        if (contextAlive()) await chrome.storage.local.set({ [name]: value });
      }
      else localStorage.setItem(name, value);
    } catch {
      /* storage full or unavailable: the app keeps working in memory */
    }
  },
  async removeItem(name) {
    try {
      if (isExtension) {
        if (contextAlive()) await chrome.storage.local.remove(name);
      }
      else localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

/** Mirrors the theme to localStorage so theme-init.js can apply it before first paint. */
export function mirrorTheme(theme: string) {
  // Never write to a website's own storage.
  if (isInPage()) return;
  try {
    localStorage.setItem("everyscreen-theme", theme);
  } catch {
    /* ignore */
  }
}
