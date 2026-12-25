"use client";
import { useMemo, useRef, type KeyboardEvent } from "react";
import { geodesic, type Point } from "@/features/network/hyperbolic";
import type { Segment } from "@/features/network/raster";
import type { Palette } from "@/features/network/surface";
import { reducedMotion, useSurface } from "@/features/network/useSurface";
import { childrenOf, outline, pathTo } from "@/features/simulation/engine/tree";
import type { ConversationNode } from "@/schemas";
import { layoutConversation } from "./layout";
import s from "./ConversationGraph.module.css";

const PALETTE: Palette = { background: "#f2f1eb", dots: "#c3c6e4", tones: ["#8d99f7", "#1535ff", "#111111", "#c6caf0"] };
/** Two faint ways on from an unfinished turn: what has not been said yet. */
const AHEAD: { a: Point; b: Point }[] = [Math.PI / 2 - 0.62, Math.PI / 2 + 0.62].flatMap((turn) => {
  const tip: Point = [Math.cos(turn) * 0.5, Math.sin(turn) * 0.5];
  return [{ a: [0, 0] as Point, b: tip }, ...[-0.5, 0.5].map((d) => ({ a: tip, b: [Math.cos(turn + d * 0.62) * 0.83, Math.sin(turn + d * 0.62) * 0.83] as Point }))];
});
const MOVE_MS = 520;

type Props = {
  nodes: ConversationNode[]; focusId: string; onSelect: (id: string) => void; label: string;
  /** The other end of a comparison. Its path is drawn in ink. */
  otherId?: string; level?: () => number; className?: string;
};

/** The session itself, drawn with the same network as the landing page. The turn you are on is always the centre. */
export function ConversationGraph({ nodes, focusId, onSelect, label, otherId, level, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const items = useMemo(() => outline(nodes), [nodes]);
  const target = useMemo(() => new Map(layoutConversation(nodes, focusId).map((p) => [p.id, p])), [nodes, focusId]);
  const path = useMemo(() => new Set(pathTo(nodes, focusId).map((n) => n.id)), [nodes, focusId]);
  const other = useMemo(() => new Set(otherId ? pathTo(nodes, otherId).map((n) => n.id) : []), [nodes, otherId]);
  const open = nodes.find((n) => n.id === focusId)?.state.outcome === "open" && !nodes.some((n) => n.parentId === focusId);
  const motion = useRef<{ from: Map<string, Point>; to: typeof target; t: number; now: Map<string, Point> }>({ from: new Map(), to: new Map(), t: 0, now: new Map() });

  useSurface(canvas, (surface, now) => {
    const m = motion.current;
    if (m.to !== target) motion.current = { from: new Map(m.now), to: target, t: now, now: m.now };
    const { from, t } = motion.current;
    const k = reducedMotion() || !from.size ? 1 : Math.min(1, (now - t) / MOVE_MS), e = 1 - (1 - k) ** 3;
    const at = new Map<string, Point>();
    for (const p of target.values()) {
      const start = from.get(p.id) ?? (p.parentId ? from.get(p.parentId) : undefined) ?? p.at; // a new turn grows out of its parent
      at.set(p.id, [start[0] + (p.at[0] - start[0]) * e, start[1] + (p.at[1] - start[1]) * e]);
    }
    motion.current.now = at;

    const { width: w, height: h } = surface, r = Math.min(w, h) / 2;
    const rx = Math.min(w / 2, r * 1.25), ry = Math.min(h / 2, r * 1.4);
    const px = (p: Point): Point => [w / 2 + p[0] * rx, h / 2 + p[1] * ry];
    const loud = level?.() ?? 0;
    const segments: Segment[] = [];
    if (open && k === 1) for (const g of AHEAD) { const pts = geodesic(g.a, g.b, 5); for (let i = 0; i < 5; i++) segments.push({ a: px(pts[i]!), b: px(pts[i + 1]!), width: 8, tone: 3, level: 0.75 }); }
    for (const p of target.values()) {
      const b = at.get(p.id)!, a = p.parentId ? at.get(p.parentId) : undefined;
      const tone = other.has(p.id) && !path.has(p.id) ? 2 : path.has(p.id) ? 1 : 0;
      const near = 1 - b[0] ** 2 - b[1] ** 2;
      if (a) {
        const pts = geodesic(a, b, 6);
        for (let i = 0; i < 6; i++) segments.push({ a: px(pts[i]!), b: px(pts[i + 1]!), width: tone ? 9 + near * 7 : 7, tone, level: tone ? 1 : 0.8 });
      }
      const c = px(b), here = p.id === focusId;
      segments.push({ a: c, b: [c[0] + 0.01, c[1]], width: (here ? 44 + loud * 90 : 14 + near * 16), tone, level: 1 });
    }
    surface.draw({ segments, disc: { x: w / 2, y: h / 2, rx, ry }, palette: PALETTE });
    for (const [id, p] of at) {
      const el = buttons.current.get(id);
      if (!el) continue;
      const c = px(p), near = 1 - p[0] ** 2 - p[1] ** 2;
      el.style.transform = `translate(${c[0]}px, ${c[1]}px) translate(-50%, -50%) scale(${0.72 + near * 0.28})`;
      el.style.zIndex = String(Math.round(near * 100) + (id === focusId ? 200 : 0));
    }
    return k < 1 || (level !== undefined && !reducedMotion());
  }, [6, 11]);

  const onKey = (e: KeyboardEvent, node: ConversationNode) => {
    const siblings = node.parentId ? childrenOf(nodes, node.parentId) : [node];
    const i = siblings.indexOf(node);
    const to = { ArrowUp: node.parentId, ArrowDown: childrenOf(nodes, node.id)[0]?.id, ArrowRight: siblings[i + 1]?.id, ArrowLeft: siblings[i - 1]?.id }[e.key];
    if (!to) return;
    e.preventDefault();
    onSelect(to);
    buttons.current.get(to)?.focus();
  };

  return (
    <div className={`${s.graph} ${className ?? ""}`} role="group" aria-label={`${label}. Use the arrow keys to move between turns.`}>
      <canvas ref={canvas} aria-hidden="true" />
      {items.map(({ node, name }) => (
        <button key={node.id} type="button" ref={(el) => { if (el) buttons.current.set(node.id, el); else buttons.current.delete(node.id); }}
          tabIndex={node.id === focusId ? 0 : -1} aria-current={node.id === focusId || undefined}
          data-on={path.has(node.id) || undefined} data-other={(other.has(node.id) && !path.has(node.id)) || undefined}
          aria-label={`${name}: ${node.user ? `you said “${node.user.text.slice(0, 80)}”` : "opening line"}`} onKeyDown={(e) => onKey(e, node)} onClick={() => onSelect(node.id)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** The same graph as text. Every turn is listed once, with its branch and who it answers. */
export function GraphOutline({ nodes, focusId, onSelect }: Pick<Props, "nodes" | "focusId" | "onSelect">) {
  return (
    <ol className={s.outline}>
      {outline(nodes).map(({ node, name, indent }) => (
        <li key={node.id} style={{ paddingLeft: Math.min(indent, 4) * 18 }}>
          <button type="button" aria-current={node.id === focusId || undefined} onClick={() => onSelect(node.id)}>
            <span className="data">{name}</span>
            <span className={s.said}>{node.user?.text ?? node.character.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
