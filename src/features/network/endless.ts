import { apply, distance, inverse, multiply, rotation, translation, type Move, type Point } from "./hyperbolic";

/** One conversation turn in an endless tree. `word` is the route from the first turn: each digit is a choice. */
export type Place = { word: string; at: Move };

/** The shortest step at which an endless three-way tree never crosses itself: 2·acosh(2/√3). */
const LENGTH = 1.0986;
const TURN = (2 * Math.PI) / 3;
/** From a turn, take choice k. Choice 0 always leads back. */
const STEPS = [0, 1, 2].map((k) => multiply(multiply(rotation(TURN * k), translation([Math.tanh(LENGTH / 2), 0])), rotation(Math.PI)));
const BACK = STEPS.map(inverse);

export const ROOT: Place = { word: "", at: [1, 0, 0, 0] };

export function neighbour(p: Place, k: number): Place {
  if (k === 0 && p.word) return { word: p.word.slice(0, -1), at: multiply(p.at, BACK[Number(p.word.at(-1))]!) };
  return { word: p.word + k, at: multiply(p.at, STEPS[k]!) };
}

/** Every turn within `depth` choices of a place. */
export function endlessTree(from: Place, depth: number, keep: (p: Place) => boolean = () => true): Place[] {
  const out = [from];
  let edge: { p: Place; came: string | null }[] = [{ p: from, came: null }];
  for (let d = 0; d < depth; d++) {
    const next: typeof edge = [];
    for (const { p, came } of edge) for (let k = 0; k < 3; k++) {
      const n = neighbour(p, k);
      if (n.word === came || !keep(n)) continue;
      out.push(n);
      next.push({ p: n, came: p.word });
    }
    edge = next;
  }
  return out;
}

const centre: Point = [0, 0];
export const position = (p: Place): Point => apply(p.at, centre);

/** Moves the starting place to whichever turn is now closest to the middle, so travel never runs out of tree. */
export function rebase(p: Place): Place {
  for (let i = 0; i < 64; i++) {
    const here = distance(position(p), centre);
    const best = [0, 1, 2].map((k) => neighbour(p, k)).reduce((a, b) => (distance(position(a), centre) <= distance(position(b), centre) ? a : b));
    if (distance(position(best), centre) >= here - 1e-6) return p;
    p = best;
  }
  return p;
}

/** The conversation that happened: one line through the tree. Everything else is what could have happened. */
export function onMainPath(word: string): boolean {
  if (!word) return true;
  if (word[0] === "2") return false;
  for (let i = 1; i < word.length; i++) if (word[i] !== ((i % 2 === 1) === (word[0] === "0") ? "1" : "2")) return false;
  return true;
}
