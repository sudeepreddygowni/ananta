"use client";
import { readReply } from "@/features/implications/read";
import { useRef, useState, type KeyboardEvent } from "react";
import { TextButton } from "@/components/ui";
import { htmlLang, resolveLanguages } from "@/features/languages/registry";
import { SCENARIOS } from "@/features/scenarios/data";
import { maxTurnsOf, TOPICS } from "@/features/simulation/engine/reducer";
import { byId, childrenOf, outline, pathTo, turnName } from "@/features/simulation/engine/tree";
import type { ConversationNode, Session } from "@/schemas";
import { layoutDial, RADIUS, type Dot } from "./layout";
import { changedAt } from "./observe";
import s from "./Observatory.module.css";

export { GraphOutline } from "./GraphOutline";

/** Half the drawing's side: the dial, its outer band and a little air. */
const VIEW = 124, BAND = 112, percent = (v: number) => `${((v + VIEW) / (2 * VIEW)) * 100}%`;
const at = (deg: number, r: number): Dot => ({ x: r * Math.cos(((deg - 90) * Math.PI) / 180), y: r * Math.sin(((deg - 90) * Math.PI) / 180) });
const arc = (from: number, to: number, r: number) => { const a = at(from, r), b = at(to, r); return `M${a.x} ${a.y}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`; };

type Props = {
  session: Session; nodes: ConversationNode[]; focusId: string; onSelect: (id: string) => void;
  /** Starts another answer to the turn in focus. Absent where that isn't possible. */
  onAgain?: (id: string) => void; className?: string;
};

/**
 * The conversation as an instrument. Everything on it comes from the saved session: a ring for each turn there is room for,
 * a mark for each turn taken, a line for each branch, and one segment of the outer band for each thing to cover.
 */
