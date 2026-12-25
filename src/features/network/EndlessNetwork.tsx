"use client";
import { useEffect, useRef } from "react";
import { distance, geodesic, multiply, translation, type Point } from "./hyperbolic";
import { endlessTree, onMainPath, position, rebase, ROOT, type Place } from "./endless";
import type { Segment } from "./raster";
import type { Palette } from "./surface";
import { reducedMotion, useSurface } from "./useSurface";

export const PAPER: Palette = { background: "#f2f1eb", dots: "#a9b0ee", tones: ["#7f8dfb", "#1535ff", "#111111"] };
export const COBALT: Palette = { background: "#1535ff", dots: "#5a71ff", tones: ["#8fa0ff", "#f2f1eb", "#ffffff"] };
export const DEEP: Palette = { background: "#101b70", dots: "#33409a", tones: ["#5f6fd6", "#f2f1eb", "#8fa0ff"] };

type Tag = { word: string; text: string };
type Props = { palette?: Palette; tags?: readonly Tag[]; className?: string; tagClassName?: string; centre: (w: number, h: number) => { x: number; y: number; r: number; turn: number } };

const EDGE_STEPS = 6;
const ORIGIN: Point = [0, 0];
const turnBack = ([x, y]: Point, turn: number): Point => [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn)];

