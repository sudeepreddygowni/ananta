"use client";
import { useEffect, useRef, useState } from "react";
import { lakh } from "@/features/review/outcome";
import { DEEP } from "@/features/network/EndlessNetwork";
import type { Point } from "@/features/network/hyperbolic";
import type { Segment } from "@/features/network/raster";
import { reducedMotion, useSurface } from "@/features/network/useSurface";
import { sampleNode } from "./sample";
import s from "./Fork.module.css";

type Route = { points: Point[]; from: number; to: number };
/** Fractions of the stage. The same numbers place the text in Fork.module.css. */
const WIDE = { trunk: [[-0.02, 0.56], [0.36, 0.56]], a: [[0.36, 0.56], [0.41, 0.52], [0.49, 0.3], [0.54, 0.27], [1.02, 0.27]], b: [[0.36, 0.56], [0.41, 0.6], [0.49, 0.74], [0.54, 0.76], [1.02, 0.76]] } satisfies Record<string, Point[]>;
const TALL = { trunk: [[0.075, -0.02], [0.075, 0.36]], a: [[0.075, 0.36], [0.1, 0.4], [0.16, 0.42], [1.02, 0.42]], b: [[0.075, 0.36], [0.075, 0.68], [0.1, 0.725], [0.16, 0.745], [1.02, 0.745]] } satisfies Record<string, Point[]>;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Cuts a route at the share of its length that has been reached. */
function reached(points: readonly Point[], share: number): [Point, Point][] {
  const parts = points.slice(1).map((b, i) => [points[i]!, b] as [Point, Point]);
  const size = parts.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  let left = size.reduce((x, y) => x + y, 0) * share;
  return parts.flatMap(([a, b], i) => {
    if (left <= 0) return [];
    const k = Math.min(1, left / size[i]!); left -= size[i]!;
    return [[a, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]] as [Point, Point]];
  });
}

const STEPS = [0.1, 0.27, 0.42, 0.56, 0.72, 0.86];

/** One moment, answered twice. Scrolling tells it; every word is in the page from the start. */
export function Fork() {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), progress = useRef(0);
  const [step, setStep] = useState(0);
  const start = sampleNode("start"), a = sampleNode("a1"), b = sampleNode("b1");

  const paint = useSurface(canvas, (surface) => {
    const { width: w, height: h } = surface, p = reducedMotion() ? 1 : progress.current, shape = w > 899 ? WIDE : TALL;
    const thick = Math.max(20, Math.min(w, h) * 0.055);
    const segments: Segment[] = [];
    const px = (q: Point): Point => [q[0] * w, q[1] * h];
    const route = ({ points, from, to }: Route, tone: number, level: number, size: number) => { for (const [x, y] of reached(points, clamp((p - from) / (to - from)))) segments.push({ a: px(x), b: px(y), width: thick * size, tone, level }); };
    const dimA = p > 0.45;
    route({ points: shape.trunk, from: -0.14, to: 0.14 }, 1, 1, 1);
    route({ points: shape.a, from: 0.12, to: 0.36 }, dimA ? 0 : 1, 0.9, dimA ? 0.7 : 0.9);
    route({ points: shape.b, from: 0.48, to: 0.74 }, 1, 1, 1.05);
    surface.draw({ segments, disc: { x: w / 2, y: h / 2, rx: w, ry: h }, palette: DEEP });
    return false;
  }, [7, 12]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = el.getBoundingClientRect(), p = clamp(-box.top / Math.max(1, box.height - window.innerHeight));
      progress.current = p;
      setStep(reducedMotion() ? STEPS.length : STEPS.filter((x) => p >= x).length);
      paint();
    };
    const queue = () => { frame ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", queue, { passive: true }); addEventListener("resize", queue);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", queue); removeEventListener("resize", queue); };
  }, [paint]);

  const show = (at: number) => ({ "data-on": step >= at || undefined });
  return (
    <section ref={root} className={s.story} aria-labelledby="fork">
      <div className={s.stage}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className={s.open}>
          <h2 id="fork">Answer it twice.</h2>
          <p className={s.who}>Kavya, HR partner</p>
          <blockquote>{start.character.text}</blockquote>
        </div>
        <div className={s.answer} data-branch="a" data-dim={step >= 3 || undefined}>
          <p className={s.said} {...show(1)}>{a.user!.text}</p>
          <div className={s.result} {...show(2)}><b>{lakh(a.state.offer!.currentLpa)}</b><blockquote>{a.character.text}</blockquote></div>
        </div>
        <div className={s.answer} data-branch="b">
          <p className={s.said} {...show(4)}>{b.user!.text}</p>
          <div className={s.result} {...show(5)}><b>{lakh(b.state.offer!.currentLpa)}</b><blockquote>{b.character.text}</blockquote></div>
        </div>
        <p className={s.end} {...show(6)}>Same person. Same budget. One sentence changed.</p>
      </div>
    </section>
  );
}
