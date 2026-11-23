import type { BandType, DeviceProfile } from "@/devices/schema";

/** The band a watch instance wears: the picked "Name|#hex", else the first band's first colour. */
export function bandOf(device: Pick<DeviceProfile, "bands">, picked?: string): { name: string; type: BandType; hex: string } {
  const bands = device.bands ?? [];
  const [name, hex] = (picked ?? "").split("|");
  const band = bands.find((b) => b.name === name) ?? bands[0];
  if (!band) return { name: "", type: "sport", hex: "#2c2c30" };
  const color = band.colors.find((c) => c.hex === hex) ?? band.colors[0];
  return { name: band.name, type: band.type, hex: color.hex };
}