/** The landing artwork: a conversation that never runs out of turns. Drag to travel, or choose a turn to stand on. */
export function EndlessNetwork({ palette = PAPER, tags = [], className, tagClassName, centre }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tagRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const s = useRef({ base: ROOT as Place, wave: null as { from: Place; t: number } | null, trip: null as { from: Place; to: Point; t: number } | null, born: 0, auto: 0, drawn: null as { base: Place; version: number; at: number; moving: boolean } | null });

  const paint = useSurface(canvas, (surface, now) => {
    const st = s.current, still = reducedMotion();
    st.born ||= now;
    const { x: cx, y: cy, r, turn } = centre(surface.width, surface.height);
    const cos = Math.cos(turn), sin = Math.sin(turn);
    if (st.trip) {
      const t = still ? 1 : Math.min(1, (now - st.trip.t) / 1100);
      const e = 1 - (1 - t) ** 3;
      const d = Math.hypot(...st.trip.to), k = d ? Math.tanh(Math.atanh(Math.min(d, 0.999)) * e) / d : 0;
      st.base = { ...st.trip.from, at: multiply(translation([-st.trip.to[0] * k, -st.trip.to[1] * k]), st.trip.from.at) };
      if (t === 1) { st.trip = null; st.base = rebase(st.base); }
    }
    // Left alone, the conversation takes its own next turn now and then.
    if (!still && !st.trip && now - Math.max(st.auto, st.born) > 5200) { st.auto = now; st.wave = { from: st.base, t: now }; }

    // Draw only what changed: nothing while it rests, and 30 pictures a second while a reply travels through it.
    const moving = now - st.born < 1700 || !!st.wave, last = st.drawn;
    if (last && last.version === surface.version && last.base === st.base && (moving ? now - last.at < 30 : !last.moving)) return !still;
    st.drawn = { base: st.base, version: surface.version, at: now, moving };

    const small = r < 260;
    const places = endlessTree(st.base, small ? 7 : 8, (p) => Math.hypot(...position(p)) < 0.985);
    const at = new Map(places.map((p) => [p.word, position(p)]));
    const grown = still ? 9 : ((now - st.born) / 1500) * 9;
    const front = st.wave ? ((now - st.wave.t) / 1000) * 3.1 : 0;
    const waveAt = st.wave ? (at.get(st.wave.from.word) ?? ORIGIN) : ORIGIN;
    if (front > 9) st.wave = null;

    const px = (p: Point): Point => [cx + (p[0] * cos - p[1] * sin) * r, cy + (p[0] * sin + p[1] * cos) * r];
    const segments: Segment[] = [];
    // Faint links between answers to the same line: the choices that were open at that moment.
    for (const [word, p] of at) {
      const options = [0, 1, 2].filter((k) => k || !word).map((k) => at.get(word + k)).filter((x) => x !== undefined);
      if (word) options.push(at.get(word.slice(0, -1)) ?? p);
      options.forEach((from, i) => {
        const to = options[(i + 1) % options.length]!;
        const pts = geodesic(from, to, 5);
        for (let j = 0; j < 5; j++) {
          const a = pts[j]!, b = pts[j + 1]!, mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const d = distance(ORIGIN, mid);
          if (d > grown) continue;
          const pulse = st.wave ? Math.exp(-((distance(waveAt, mid) - front) ** 2) * 5) : 0;
          segments.push({ a: px(a), b: px(b), width: r * 0.012 * (0.3 + 0.7 * (1 - mid[0] ** 2 - mid[1] ** 2)), tone: 0, level: 0.4 + pulse * 0.5 });
        }
      });
    }
    for (const [word, b] of at) {
      if (!word) continue;
      const a = at.get(word.slice(0, -1));
      if (!a) continue;
      const main = onMainPath(word);
      const points = geodesic(a, b, EDGE_STEPS);
      for (let i = 0; i < EDGE_STEPS; i++) {
        const p = points[i]!, q = points[i + 1]!;
        const mid: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const from = distance(ORIGIN, mid);
        if (from > grown) continue;
        const shrink = 1 - mid[0] ** 2 - mid[1] ** 2; // things get smaller towards the horizon
        const pulse = st.wave ? Math.exp(-((distance(waveAt, mid) - front) ** 2) * 5) : 0;
        segments.push({ a: px(p), b: px(q), width: r * (main ? 0.056 : 0.03) * (0.24 + shrink * 0.76) * (1 + pulse * 0.9), tone: main ? 1 : pulse > 0.3 ? 1 : 0, level: main ? 1 : 0.72 + pulse * 0.28 });
      }
      if (distance(ORIGIN, b) < grown) {
        const shrink = 1 - b[0] ** 2 - b[1] ** 2, c = px(b);
        if (shrink > 0.12) segments.push({ a: c, b: [c[0] + 0.01, c[1]], width: r * (main ? 0.1 : 0.075) * (0.2 + shrink * 0.8), tone: main ? 1 : 0, level: 1 });
      }
    }
    surface.draw({ segments, disc: { x: cx, y: cy, rx: r, ry: r }, palette });

    tags.forEach((tag, i) => {
      const el = tagRefs.current[i], p = at.get(tag.word);
      if (!el) return;
      const show = !!p && Math.hypot(...p) < 0.8 && grown > 2;
      el.style.visibility = show ? "visible" : "hidden";
      if (p && show) { const c = px(p); el.style.transform = `translate(${c[0]}px, ${c[1]}px) translate(-50%, -50%)`; }
    });
    return !still;
  }, [6, 11]);

  const travel = (to: Point) => {
    const st = s.current, now = performance.now();
    st.trip = { from: st.base, to, t: now };
    st.wave = { from: st.base, t: now };
    paint();
  };
  const nearest = (p: Point) => endlessTree(s.current.base, 6).map(position).reduce((a, b) => (distance(a, p) <= distance(b, p) ? a : b));

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let grab: { x: number; y: number; moved: number } | null = null;
    const disc = (e: PointerEvent): Point | null => {
      const box = el.getBoundingClientRect(), c = centre(box.width, box.height);
      const p = turnBack([(e.clientX - box.left - c.x) / c.r, (e.clientY - box.top - c.y) / c.r], c.turn);
      return Math.hypot(...p) < 0.95 ? p : null;
    };
    const down = (e: PointerEvent) => { if (e.button || !disc(e)) return; grab = { x: e.clientX, y: e.clientY, moved: 0 }; if (e.pointerType === "mouse") el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!grab) { el.style.cursor = disc(e) ? "grab" : ""; return; }
      const c = centre(el.clientWidth, el.clientHeight);
      const [dx, dy] = turnBack([(e.clientX - grab.x) / c.r, (e.clientY - grab.y) / c.r], c.turn);
      grab = { x: e.clientX, y: e.clientY, moved: grab.moved + Math.abs(dx) + Math.abs(dy) };
      const d = Math.min(1, 0.4 / (Math.hypot(dx, dy) || 1));
      s.current.trip = null;
      s.current.base = rebase({ ...s.current.base, at: multiply(translation([dx * d, dy * d]), s.current.base.at) });
      paint();
    };
    const up = (e: PointerEvent) => { const p = disc(e); if (grab && grab.moved < 0.02 && p) travel(nearest(p)); grab = null; };
    const cancel = () => { grab = null; };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", cancel);
    return () => { el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cancel); };
  });

  return (
    <div className={className}>
      <canvas ref={canvas} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "pan-y" }} />
      {tags.map((t, i) => (
        <button key={t.word} ref={(el) => { tagRefs.current[i] = el; }} className={tagClassName} style={{ position: "absolute", left: 0, top: 0, visibility: "hidden" }}
          onClick={() => { const p = endlessTree(s.current.base, 8).find((x) => x.word === t.word); if (p) travel(position(p)); }}>
          {t.text}
        </button>
      ))}
    </div>
  );
}

