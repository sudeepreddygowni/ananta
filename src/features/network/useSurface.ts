"use client";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { GlyphSurface } from "./surface";

/** Returns true to be called again on the next frame. */
export type Paint = (surface: GlyphSurface, now: number) => boolean;

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Runs a painter only when there is something to paint: while it asks for more frames, after a resize,
 * and when the canvas comes back into view. Nothing runs off screen.
 */
export function useSurface(ref: RefObject<HTMLCanvasElement | null>, paint: Paint, cell: [number, number]) {
  const painter = useRef(paint);
  const start = useRef<() => void>(() => {});
  const [cw, ch] = cell;
  useEffect(() => { painter.current = paint; start.current(); });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const surface = new GlyphSurface(canvas, [cw, ch], getComputedStyle(document.documentElement).getPropertyValue("--font-mono") || "monospace");
    let frame = 0, visible = true, sized = surface.resize();
    const tick = (now: number) => {
      frame = 0;
      if (sized && painter.current(surface, now) && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame && visible) frame = requestAnimationFrame(tick); };
    start.current = wake;

    const resize = new ResizeObserver(() => { sized = surface.resize(); if (sized) painter.current(surface, performance.now()); wake(); });
    const seen = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; wake(); });
    resize.observe(canvas); seen.observe(canvas);
    document.addEventListener("visibilitychange", wake);
    document.fonts.ready.then(() => { sized = surface.resize(); wake(); }, () => {});
    return () => { cancelAnimationFrame(frame); resize.disconnect(); seen.disconnect(); document.removeEventListener("visibilitychange", wake); start.current = () => {}; };
  }, [ref, cw, ch]);

  return useCallback(() => start.current(), []);
}
