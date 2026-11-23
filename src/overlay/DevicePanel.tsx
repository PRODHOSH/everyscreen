import { useMemo, useState } from "react";
import { Plus, Search, Star, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FilterPills } from "@/components/ui/filter-pills";
import { DeviceGlyph } from "@/components/device-glyph";
import { BUILT_IN_DEVICES, CATEGORY_LABELS, searchDevices } from "@/devices/library";
import type { DeviceCategory, DeviceProfile } from "@/devices/schema";
import { cn } from "@/lib/utils";
import { MAX_DEVICES, useWorkspace } from "@/store/workspace";
import { findDevice } from "@/devices/library";

type Filter = "all" | DeviceCategory | "starred";

const ORDER: DeviceCategory[] = ["phone", "tablet", "laptop", "desktop", "display"];

export function DevicePanel({ onNewDevice }: { onNewDevice: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const instances = useWorkspace((s) => s.instances);
  const selectedId = useWorkspace((s) => s.selectedId);
  const select = useWorkspace((s) => s.select);
  const remove = useWorkspace((s) => s.removeInstance);
  const adding = useWorkspace((s) => s.adding);
  const setAdding = useWorkspace((s) => s.setAdding);
  const custom = useWorkspace((s) => s.customDevices);
  const favorites = useWorkspace((s) => s.favorites);

  const all = useMemo(() => [...BUILT_IN_DEVICES, ...custom], [custom]);
  const list = useMemo(() => {
    let base = all;
    if (filter === "starred") base = all.filter((d) => favorites.includes(d.id));
    else if (filter !== "all") base = all.filter((d) => d.category === filter && !d.custom);
    return searchDevices(base, query);
  }, [all, filter, favorites, query]);

  const selectedDeviceId = instances.find((i) => i.id === selectedId)?.deviceId;
  const sections = ORDER.map((c) => ({ category: c, devices: list.filter((d) => d.category === c && !d.custom) })).filter((s) => s.devices.length);
  const customList = list.filter((d) => d.custom);

  return (
    <aside className="absolute top-3 right-[76px] bottom-3 z-20 flex w-[468px] max-w-[calc(100vw-100px)] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl">
      {/* Devices currently on the page */}
      <div className="border-b border-border px-5 pt-4 pb-4">
        <p className="text-eyebrow mb-3 text-muted-foreground">On this page</p>
        <div className="flex flex-wrap items-center gap-2.5">
          {instances.map((inst) => {
            const d = findDevice(inst.deviceId, custom);
            if (!d) return null;
            const active = inst.id === selectedId && !adding;
            return (
              <Tooltip key={inst.id}>
                <TooltipTrigger
                  render={
                    <div className="group relative">
                      <button
                        type="button"
                        onClick={() => {
                          select(inst.id);
                          setAdding(false);
                        }}
                        className={cn(
                          "flex size-14 items-center justify-center rounded-full border transition-all",
                          active ? "border-primary bg-primary/8 text-primary ring-4 ring-primary/15" : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
                        )}
                        aria-label={`Select ${d.name}`}
                        aria-pressed={active}
                      >
                        <DeviceGlyph device={d} className="size-8" />
                      </button>
                      {instances.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(inst.id)}
                          className="absolute -top-1 -right-1 hidden size-5 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm hover:text-foreground group-hover:flex"
                          aria-label={`Remove ${d.name}`}
                        >
                          <X className="size-3" />
                        </button>
                      )}
                    </div>
                  }
                />
                <TooltipContent>{d.name}</TooltipContent>
              </Tooltip>
            );
          })}
          {instances.length < MAX_DEVICES && (
            <button
              type="button"
              onClick={() => setAdding(!adding)}
              className={cn(
                "flex size-14 items-center justify-center rounded-full border border-dashed transition-all",
                adding ? "border-primary text-primary ring-4 ring-primary/15" : "border-muted-foreground/40 text-muted-foreground hover:border-primary/60 hover:text-primary",
              )}
              aria-label="Show another device side by side"
              aria-pressed={adding}
            >
              <Plus className="size-5" />
            </button>
          )}
          <p className="ml-1 min-w-0 flex-1 text-xs leading-snug text-muted-foreground">
            {adding ? "Pick a device to show next to the others." : instances.length > 1 ? "Pick a device to replace the selected one." : "Pick a device, or press + to compare up to four."}
          </p>
        </div>
      </div>

      {/* Search + filters */}
      <div className="space-y-3 border-b border-border px-5 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${all.length} devices`}
            aria-label="Search devices"
            className="h-9 w-full rounded-lg border border-input bg-transparent pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 dark:bg-input/30"
            autoFocus
          />
        </div>
        <FilterPills
          className="w-full text-xs [&>button]:px-2.5"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          pills={[
            { id: "all", label: "All" },
            { id: "phone", label: "Phones" },
            { id: "tablet", label: "Tablets" },
            { id: "laptop", label: "Laptops" },
            { id: "desktop", label: "Desktops" },
            { id: "display", label: "TV & home" },
            { id: "starred", label: "Starred" },
          ]}
        />
      </div>

      {/* Catalog */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-5">
        {sections.map((s) => (
          <section key={s.category} className="pt-3">
            <h3 className="mb-2.5 text-[13px] font-semibold">{CATEGORY_LABELS[s.category]}</h3>
            {families(s.devices).map(([family, devices]) => (
              <div key={family} className="mb-3">
                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">{family}</p>
                <Grid devices={devices} selectedDeviceId={adding ? undefined : selectedDeviceId} />
              </div>
            ))}
          </section>
        ))}

        {(filter === "all" || filter === "starred" || customList.length > 0) && (
          <section className="pt-5">
            <h3 className="mb-2.5 text-[13px] font-semibold">My devices</h3>
            <div className="grid grid-cols-4 gap-2">
              {customList.map((d) => (
                <Tile key={d.id} device={d} selected={d.id === selectedDeviceId && !adding} />
              ))}
              {filter !== "starred" && (
                <button
                  type="button"
                  onClick={onNewDevice}
                  className="flex aspect-[1/0.95] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-muted-foreground/40 text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
                >
                  <Plus className="size-5" />
                  <span className="text-[11px] font-medium">New device</span>
                </button>
              )}
            </div>
          </section>
        )}

        {list.length === 0 && !(filter === "all" && !query) && (
          <p className="py-10 text-center text-sm text-muted-foreground">{filter === "starred" && !query ? "Star a device with the ☆ on its tile to keep it here." : `Nothing matches “${query}”.`}</p>
        )}
      </div>
    </aside>
  );
}

