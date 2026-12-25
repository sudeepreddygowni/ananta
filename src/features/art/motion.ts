"use client";
import { useSyncExternalStore } from "react";

/** One switch for all artwork motion on the page, plus the reader's own system setting. The choice is kept in this browser. */
let paused: boolean | null = null;
const KEY = "ananta.motion";
const now = () => (paused ??= (() => { try { return localStorage.getItem(KEY) === "off"; } catch { return false; } })());
const listeners = new Set<() => void>();
export const motion = {
  paused: now,
  toggle: () => { paused = !now(); try { localStorage.setItem(KEY, paused ? "off" : "on"); } catch {} listeners.forEach((l) => l()); },
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const usePaused = () => useSyncExternalStore(motion.subscribe, motion.paused, () => false);

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** True when the artwork must hold still: draw the finished picture and stop. */
export const still = () => now() || reducedMotion();

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Share of the way from a to b, eased at both ends. */
export const ease = (v: number, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Moves towards a target at the same speed on any screen. */
export const follow = (from: number, to: number, dt: number, rate: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
