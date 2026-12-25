"use client";
import { Decor } from "@/components/Decor";
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { SourceLabel } from "@/components/marks";
import { ease, follow, still } from "@/features/art/motion";
import { DRIFT, REST, useArt } from "@/features/art/useArt";
import { GraphOutline } from "@/features/graph/GraphOutline";
import { lakh } from "@/lib/format";
import { childrenOf, pathTo, turnName } from "@/features/simulation/engine/tree";
import type { ConversationNode } from "@/schemas";
import { atlasLayout, clearSide, link, type XY } from "./atlasLayout";
import { SAMPLE, sampleNode } from "./sample";
import s from "./Atlas.module.css";

const LAID = 10, STEPS = 26; // threads for each ending, and the short steps a thread is drawn in
const ENDED: Partial<Record<ConversationNode["state"]["outcome"], string>> = { accepted: "accepted", declined: "declined" };
const NAMES = new Map(SAMPLE.map((n) => [n.id, turnName(SAMPLE, n.id)]));
const ROUTES = new Map(SAMPLE.map((n) => [n.id, pathTo(SAMPLE, n.id).map((p) => p.id)]));
const offer = (n: ConversationNode) => lakh(n.state.offer!.currentLpa);

/** Every ink has a far side and a near side, because the threads wind round each other. */
const INK = { rest: ["#c3c8ee", "#7684e6"], seen: ["#a3a39d", "#33332f"], on: ["#8293ff", "#1535ff"], hot: ["#1535ff", "#0b1c9e"] } as const;
type Ink = keyof typeof INK;

