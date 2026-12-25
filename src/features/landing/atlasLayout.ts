import { childrenOf, pathTo } from "@/features/simulation/engine/tree";
import type { ConversationNode } from "@/schemas";

export type XY = { x: number; y: number };
/** Where a turn sits, from -1 to 1 each way. `angle` is the way its thread is heading; `endings` counts the conversations that pass through it. */
export type Spot = XY & { id: string; parentId: string | null; angle: number; depth: number; endings: number };

const CURL = 0.6;

/**
 * The start in the middle, replies outwards, endings round the rim. Each ending owns a slice of the circle,
 * and the endings you could still reach from the chosen turn get a wider one, so the map leans towards what you are reading.
 */
export function atlasLayout(nodes: readonly ConversationNode[], focusId: string): Map<string, Spot> {
  const root = nodes.find((n) => n.parentId === null)!;
  const path = new Set(pathTo(nodes, focusId).map((n) => n.id));
  const deepest = Math.max(...nodes.map((n) => pathTo(nodes, n.id).length - 1), 1);
  const spots = new Map<string, Spot>();
  let turn = 0;
  const visit = (n: ConversationNode, depth: number, near: boolean): { angle: number; endings: number } => {
    const kids = childrenOf(nodes, n.id), inside = near || (path.has(n.id) && n.id === focusId && depth > 0);
    let angle: number, endings = 1;
    if (kids.length) {
      const parts = kids.map((k, i) => { if (i && depth === 0) turn += 0.45; return visit(k, depth + 1, inside); });
      angle = (parts[0]!.angle + parts.at(-1)!.angle) / 2; endings = parts.reduce((s, p) => s + p.endings, 0);
    } else {
      const slice = inside || path.has(n.id) ? 1.5 : 1;
      angle = turn + slice / 2; turn += slice;
    }
    const ring = depth / deepest, r = depth === 0 ? 0 : kids.length ? 0.06 + ring * 0.94 : 0.64 + ring * 0.36;
    spots.set(n.id, { id: n.id, parentId: n.parentId, angle, depth, endings, x: r, y: 0 });
    return { angle, endings };
  };
  visit(root, 0, false);
  turn += 0.45;
  for (const s of spots.values()) {
    const r = s.x, a = (s.angle / turn) * 2 * Math.PI - 2.9 + CURL * r; // the whole map turns a little as it grows, like something that grew
    s.x = Math.cos(a) * r; s.y = Math.sin(a) * r; s.angle = a + Math.atan(CURL * r);
  }
  return spots;
}

/** A curve from one turn to the next that leaves and arrives along each turn's own direction. */
export function link(a: XY, b: XY, out: XY, into: XY): (t: number) => XY {
  const reach = Math.hypot(b.x - a.x, b.y - a.y) * 0.42;
  const p = { x: a.x + out.x * reach, y: a.y + out.y * reach }, q = { x: b.x - into.x * reach, y: b.y - into.y * reach };
  return (t) => {
    const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
    return { x: w[0] * a.x + w[1] * p.x + w[2] * q.x + w[3] * b.x, y: w[0] * a.y + w[1] * p.y + w[2] * q.y + w[3] * b.y };
  };
}

/** The direction with the most room for a label: straight out from an ending, otherwise the widest gap between its links. */
export function clearSide(spots: ReadonlyMap<string, Spot>, id: string): number {
  const me = spots.get(id)!, links = [...spots.values()].filter((s) => s.parentId === id || s.id === me.parentId).map((s) => Math.atan2(s.y - me.y, s.x - me.x)).sort((a, b) => a - b);
  if (links.length < 2) return me.angle;
  const gaps = links.map((a, i) => ({ a, size: (i + 1 < links.length ? links[i + 1]! : links[0]! + 2 * Math.PI) - a }));
  const below = me.depth ? [] : gaps.filter((g) => g.size > 1.54 && Math.sin(g.a + g.size / 2) > 0); // the start is crowded above, where its neighbours keep their labels
  const open = below.length ? below : gaps, best = open.reduce((x, y) => (y.size > x.size ? y : x), open[0]!);
  return best.a + best.size / 2;
}
