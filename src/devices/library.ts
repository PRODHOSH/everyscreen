import type { DeviceCategory, DeviceFamilyFile, DeviceProfile } from "./schema";
import iphone from "./data/apple-iphone.json";
import android from "./data/android-phones.json";
import tablets from "./data/tablets.json";
import laptops from "./data/laptops.json";
import desktops from "./data/desktops.json";
import tvAndHome from "./data/tv-and-home.json";

/** Family files, in the order they appear in the library. */
export const FAMILY_FILES = [iphone, android, tablets, laptops, desktops, tvAndHome] as unknown as DeviceFamilyFile[];

/** Merge a family file's defaults into each of its devices. */
export function expandFamily(file: DeviceFamilyFile): DeviceProfile[] {
  return file.devices.map((d) => {
    const { frame: dFrame, ...rest } = d;
    const { frame: fFrame, ...defaults } = file.defaults;
    return {
      manufacturer: file.manufacturer,
      category: file.category,
      family: file.family,
      ...defaults,
      ...rest,
      frame: { ...fFrame, ...dFrame },
    } as DeviceProfile;
  });
}

export const BUILT_IN_DEVICES: DeviceProfile[] = FAMILY_FILES.flatMap(expandFamily);

const builtInById = new Map(BUILT_IN_DEVICES.map((d) => [d.id, d]));

export function findDevice(id: string, custom: DeviceProfile[] = []): DeviceProfile | undefined {
  return builtInById.get(id) ?? custom.find((d) => d.id === id);
}

export const CATEGORY_LABELS: Record<DeviceCategory, string> = {
  phone: "Phones",
  tablet: "Tablets",
  laptop: "Laptops",
  desktop: "Desktops",
  display: "TV, watch & home",
  custom: "Custom",
};

/** Case-insensitive search across name, maker, family and "390x844"-style sizes. */
export function searchDevices(devices: DeviceProfile[], query: string): DeviceProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return devices;
  const terms = q.split(/\s+/);
  return devices.filter((d) => {
    const hay = `${d.name} ${d.manufacturer} ${d.family} ${d.category} ${d.viewport.width}x${d.viewport.height} ${d.viewport.width}×${d.viewport.height} ${d.year ?? ""}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

/** Groups devices by category, then by family, preserving library order. */
export function groupDevices(devices: DeviceProfile[]): Array<{ category: DeviceCategory; families: Array<{ family: string; devices: DeviceProfile[] }> }> {
  const order: DeviceCategory[] = ["phone", "tablet", "laptop", "desktop", "display", "custom"];
  return order
    .map((category) => {
      const inCat = devices.filter((d) => d.category === category);
      const families: Array<{ family: string; devices: DeviceProfile[] }> = [];
      for (const d of inCat) {
        let f = families.find((x) => x.family === d.family);
        if (!f) families.push((f = { family: d.family, devices: [] }));
        f.devices.push(d);
      }
      return { category, families };
    })
    .filter((g) => g.families.length > 0);
}
