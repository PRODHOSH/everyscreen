/** DOM elements of each device card, used by capture and recording. */
const devices = new Map<string, HTMLDivElement>();
const screens = new Map<string, HTMLDivElement>();
let canvasEl: HTMLDivElement | null = null;

export const elements = {
  setDevice: (id: string, el: HTMLDivElement | null) => (el ? devices.set(id, el) : devices.delete(id)),
  setScreen: (id: string, el: HTMLDivElement | null) => (el ? screens.set(id, el) : screens.delete(id)),
  setCanvas: (el: HTMLDivElement | null) => (canvasEl = el),
  device: (id: string) => devices.get(id) ?? null,
  screen: (id: string) => screens.get(id) ?? null,
  canvas: () => canvasEl,
};
