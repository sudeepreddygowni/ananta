"use client";
import { useSyncExternalStore } from "react";

/** One switch for all artwork motion on the page, plus the reader's own system setting. */
let paused = false;
const listeners = new Set<() => void>();
export const motion = {
  paused: () => paused,
  toggle: () => { paused = !paused; listeners.forEach((l) => l()); },
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const usePaused = () => useSyncExternalStore(motion.subscribe, motion.paused, () => false);

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** True when the artwork must hold still: draw the finished picture and stop. */
export const still = () => paused || reducedMotion();

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Share of the way from a to b, eased at both ends. */
export const ease = (v: number, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Moves towards a target at the same speed on any screen. */
export const follow = (from: number, to: number, dt: number, rate: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
