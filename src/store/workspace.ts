import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DeviceProfile, Orientation } from "@/devices/schema";
import { findDevice } from "@/devices/library";
import { extensionStorage, mirrorTheme } from "@/lib/storage";
import { DEFAULT_SETTINGS, migrateSettings, type Settings } from "./settings";

export interface Instance {
  id: string;
  deviceId: string;
  orientation: Orientation;
  /** Chosen finish (hex). Defaults to the device's first colour. */
  color?: string;
  /** Foldables only. */
  folded?: boolean;
  /** Watches: chosen band as "Band name|#hex". */
  band?: string;
  /** Browser zoom inside the device (1 = 100%), like Chrome's own zoom. */
  pageZoom?: number;
}

export type Panel = "devices" | "info" | "zoom" | null;

export interface WorkspaceState {
  /** The page being previewed (the tab's URL). Not persisted. */
  url: string;
  instances: Instance[];
  selectedId: string | null;
  zoom: "fit" | number;
  panel: Panel;
  /** When set, the next device picked is added instead of replacing the selected one. */
  adding: boolean;
  favorites: string[];
  recents: string[];
  customDevices: DeviceProfile[];
  settings: Settings;
  hydrated: boolean;

  setUrl: (url: string) => void;
  pickDevice: (deviceId: string) => void;
  addDevice: (deviceId: string) => void;
  setDevices: (deviceIds: string[]) => void;
  removeInstance: (id: string) => void;
  select: (id: string | null) => void;
  rotate: (id: string) => void;
  setColor: (id: string, hex: string) => void;
  setFolded: (id: string, folded: boolean) => void;
  setBand: (id: string, band: string) => void;
  setPageZoom: (id: string, zoom: number) => void;
  setZoom: (zoom: "fit" | number) => void;
  setPanel: (panel: Panel) => void;
  togglePanel: (panel: Exclude<Panel, null>) => void;
  setAdding: (v: boolean) => void;
  toggleFavorite: (deviceId: string) => void;
  saveCustomDevice: (device: DeviceProfile) => void;
  deleteCustomDevice: (deviceId: string) => void;
  importCustomDevices: (devices: DeviceProfile[]) => number;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
}

/** Most devices that can sit side by side in one tab. */
export const MAX_DEVICES = 4;

