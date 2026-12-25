"use client";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { motion } from "./motion";

export type Size = { width: number; height: number; dpr: number };
/** `draw` returns how long until the next picture is wanted, in milliseconds: 0 for the next frame, Infinity to rest. */
export type Art = { resize(size: Size): void; draw(now: number, dt: number): number; dispose?(): void };
export const REST = Infinity;
/** Slow drift looks the same at 30 pictures a second and costs half as much. */
export const DRIFT = 32;

type Contexts = { webgl2: WebGL2RenderingContext; "2d": CanvasRenderingContext2D };

/**
 * Runs artwork only while it can be seen: never off screen, in a hidden tab, or while it rests.
 * If frames arrive late the canvas gives up resolution first, then drifting. Without WebGL2 the canvas is marked and CSS shows a still picture.
 */
export function useArt<K extends keyof Contexts>(ref: RefObject<HTMLCanvasElement | null>, kind: K, make: (context: Contexts[K], calm: () => boolean) => Art, options?: { depth?: boolean }) {
  const wake = useRef<() => void>(() => {});
  const maker = useRef(make);
  const depth = options?.depth ?? false;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext(kind, kind === "2d" ? { alpha: false } : { alpha: false, antialias: false, depth, powerPreference: "low-power" }) as Contexts[K] | null;
    if (!context) { canvas.dataset.flat = ""; return; }
    let art: Art | null = null, frame = 0, last = 0, wait = 0, seen = true, cap = 2, calm = false, late = 0, counted = 0, dead = false;
    const build = () => { try { art = maker.current(context, () => calm); } catch (e) { canvas.dataset.flat = ""; console.warn("Artwork is off:", e); } };
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!art || !width || !height) return;
      const dpr = Math.min(devicePixelRatio || 1, cap);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      art.resize({ width, height, dpr });
      wait = art.draw(performance.now(), 0); // the canvas is empty after a resize, so fill it at once
    };
    const tick = (now: number) => {
      frame = 0;
      if (!art || !seen || document.hidden) { last = 0; return; }
      const dt = last ? now - last : 16;
      if (last && dt < wait - 6) { frame = requestAnimationFrame(tick); return; }
      if (last && dt < 400) {
        late += dt - Math.max(wait, 16.7);
        if (++counted === 12) { if (late / 12 > 14) { const now = Math.min(devicePixelRatio || 1, cap); if (now > 1) { cap = now > 1.5 ? 1.5 : 1; resize(); } else calm = true; } counted = 0; late = 0; }
      }
      last = now;
      wait = art.draw(now, Math.min(60, dt) / 1000);
      if (wait === Infinity) last = 0; else frame = requestAnimationFrame(tick);
    };
    const start = () => { wait = Math.min(wait, 0); if (!frame && !dead) frame = requestAnimationFrame(tick); };
    const lost = (e: Event) => { e.preventDefault(); art = null; }; // `art` stays empty until the context comes back
    const back = () => { build(); resize(); start(); };
    build(); resize(); start();
    wake.current = start;
    canvas.addEventListener("webglcontextlost", lost); canvas.addEventListener("webglcontextrestored", back);
    const sized = new ResizeObserver(() => { resize(); start(); });
    const shown = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; if (seen) start(); });
    sized.observe(canvas); shown.observe(canvas);
    document.addEventListener("visibilitychange", start);
    document.fonts.ready.then(() => { if (!dead) { resize(); start(); } }, () => {});
    const off = motion.subscribe(start);
    return () => {
      dead = true; cancelAnimationFrame(frame); off(); sized.disconnect(); shown.disconnect(); document.removeEventListener("visibilitychange", start);
      canvas.removeEventListener("webglcontextlost", lost); canvas.removeEventListener("webglcontextrestored", back);
      art?.dispose?.(); wake.current = () => {};
    };
  }, [ref, kind, depth]);

  return useCallback(() => wake.current(), []);
}
