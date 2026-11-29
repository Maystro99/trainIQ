import { useSyncExternalStore } from "react";

// Where the header brand mark sits on screen, so the splash can fly to it.
export type BrandTarget = {
  x: number;
  y: number;
  size: number;
  light: boolean;
};

let target: BrandTarget | null = null;
let hidden = true;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getBrandTarget = () => target;
// The mounted mark registers a live measurer, so the splash reads its position
// at flight time (after safe-area insets and layout have settled), not a stale one.
let measurer: ((done: (t: BrandTarget | null) => void) => void) | null = null;
export const registerBrandMeasurer = (fn: typeof measurer) => {
  measurer = fn;
  return () => {
    if (measurer === fn) measurer = null;
  };
};
export const measureBrandTarget = (done: (t: BrandTarget | null) => void) =>
  measurer ? measurer(done) : done(null);
export const setBrandTarget = (next: BrandTarget) => {
  target = next;
  emit();
};
export const subscribeBrand = subscribe;
// The real marks stay invisible until the splash icon has landed on one.
export const setBrandHidden = (value: boolean) => {
  hidden = value;
  emit();
};
export const useBrandHidden = () =>
  useSyncExternalStore(
    subscribe,
    () => hidden,
    () => hidden,
  );