let counter = 0;
const newId = () => `i${Date.now().toString(36)}${(counter++).toString(36)}`;
const instanceFor = (d: DeviceProfile): Instance => ({ id: newId(), deviceId: d.id, orientation: d.defaultOrientation });
const pushRecent = (recents: string[], id: string) => [id, ...recents.filter((r) => r !== id)].slice(0, 10);

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      url: "",
      instances: DEFAULT_SETTINGS.defaultDevices.map((id) => instanceFor(findDevice(id)!)),
      selectedId: null,
      zoom: "fit",
      panel: null,
      adding: false,
      favorites: [],
      recents: [],
      customDevices: [],
      settings: DEFAULT_SETTINGS,
      hydrated: false,

      setUrl: (url) => set({ url }),

      /** Replaces the selected device (or adds one when "+" was pressed). */
      pickDevice: (deviceId) => {
        const s = get();
        const device = findDevice(deviceId, s.customDevices);
        if (!device) return;
        if (s.adding || !s.instances.length) return get().addDevice(deviceId);
        const target = s.instances.find((i) => i.id === s.selectedId) ?? s.instances[0];
        set({
          instances: s.instances.map((i) => (i.id === target.id ? { ...instanceFor(device), id: newId() } : i)),
          recents: pushRecent(s.recents, deviceId),
        });
        // The replaced card gets a fresh id so its frame reloads with the new device's user agent.
        const replaced = get().instances.find((i) => !s.instances.some((o) => o.id === i.id));
        if (replaced) set({ selectedId: replaced.id });
      },

      addDevice: (deviceId) => {
        const s = get();
        const device = findDevice(deviceId, s.customDevices);
        if (!device || s.instances.length >= MAX_DEVICES) return;
        const inst = instanceFor(device);
        set({ instances: [...s.instances, inst], selectedId: inst.id, adding: false, recents: pushRecent(s.recents, deviceId) });
      },

      setDevices: (deviceIds) => {
        const custom = get().customDevices;
        const insts = deviceIds
          .map((id) => findDevice(id, custom))
          .filter((d): d is DeviceProfile => !!d)
          .slice(0, MAX_DEVICES)
          .map(instanceFor);
        if (insts.length) set({ instances: insts, selectedId: insts[0].id });
      },

      removeInstance: (id) =>
        set((s) => {
          if (s.instances.length <= 1) return s;
          const instances = s.instances.filter((i) => i.id !== id);
          return { instances, selectedId: s.selectedId === id ? instances[0].id : s.selectedId };
        }),

      select: (selectedId) => set({ selectedId }),

      rotate: (id) =>
        set((s) => ({
          instances: s.instances.map((i) => {
            if (i.id !== id) return i;
            const device = findDevice(i.deviceId, s.customDevices);
            if (!device || device.orientations.length < 2) return i;
            return { ...i, orientation: i.orientation === "portrait" ? "landscape" : "portrait" };
          }),
        })),

      setColor: (id, color) => set((s) => ({ instances: s.instances.map((i) => (i.id === id ? { ...i, color } : i)) })),
      // A foldable opens in its natural orientation: cover upright, inner screen wide.
      setFolded: (id, folded) =>
        set((s) => ({
          instances: s.instances.map((i) => {
            if (i.id !== id) return i;
            const d = findDevice(i.deviceId, s.customDevices);
            if (!d) return i;
            const vp = folded && d.fold ? d.fold.viewport : d.viewport;
            return { ...i, folded, orientation: vp.height >= vp.width ? "portrait" : "landscape" };
          }),
        })),
      setBand: (id, band) => set((s) => ({ instances: s.instances.map((i) => (i.id === id ? { ...i, band } : i)) })),
      setPageZoom: (id, z) =>
        set((s) => ({ instances: s.instances.map((i) => (i.id === id ? { ...i, pageZoom: Math.min(5, Math.max(0.25, Math.round(z * 100) / 100)) } : i)) })),

      setZoom: (zoom) => set({ zoom }),
      setPanel: (panel) => set({ panel, adding: panel === "devices" ? get().adding : false }),
      togglePanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel, adding: false })),
      setAdding: (adding) => set({ adding }),

      toggleFavorite: (deviceId) => set((s) => ({ favorites: s.favorites.includes(deviceId) ? s.favorites.filter((f) => f !== deviceId) : [...s.favorites, deviceId] })),

      saveCustomDevice: (device) =>
        set((s) => {
          const d = { ...device, custom: true };
          const exists = s.customDevices.some((c) => c.id === d.id);
          return { customDevices: exists ? s.customDevices.map((c) => (c.id === d.id ? d : c)) : [...s.customDevices, d] };
        }),

      deleteCustomDevice: (deviceId) =>
        set((s) => {
          const instances = s.instances.filter((i) => i.deviceId !== deviceId);
          const fallback = instances.length ? instances : [instanceFor(findDevice(DEFAULT_SETTINGS.defaultDevices[0])!)];
          return {
            customDevices: s.customDevices.filter((c) => c.id !== deviceId),
            instances: fallback,
            selectedId: fallback[0].id,
            favorites: s.favorites.filter((f) => f !== deviceId),
            recents: s.recents.filter((r) => r !== deviceId),
          };
        }),

      importCustomDevices: (devices) => {
        devices.forEach((d) => get().saveCustomDevice(d));
        return devices.length;
      },

      updateSettings: (patch) =>
        set((s) => {
          if (patch.theme) mirrorTheme(patch.theme);
          return { settings: { ...s.settings, ...patch } };
        }),

      resetSettings: () => {
        mirrorTheme(DEFAULT_SETTINGS.theme);
        set({ settings: DEFAULT_SETTINGS });
      },
    }),
    {
      name: "everyscreen",
      version: 2,
      storage: createJSONStorage(() => extensionStorage),
      partialize: (s) => ({ instances: s.instances, zoom: s.zoom, favorites: s.favorites, recents: s.recents, customDevices: s.customDevices, settings: s.settings }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<WorkspaceState>;
        const settings = migrateSettings(p.settings);
        const customDevices = Array.isArray(p.customDevices) ? p.customDevices : [];
        const saved = Array.isArray(p.instances) ? p.instances.filter((i) => !!findDevice(i.deviceId, customDevices)).slice(0, MAX_DEVICES) : [];
        const instances = settings.rememberDevices && saved.length ? saved : settings.defaultDevices.map((id) => findDevice(id, customDevices)).filter((d): d is DeviceProfile => !!d).map(instanceFor);
        const list = instances.length ? instances : current.instances;
        return { ...current, ...p, settings, customDevices, instances: list, selectedId: list[0]?.id ?? null, zoom: settings.defaultZoom };
      },
      onRehydrateStorage: () => (state) => {
        if (state) mirrorTheme(state.settings.theme);
        useWorkspace.setState({ hydrated: true });
      },
    },
  ),
);

export function useDevice(deviceId: string | undefined): DeviceProfile | undefined {
  const custom = useWorkspace((s) => s.customDevices);
  return deviceId ? findDevice(deviceId, custom) : undefined;
}
