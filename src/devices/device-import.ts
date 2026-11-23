import { validateDevice, type DeviceProfile } from "./schema";
import { BUILT_IN_DEVICES } from "./library";

export const EXPORT_FORMAT = "everyscreen.devices";

/** Parses an export file, a single device or a bare array. Returns valid devices plus per-item problems. */
export function parseDeviceImport(text: string): { devices: DeviceProfile[]; problems: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { devices: [], problems: ["The file isn't valid JSON."] };
  }
  const items: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { devices?: unknown }).devices)
      ? (data as { devices: unknown[] }).devices
      : [data];
  const devices: DeviceProfile[] = [];
  const problems: string[] = [];
  const builtIn = new Set(BUILT_IN_DEVICES.map((d) => d.id));
  items.slice(0, 500).forEach((item, i) => {
    const errs = validateDevice(item);
    const label = (item as { name?: string })?.name ?? `Item ${i + 1}`;
    if (errs.length) return problems.push(`${label}: ${errs[0]}`);
    const d = item as DeviceProfile;
    // Never shadow a built-in device.
    const id = builtIn.has(d.id) ? `custom-${d.id}` : d.id;
    devices.push({ ...d, id, custom: true });
  });
  return { devices, problems };
}

