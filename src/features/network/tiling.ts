import { apply, distance, inverse, multiply, rotation, translation, type Move, type Point } from "./hyperbolic";

/**
 * The network without an edge: triangles meeting seven at a corner, which only fits in the hyperbolic plane.
 * Each corner is a hub with seven links. The shader in networkShader.ts folds the same pattern for every character it draws.
 */
export const DEGREE = 7;
/** Half a link, from the right triangle with angles π/7, π/3 and π/2 that tiles the pattern. */
const HALF = Math.acosh(Math.cos(Math.PI / 3) / Math.sin(Math.PI / DEGREE));
export const EDGE = 2 * HALF;
/** Where the middle of a link falls when its hub is at the centre of the disc. */
export const MIDDLE = Math.tanh(HALF / 2);

const O: Point = [0, 0];
/** From a hub to each of its seven neighbours, keeping the pattern in place. */
export const LINKS: readonly Move[] = Array.from({ length: DEGREE }, (_, k) =>
  multiply(multiply(rotation((2 * Math.PI * k) / DEGREE), translation([Math.tanh(HALF), 0])), rotation(Math.PI)));

/** Walks from hub to hub until no neighbour is closer to the point. */
function walk(to: Point): { hub: Move; steps: number } {
  let hub: Move = [1, 0, 0, 0], here = distance(O, to), steps = 0;
  for (; steps < 40; steps++) {
    let best = hub, near = here - 1e-9;
    for (const l of LINKS) { const m = multiply(hub, l), d = distance(apply(m, O), to); if (d < near) { near = d; best = m; } }
    if (best === hub) break;
    hub = best; here = near;
  }
  return { hub, steps };
}

export const hubNear = (p: Point): Point => apply(walk(p).hub, O);

/** Re-bases a view on the hub nearest the middle, so travel never runs out of precision. `step` carries old positions to new ones when inverted. */
export function settle(view: Move): { view: Move; step: Move | null } {
  const { hub, steps } = walk(apply(inverse(view), O));
  return steps ? { view: multiply(view, hub), step: hub } : { view, step: null };
}