/** The sample conversation as a map. One bundle of threads runs from the start to every ending; choosing a turn lights the way there. */
export function Atlas() {
  const [id, setId] = useState("f2");
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set(["start"]));
  const canvas = useRef<HTMLCanvasElement>(null), buttons = useRef(new Map<string, HTMLButtonElement>());
  const target = useMemo(() => atlasLayout(SAMPLE, id), [id]);
  const node = sampleNode(id), route = ROUTES.get(id)!;
  const live = useRef({ target, id, seen, at: new Map<string, XY>(), chosen: 0, x: 0, y: 0, on: 0, want: 0, clock: 0, over: null as string | null });

  const wake = useArt(canvas, "2d", (g, calm) => {
    let w = 1, h = 1, dpr = 1;
    return {
      resize(size) { ({ width: w, height: h, dpr } = size); },
      draw(now, dt) {
        const st = live.current, quiet = still(), small = w < 620, scale = Math.max(1, Math.min(1.5, w / 960));
        if (!quiet && !calm()) st.clock += dt;
        st.on = quiet ? 0 : follow(st.on, st.want, dt, 7);
        const cx = w / 2, cy = h / 2, rx = w / 2 - (small ? 42 : 122 * scale), ry = h / 2 - (small ? 46 : 70 * scale);
        let moved = 0;
        for (const spot of st.target.values()) {
          const from = st.at.get(spot.id) ?? spot, k = quiet ? 1 : 1 - Math.exp(-dt * 5);
          const to = { x: from.x + (spot.x - from.x) * k, y: from.y + (spot.y - from.y) * k };
          moved = Math.max(moved, Math.abs(spot.x - to.x), Math.abs(spot.y - to.y));
          st.at.set(spot.id, to);
        }
        const px = (n: string): XY => { const p = st.at.get(n)!, sway = quiet || n === "start" ? 0 : 1; const q = st.target.get(n)!; return { x: cx + p.x * rx + sway * Math.sin(st.clock * 0.5 + q.angle * 3) * 3, y: cy + p.y * ry + sway * Math.cos(st.clock * 0.43 + q.angle * 2) * 3 }; };
        const spots = new Map([...st.target.keys()].map((n) => [n, px(n)]));
        const away = (n: string, to: XY): XY => { const t = st.target.get(n)!; if (!t.depth) { const d = Math.hypot(to.x - cx, to.y - cy) || 1; return { x: (to.x - cx) / d, y: (to.y - cy) / d }; } const x = Math.cos(t.angle) * rx, y = Math.sin(t.angle) * ry, d = Math.hypot(x, y); return { x: x / d, y: y / d }; };

        const way = ROUTES.get(st.id)!, over = st.over ? ROUTES.get(st.over)! : [];
        const since = (now - st.chosen) / 1000, reach = quiet || !st.chosen ? 99 : ease(since, 0, 0.34 * way.length + 0.25) * way.length; // the light runs out from the start
        const beat = quiet ? -9 : ((st.clock * 0.55) % (way.length + 1.6)) - 0.3;

        const lines: Record<Ink, [Path2D, Path2D]> = { rest: [new Path2D(), new Path2D()], seen: [new Path2D(), new Path2D()], on: [new Path2D(), new Path2D()], hot: [new Path2D(), new Path2D()] };
        for (const spot of st.target.values()) {
          if (!spot.parentId) continue;
          const a = spots.get(spot.parentId)!, b = spots.get(spot.id)!, at = link(a, b, away(spot.parentId, b), away(spot.id, b));
          const step = way.indexOf(spot.id) - 1, lit = step >= 0, held = st.seen.has(spot.id), near = over.includes(spot.id);
          const threads = spot.endings * LAID, size = (small ? 4.4 : 8.4 * scale) * spot.endings ** 0.68, long = Math.hypot(b.x - a.x, b.y - a.y);
          const mid: XY[] = [], side: XY[] = [];
          for (let i = 0; i <= STEPS; i++) mid.push(at(i / STEPS));
          for (let i = 0; i <= STEPS; i++) { const p = mid[Math.max(0, i - 1)]!, q = mid[Math.min(STEPS, i + 1)]!, d = Math.hypot(q.x - p.x, q.y - p.y) || 1; side.push({ x: -(q.y - p.y) / d, y: (q.x - p.x) / d }); }
          for (let k = 0; k < threads; k++) {
            const hand = k % 2 ? 1 : -1, first = (k * 2 * Math.PI) / threads;
            let open: Path2D | null = null, lx = 0, ly = 0;
            for (let i = 0; i <= STEPS; i++) {
              const t = i / STEPS, turn = first + hand * (t * long * (small ? 0.034 : 0.021 / scale) + st.clock * 0.25);
              const light = lit ? step + t : -9, g = lit && reach > light ? Math.exp(-(((light - beat) / 0.17) ** 2)) : 0;
              const r = size * (0.34 + 0.66 * Math.sin(Math.PI * t) ** 0.7) * (1 + 0.75 * g + (near ? 0.18 : 0));
              let x = mid[i]!.x + side[i]!.x * r * Math.cos(turn), y = mid[i]!.y + side[i]!.y * r * Math.cos(turn);
              if (st.on > 0.01) { const dx = x - st.x, dy = y - st.y, d = Math.hypot(dx, dy) || 1, f = (st.on * 13 * Math.exp(-(d * d) / 5200) * Math.sin(Math.PI * t)) / d; x += dx * f; y += dy * f; }
              const ink: Ink = lit && reach > light ? (g > 0.4 ? "hot" : "on") : near ? "on" : held ? "seen" : "rest";
              const to = lines[ink][Math.sin(turn) > 0 ? 1 : 0];
              if (i) { if (open !== to) { to.moveTo(lx, ly); open = to; } to.lineTo(x, y); }
              lx = x; ly = y;
            }
          }
        }
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = "#f2f1eb"; g.fillRect(0, 0, w, h);
        g.lineJoin = "round";
        const pen = small ? 0.85 : Math.sqrt(scale);
        for (const [ink, wide] of [["rest", 0.8], ["seen", 0.85], ["on", 1.1], ["hot", 1.5]] as const) {
          const [back, front] = lines[ink];
          g.lineWidth = wide * pen; g.strokeStyle = INK[ink][0]; g.stroke(back);
          g.lineWidth = wide * pen + 2; g.strokeStyle = "#f2f1eb"; g.stroke(front); // the near thread hides the far one where they cross
          g.lineWidth = wide * pen; g.strokeStyle = INK[ink][1]; g.stroke(front);
        }
        for (const [n, p] of spots) { const el = buttons.current.get(n); if (el) el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; }
        return quiet ? REST : moved > 0.002 || since < 2.5 || Math.abs(st.on - st.want) > 0.02 ? 0 : calm() ? REST : DRIFT;
      },
    };
  });

  const choose = (to: string) => {
    if (to === id) return;
    const next = new Set([...seen, ...route]);
    setSeen(next); setId(to);
    Object.assign(live.current, { target: atlasLayout(SAMPLE, to), id: to, seen: next, chosen: performance.now(), clock: live.current.clock });
    wake();
  };
  const onKey = (e: KeyboardEvent, n: ConversationNode) => {
    const beside = n.parentId ? childrenOf(SAMPLE, n.parentId) : [n], i = beside.indexOf(n);
    const to = { ArrowUp: n.parentId, ArrowDown: childrenOf(SAMPLE, n.id)[0]?.id, ArrowRight: beside[i + 1]?.id, ArrowLeft: beside[i - 1]?.id }[e.key];
    if (!to) return;
    e.preventDefault(); choose(to); buttons.current.get(to)?.focus();
  };
  const hover = (over: string | null) => { live.current.over = over; wake(); };

  return (
    <section className={s.atlas} aria-labelledby="map">
      <div className={s.words}>
        <h2 id="map">Nothing you say is lost.</h2>
        <p className={s.lead}>Go back to any turn and answer it another way. The first answer stays, and so does everything after it.</p>
      </div>
      <div className={s.field} role="group" aria-label="Sample conversation map. Use the arrow keys to move between turns."
        onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const b = canvas.current!.getBoundingClientRect(); Object.assign(live.current, { x: e.clientX - b.left, y: e.clientY - b.top, want: 1 }); wake(); }}
        onPointerLeave={() => { live.current.want = 0; hover(null); }}>
        <Decor><canvas ref={canvas} /></Decor>
        {SAMPLE.map((n) => {
          const last = !childrenOf(SAMPLE, n.id).length, side = clearSide(target, n.id);
          return (
            <button key={n.id} type="button" ref={(el) => { if (el) buttons.current.set(n.id, el); else buttons.current.delete(n.id); }} tabIndex={n.id === id ? 0 : -1}
              aria-current={n.id === id || undefined} data-on={route.includes(n.id) || undefined} data-seen={seen.has(n.id) || undefined} data-left={Math.cos(side) < -0.3 || undefined} data-end={last || undefined} data-low={target.get(n.id)!.y < -0.4 || undefined}
              style={{ "--c": Math.cos(side).toFixed(3), "--s": Math.sin(side).toFixed(3), "--v": Math.sin(side) < 0 ? -1 : 1, "--x": target.get(n.id)!.x.toFixed(2) } as CSSProperties}
              onClick={() => choose(n.id)} onKeyDown={(e) => onKey(e, n)} onPointerEnter={(e) => { if (e.pointerType === "mouse") hover(n.id); }} onPointerLeave={() => hover(null)} onFocus={() => hover(n.id)} onBlur={() => hover(null)}>
              <span className={s.label}><b>{NAMES.get(n.id)}</b> {last && <span>{offer(n)} <i>{ENDED[n.state.outcome] ?? "still open"}</i></span>}</span>{" "}
              <span className={s.peek}>{n.user ? `“${n.user.text}”` : "The opening line"}</span>
            </button>
          );
        })}
      </div>
      <div className={s.preview}>
        <ol className={s.route} aria-label="Path to this turn">
          {route.map((r) => <li key={r}><button type="button" aria-current={r === id || undefined} onClick={() => choose(r)}>{NAMES.get(r)}</button></li>)}
        </ol>
        <div key={id} className={s.turn} aria-live="polite">
          {node.user && <p className={s.you}>{node.user.text}</p>}
          <blockquote>{node.character.text}</blockquote>
          <p className={s.offer}>{offer(node)}{node.state.outcome !== "open" && `, ${ENDED[node.state.outcome]}`}</p>
        </div>
        <p className={s.small}><SourceLabel>Fixture</SourceLabel> A sample made by the app&apos;s own rules.</p>
      </div>
      <details className={s.list}><summary>Read the map as a list</summary><GraphOutline nodes={SAMPLE} focusId={id} onSelect={choose} /></details>
    </section>
  );
}
