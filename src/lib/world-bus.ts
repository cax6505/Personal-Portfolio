import type { World } from "@/world/engine";

/** The one running world, shared between the canvas in the layout and the page on top of it. */
let world: World | null = null;
const ready = new Set<(w: World) => void>();

export function publishWorld(w: World | null) {
  world = w;
  if (w) ready.forEach((f) => f(w));
}
export const getWorld = () => world;
export function onWorld(f: (w: World) => void) {
  if (world) f(world);
  ready.add(f);
  return () => {
    ready.delete(f);
  };
}

const STATUS = "world:status";
export function actOn(stop: number) {
  const message = world?.act(stop);
  if (message) window.dispatchEvent(new CustomEvent(STATUS, { detail: { stop, message } }));
}
export function onStatus(stop: number, f: (message: string) => void) {
  const h = (e: Event) => {
    const d = (e as CustomEvent<{ stop: number; message: string }>).detail;
    if (d.stop === stop) f(d.message);
  };
  window.addEventListener(STATUS, h);
  return () => window.removeEventListener(STATUS, h);
}