/** Groups devices by family, keeping catalog order. */
function families(devices: DeviceProfile[]): Array<[string, DeviceProfile[]]> {
  const map = new Map<string, DeviceProfile[]>();
  for (const d of devices) map.set(d.family, [...(map.get(d.family) ?? []), d]);
  return [...map.entries()];
}

function Grid({ devices, selectedDeviceId }: { devices: DeviceProfile[]; selectedDeviceId?: string }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {devices.map((d) => (
        <Tile key={d.id} device={d} selected={d.id === selectedDeviceId} />
      ))}
    </div>
  );
}

function Tile({ device, selected }: { device: DeviceProfile; selected: boolean }) {
  const pick = useWorkspace((s) => s.pickDevice);
  const starred = useWorkspace((s) => s.favorites.includes(device.id));
  const toggleFavorite = useWorkspace((s) => s.toggleFavorite);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div className="group relative">
            <button
              type="button"
              onClick={() => pick(device.id)}
              aria-pressed={selected}
              className={cn(
                "flex aspect-[1/0.95] w-full flex-col items-center justify-center gap-1 rounded-xl border px-1.5 pt-1 pb-1.5 text-center transition-all",
                selected ? "border-primary bg-primary/6 text-primary ring-2 ring-primary/15" : "border-border text-muted-foreground hover:border-primary/45 hover:bg-primary/[0.03] hover:text-foreground",
              )}
            >
              <DeviceGlyph device={device} className="size-9 shrink-0" />
              <span className={cn("line-clamp-2 text-[11px] leading-tight font-medium", selected ? "text-primary" : "text-foreground/85")}>{device.name}</span>
              {device.fold && <span className="text-[10px] leading-none font-medium text-primary">Foldable</span>}
            </button>
            <button
              type="button"
              onClick={() => toggleFavorite(device.id)}
              aria-label={starred ? `Unstar ${device.name}` : `Star ${device.name}`}
              aria-pressed={starred}
              className={cn("absolute top-1 left-1 rounded-md p-1 text-muted-foreground transition-opacity hover:text-foreground", starred ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100")}
            >
              <Star className={cn("size-3", starred && "fill-current text-foreground")} />
            </button>
          </div>
        }
      />
      <TooltipContent>
        <span className="font-mono tabular">
          {device.viewport.width} × {device.viewport.height} @{device.devicePixelRatio}x
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