export function Observatory({ session, nodes, focusId, onSelect, onAgain, className }: Props) {
  const buttons = useRef(new Map<string, HTMLButtonElement>()), [over, setOver] = useState<string | null>(null);
  const { scenarioId } = session, max = maxTurnsOf(scenarioId), topics = TOPICS[scenarioId], names = SCENARIOS[scenarioId].topics, lang = resolveLanguages(session);
  const dial = layoutDial(nodes, max), place = new Map(dial.points.map((p) => [p.id, p])), items = outline(nodes), path = new Set(pathTo(nodes, focusId).map((n) => n.id)), reached = Math.max(...dial.points.map((p) => p.turn));
  const focus = byId(nodes, focusId), covered = focus.state.topicsCovered, fresh = nodes.length === 1;
  const shown = (over && nodes.find((n) => n.id === over)) || focus, changes = changedAt(scenarioId, nodes, shown);

  const cues = shown.user && scenarioId==="scope" && lang.input==="en-IN" && session.mode!=="challenge"
    ? [...new Set(readReply(shown.user.text,scenarioId).findings.map(f=>f.topic))] : [];

  const onKey = (e: KeyboardEvent, node: ConversationNode) => {
    const siblings = node.parentId ? childrenOf(nodes, node.parentId) : [node], i = siblings.indexOf(node);
    const to = { ArrowUp: node.parentId, ArrowDown: childrenOf(nodes, node.id)[0]?.id, ArrowRight: siblings[i + 1]?.id, ArrowLeft: siblings[i - 1]?.id }[e.key];
    if (!to) return;
    e.preventDefault(); onSelect(to); buttons.current.get(to)?.focus();
  };
  /** A line leaves in the direction of its parent's path, then settles into its own. */
  const line = (id: string) => {
    const b = place.get(id)!, a = place.get(b.parentId!)!, from = a.parentId ? place.get(a.parentId)! : null;
    if (a.lane === b.lane || !from) return `M${a.x} ${a.y}L${b.x} ${b.y}`;
    const long = Math.hypot(a.x - from.x, a.y - from.y) || 1, reach = Math.hypot(b.x - a.x, b.y - a.y) * 0.45;
    return `M${a.x} ${a.y}Q${a.x + ((a.x - from.x) / long) * reach} ${a.y + ((a.y - from.y) / long) * reach} ${b.x} ${b.y}`;
  };
  const taken = new Set(dial.points.filter((p) => p.lane === 0).map((p) => p.turn)), far = (i: number) => { const r = dial.rings[i]!; return { x: 2 * r.x - dial.origin.x, y: 2 * r.y - dial.origin.y }; };
  const gap = 5, width = 360 / topics.length;

  return (
    <section className={`${s.observatory} ${className ?? ""}`} aria-label="Conversation map">
      <div className={s.dial} role="group" aria-label="Conversation map. Use the arrow keys to move between turns.">
        <svg viewBox={`${-VIEW} ${-VIEW} ${2 * VIEW} ${2 * VIEW}`} aria-hidden="true">
          {topics.map((t, i) => <path key={t} className={s.band} data-on={covered.includes(t) || undefined} d={arc(i * width + gap / 2 - 24, (i + 1) * width - gap / 2 - 24, BAND)} />)}
          <circle className={s.rim} r={RADIUS} />
          {dial.rings.map((r, i) => <circle key={i} className={s.ring} cx={r.x} cy={r.y} r={r.r} data-now={i + 1 === focus.state.turn || undefined} data-ahead={i + 1 > reached || undefined} />)}
          {dial.points.filter((p) => p.parentId).sort((a, b) => Number(path.has(a.id)) - Number(path.has(b.id))).map((p) => <path key={p.id} className={s.line} data-on={path.has(p.id) || undefined} d={line(p.id)} pathLength={1} />)}
          {dial.rings.map((_, i) => !taken.has(i + 1) && <text key={i} className={s.scale} x={far(i).x} y={far(i).y} dy="0.36em">{i + 1}</text>)}
        </svg>
        {items.map(({ node, name }) => {
          const p = place.get(node.id)!;
          return (
            <button key={node.id} type="button" ref={(el) => { if (el) buttons.current.set(node.id, el); else buttons.current.delete(node.id); }} style={{ left: percent(p.x), top: percent(p.y) }}
              tabIndex={node.id === focusId ? 0 : -1} aria-current={node.id === focusId || undefined} data-on={path.has(node.id) || undefined}
              aria-label={`${node.user ? name : "0, the start"}: ${node.user ? `you said “${node.user.text.slice(0, 80)}”` : "opening line"}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setOver(node.id)} onPointerLeave={() => setOver(null)} onKeyDown={(e) => onKey(e, node)} onClick={() => { setOver(null); onSelect(node.id); }}>
              <span>{name === "Start" ? "0" : name}</span>
            </button>
          );
        })}
      </div>

      <dl className={s.covered}>
        <div><dt>{focus.state.turn === 0 ? "To cover" : "Covered"}</dt><dd>{covered.length} of {topics.length}</dd></div>
        {topics.map((t, i) => covered.includes(t) && <div key={t} className={s.topic}><dt className="sr">Covered</dt><dd>{names[i]}</dd></div>)}
      </dl>

      <div className={s.reading}>
        {fresh ? (
          <p className={s.key}>Each ring is a turn, out to turn {max}. Your answers will cross it from the top, and another answer to the same question will branch off. The outer band fills as you cover things.</p>
        ) : (
          <>
            <p className={s.turn}><b>{turnName(nodes, shown.id)}</b>{changes.length ? <span>{changes.join(". ")}</span> : shown.parentId && <span>Nothing new covered</span>}</p>
            <p className={s.words} lang={htmlLang(shown.user ? lang.input : session.language)}>{shown.user?.text ?? shown.character.text}</p>
            {cues.length>0 && <p className={s.key}>Check wording · {cues.join(" · ")}</p>}
            {onAgain && shown === focus && focus.parentId && <TextButton onClick={() => onAgain(focus.id)}>Try another answer here</TextButton>}
          </>
        )}
      </div>
    </section>
  );
}
