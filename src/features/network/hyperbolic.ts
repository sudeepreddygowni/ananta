/**
 * The hyperbolic plane drawn inside a unit disc (Poincaré model). There is no edge to reach and every point can be the centre.
 * That is how ANANTA treats a conversation, so the artwork and the working graph share this file.
 */
export type Point = readonly [number, number];
/** z → (a·z + b) / (b̄·z + ā), stored as [aRe, aIm, bRe, bIm] with |a|² − |b|² = 1. */
export type Move = readonly [number, number, number, number];

export const STILL: Move = [1, 0, 0, 0];

const mul = (a: Point, b: Point): Point => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const conj = (a: Point): Point => [a[0], -a[1]];

export function apply(m: Move, z: Point): Point {
  const a: Point = [m[0], m[1]], b: Point = [m[2], m[3]];
  const top = mul(a, z), low = mul(conj(b), z);
  const n: Point = [top[0] + b[0], top[1] + b[1]], d: Point = [low[0] + a[0], low[1] - a[1]];
  const q = d[0] * d[0] + d[1] * d[1];
  return [(n[0] * d[0] + n[1] * d[1]) / q, (n[1] * d[0] - n[0] * d[1]) / q];
}

/** First `n`, then `m`. Renormalised so long journeys do not drift. */
export function multiply(m: Move, n: Move): Move {
  const a: Point = [m[0], m[1]], b: Point = [m[2], m[3]], c: Point = [n[0], n[1]], d: Point = [n[2], n[3]];
  const ac = mul(a, c), bd = mul(b, conj(d)), ad = mul(a, d), bc = mul(b, conj(c));
  const p = ac[0] + bd[0], q = ac[1] + bd[1], r = ad[0] + bc[0], s = ad[1] + bc[1];
  const k = 1 / Math.sqrt(Math.max(1e-12, p * p + q * q - r * r - s * s));
  return [p * k, q * k, r * k, s * k];
}

export const inverse = (m: Move): Move => [m[0], -m[1], -m[2], -m[3]];

/** Carries the centre to z. */
export function translation(z: Point): Move {
  const k = 1 / Math.sqrt(Math.max(1e-9, 1 - z[0] * z[0] - z[1] * z[1]));
  return [k, 0, z[0] * k, z[1] * k];
}
export const moveToCentre = (z: Point): Move => translation([-z[0], -z[1]]);
export const rotation = (angle: number): Move => [Math.cos(angle / 2), Math.sin(angle / 2), 0, 0];

export function distance(a: Point, b: Point): number {
  const [x, y] = apply(moveToCentre(a), b);
  return 2 * Math.atanh(Math.min(1 - 1e-12, Math.hypot(x, y)));
}

/** Points along the shortest path between a and b. In the disc it is an arc. */
export function geodesic(a: Point, b: Point, steps: number): Point[] {
  const to = apply(moveToCentre(a), b);
  const r = Math.hypot(to[0], to[1]);
  if (r < 1e-9) return Array.from({ length: steps + 1 }, () => a);
  const d = Math.atanh(Math.min(r, 1 - 1e-9));
  const back = translation(a);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = Math.tanh((d * i) / steps) / r;
    return apply(back, [to[0] * t, to[1] * t]);
  });
}
