import { toast } from "sonner";
import type { DeviceProfile } from "@/devices/schema";
import { EXPORT_FORMAT, parseDeviceImport } from "@/devices/device-import";
import { useWorkspace } from "@/store/workspace";
import { downloadBlob } from "./download";

export function exportDevices(devices: DeviceProfile[], filename = "everyscreen-devices.json") {
  const payload = { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), devices: devices.map(({ custom: _c, ...d }) => d) };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), filename);
}

export function importDevicesFromFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) return toast.error("That file is too large to be a device list.");
    const { devices, problems } = parseDeviceImport(await file.text());
    if (devices.length) useWorkspace.getState().importCustomDevices(devices);
    if (devices.length && !problems.length) toast.success(`Imported ${devices.length} device${devices.length === 1 ? "" : "s"}`);
    else if (devices.length) toast.warning(`Imported ${devices.length}, skipped ${problems.length}`, { description: problems.slice(0, 3).join("\n") });
    else toast.error("Nothing was imported", { description: problems.slice(0, 3).join("\n") });
  };
  input.click();
}
