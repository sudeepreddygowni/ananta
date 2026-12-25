import type { ConversationNode } from "@/schemas";

export type Dot = { x: number; y: number };
export type Placed = Dot & { id: string; parentId: string | null; turn: number; /** Degrees off the first path. */ lane: number };

export const RADIUS = 100;
/** Where every path starts: the cusp of the Horizon mark, a little left of the top. */
const CUSP = (24 * Math.PI) / 180, ORIGIN: Dot = { x: -RADIUS * Math.sin(CUSP), y: -RADIUS * Math.cos(CUSP) };
const FIRST = 40, WIDEST = 64, STEP = 48;

/**
 * The session as a dial. Rings are turns, and they all touch at the start, so turn 5 is on ring 5 in every branch.
 * The first answers run straight across. A branch leaves at an angle, earlier branches further out, so no lines cross.
 */
export function layoutDial(nodes: readonly ConversationNode[], maxTurns: number): { origin: Dot; rings: (Dot & { r: number })[]; points: Placed[] } {
  // Early turns get a little more room than late ones, because every conversation has early turns.
  const across = (turn: number) => FIRST + (2 * RADIUS - FIRST) * ((Math.min(turn, maxTurns) - 1) / Math.max(1, maxTurns - 1)) ** 0.8;
  const rings = Array.from({ length: maxTurns }, (_, i) => { const r = across(i + 1) / 2; return { x: ORIGIN.x * (1 - r / RADIUS), y: ORIGIN.y * (1 - r / RADIUS), r }; });

  const kids = new Map<string, ConversationNode[]>(), turn = new Map<string, number>();
  for (const n of nodes) { turn.set(n.id, n.parentId ? turn.get(n.parentId)! + 1 : 0); if (n.parentId) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]); }
  const isFork = (n: ConversationNode) => n.branch.kind === "word-fork";
  /** Forks that leave the path starting here, latest first. */
  const forksOf = (start: ConversationNode): ConversationNode[] => {
    const out: ConversationNode[] = [];
    for (let n: ConversationNode | undefined = start; n; ) { const next: ConversationNode[] = kids.get(n.id) ?? []; out.unshift(...next.filter(isFork).reverse()); n = next.find((k) => !isFork(k)); }
    return out;
  };

  const lane = new Map<string, number>(), root = nodes.find((n) => n.parentId === null);
  if (root) {
    const inOrder = nodes.filter(isFork), outermost = forksOf(root), sides: ConversationNode[][] = [[], []];
    const visit = (fork: ConversationNode, side: ConversationNode[]) => { side.push(fork); for (const f of forksOf(fork)) visit(f, side); };
    const top = inOrder.filter((f) => outermost.includes(f));
    for (const f of outermost) visit(f, sides[top.indexOf(f) % 2]!);
    sides.forEach((side, s) => side.forEach((f, i) => lane.set(f.id, (s ? -1 : 1) * Math.min(STEP, WIDEST / side.length) * (i + 1))));
  }
  const points = nodes.map((n): Placed => {
    if (!n.parentId) { lane.set(n.id, 0); return { id: n.id, parentId: null, turn: 0, lane: 0, ...ORIGIN }; }
    if (!lane.has(n.id)) lane.set(n.id, lane.get(n.parentId) ?? 0);
    const at = lane.get(n.id)!, angle = Math.PI / 2 - CUSP + (at * Math.PI) / 180, away = across(turn.get(n.id)!) * Math.cos((at * Math.PI) / 180);
    return { id: n.id, parentId: n.parentId, turn: turn.get(n.id)!, lane: at, x: ORIGIN.x + away * Math.cos(angle), y: ORIGIN.y + away * Math.sin(angle) };
  });
  return { origin: ORIGIN, rings, points };
}
