import { clamp, ease } from "@/features/art/motion";
import type { Point } from "@/features/network/hyperbolic";

/**
 * The geometry of "Answer it twice": one strand, and the two paths it becomes. Points are fractions of the stage.
 * Each path is a smooth curve through ten control points, so the strand bends like rope and never kinks.
 */
export type Path = readonly Point[];
type Shape = { whole: Path; a: Path; b: Path };
/** The curve runs from the second point to the second last, so those two sit just outside the stage. */
const X = Array.from({ length: 10 }, (_, i) => -0.05 + ((i - 1) * 1.1) / 7);
const row = (ys: number[]): Path => ys.map((y, i) => [X[i]!, y]);
const START: Path = [[0.05, -0.19], [0.085, -0.04], [0.065, 0.114]];

const WIDE: Shape = {
  whole: row([0.5, 0.52, 0.545, 0.53, 0.5, 0.515, 0.55, 0.535, 0.505, 0.52]),
  a: row([0.5, 0.52, 0.55, 0.5, 0.19, 0.105, 0.15, 0.17, 0.135, 0.09]),
  b: row([0.5, 0.52, 0.55, 0.572, 0.645, 0.575, 0.565, 0.61, 0.575, 0.6]),
};
const TALL: Shape = {
  whole: [...START, [0.09, 0.27], [0.065, 0.42], [0.09, 0.577], [0.065, 0.73], [0.09, 0.886], [0.07, 1.04], [0.08, 1.19]],
  a: [...START, [0.075, 0.27], [0.12, 0.4], [0.34, 0.41], [0.56, 0.383], [0.8, 0.402], [1.06, 0.385], [1.3, 0.395]],
  b: [...START, [0.075, 0.27], [0.05, 0.42], [0.045, 0.57], [0.2, 0.695], [0.58, 0.652], [1.06, 0.68], [1.3, 0.66]],
};

/** When each piece of text arrives, as a share of the scroll through the section. */
export const STEPS = [0.33, 0.44, 0.64, 0.75, 0.87] as const;

export type Signal = { at: number; power: number };
export type Story = { a: number; b: number; signals: { a: Signal; b: Signal } };

/** Where the story stands. The first path lifts away, then the second falls away; a signal runs down each one as it opens. */
export function story(p: number): Story {
  const run = (from: number, to: number): Signal => { const t = clamp((p - from) / (to - from)); return { at: 0.02 + t * 1.02, power: t > 0 && t < 1 ? Math.min(1, t * 6, (1 - t) * 6) : 0 }; };
  return { a: ease(p, 0.14, 0.4), b: ease(p, 0.46, 0.7), signals: { a: run(0.05, 0.46), b: run(0.48, 0.84) } };
}

/** The two paths at this point of the story. `time` adds the slow movement of something hanging free. */
export function strands(at: Pick<Story, "a" | "b">, wide: boolean, time: number): { a: Path; b: Path } {
  const s = wide ? WIDE : TALL;
  const mix = (to: Path, k: number, phase: number): Path => s.whole.map((p, i) => {
    const q = to[i]!, sway = Math.sin(time * 0.45 + i * 1.3 + phase * k * 2) * 0.007;
    return [p[0] + (q[0] - p[0]) * k + (wide ? 0 : sway), p[1] + (q[1] - p[1]) * k + (wide ? sway : sway * 0.3)];
  });
  return { a: mix(s.a, at.a, 1), b: mix(s.b, at.b, -1) };
}

/** Position along a path, from 0 to 1: a uniform cubic B-spline, the same sum as in strandShader.ts. */
export function along(path: Path, u: number): Point {
  const t = clamp(u) * (path.length - 3), i = Math.min(path.length - 4, Math.floor(t)), f = t - i;
  const w = [(1 - f) ** 3, 3 * f ** 3 - 6 * f * f + 4, -3 * f ** 3 + 3 * f * f + 3 * f + 1, f ** 3];
  return [0, 1].map((axis) => w.reduce((sum, k, j) => sum + (k / 6) * path[i + j]![axis]!, 0)) as unknown as Point;
}
