import { apply, distance, moveToCentre, multiply, rotation, STILL, translation, type Move, type Point } from "@/features/network/hyperbolic";
import type { ConversationNode } from "@/schemas";

export type Placed = { id: string; parentId: string | null; at: Point };

/** How far from the centre the furthest turn may sit. */
const REACH = 0.86;

/**
 * Places a session around the turn in focus. The first path runs straight down; each fork leaves at an angle.
 * Steps shrink as the session grows, so no turn is ever off the edge.
 */
export function layoutConversation(nodes: readonly ConversationNode[], focusId: string): Placed[] {
  const root = nodes.find((n) => n.parentId === null);
  if (!root) return [];
  const kids = new Map<string, ConversationNode[]>();
  for (const n of nodes) if (n.parentId) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]);
  let side = 1;
  const angles = new Map<string, number>();
  for (const siblings of kids.values()) for (const n of siblings) {
    if (n.branch.kind === "main") { angles.set(n.id, 0); continue; }
    const nth = siblings.filter((s) => s.branch.kind === "word-fork").indexOf(n);
    angles.set(n.id, side * (0.95 + nth * 0.5));
    side = -side;
  }

  const place = (step: number) => {
    const at = new Map<string, Move>();
    const visit = (n: ConversationNode, m: Move) => {
      at.set(n.id, m);
      for (const c of kids.get(n.id) ?? []) visit(c, multiply(m, multiply(rotation(angles.get(c.id)!), translation([Math.tanh(step / 2), 0]))));
    };
    visit(root, multiply(STILL, rotation(Math.PI / 2)));
    const view = moveToCentre(apply(at.get(focusId) ?? at.get(root.id)!, [0, 0]));
    const seen = new Map([...at].map(([id, m]) => [id, apply(view, apply(m, [0, 0]))]));
    // Turn the view so time runs downwards: the turn before this one sits straight above it.
    const parent = nodes.find((n) => n.id === focusId)?.parentId;
    const guide = seen.get(parent ?? kids.get(root.id)?.find((k) => k.branch.kind === "main")?.id ?? "");
    const spin = guide ? rotation((parent ? -Math.PI / 2 : Math.PI / 2) - Math.atan2(guide[1], guide[0])) : STILL;
    return nodes.flatMap((n) => { const p = seen.get(n.id); return p ? [{ id: n.id, parentId: n.parentId, at: apply(spin, p) }] : []; });
  };

  let step = 1.25;
  for (let i = 0; i < 12; i++) {
    const placed = place(step);
    const furthest = Math.max(...placed.map((p) => distance([0, 0], p.at)));
    const limit = 2 * Math.atanh(REACH);
    if (furthest <= limit) return placed;
    step *= Math.max(0.5, (limit / furthest) * 0.99);
  }
  return place(step);
}
