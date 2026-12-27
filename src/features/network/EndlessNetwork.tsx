"use client";
import { Decor } from "@/components/Decor";
import { useEffect, useRef } from "react";
import { glyphField, type Inks } from "@/features/art/glyphField";
import { ease, follow, still } from "@/features/art/motion";
import { DRIFT, REST, useArt } from "@/features/art/useArt";
import { apply, inverse, multiply, translation, type Move, type Point } from "./hyperbolic";
import { NETWORK_FIELD, NETWORK_GLYPHS } from "./networkShader";
import { hubNear, LINKS, settle } from "./tiling";

const INKS: Inks = { background: "#f2f1eb", light: "#6f80ff", main: "#1535ff", deep: "#101b70" };
const O: Point = [0, 0];

/** `route` walks from the first hub: each number is one of its seven links. */
export type Tag = { route: readonly number[]; text: string };
export type Framing = { x: number; y: number; r: number };
type Props = { tags: readonly Tag[]; className?: string; tagClassName?: string; frame: (w: number, h: number) => Framing; start: Move };
type Wave = { from: Point; t: number; power: number };

const hubOf = (route: readonly number[]): Point => apply(route.reduce<Move>((m, k) => multiply(m, LINKS[k]!), [1, 0, 0, 0]), O);
const length = (p: Point) => Math.hypot(p[0], p[1]);
const GROW = 1900;

/** The landing artwork: a network with no edge, where every hub can be the centre. Drag to travel, or choose a hub to stand on it. */
export function EndlessNetwork({ tags, className, tagClassName, frame, start }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tagRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const s = useRef({
    view: start, tags: tags.map((t) => hubOf(t.route)), waves: [] as Wave[], goal: null as Point | null, speed: [0, 0] as Point,
    touch: { at: O, on: 0, want: 0 }, held: false, born: 0, clock: 0, auto: 0, size: [1, 1] as Point,
  });

  const wake = useArt(canvas, "webgl2", (gl, calm) => {
    const field = glyphField(gl, { glyphs: NETWORK_GLYPHS, cell: [7, 11], small: [5.5, 8.5], font: getComputedStyle(document.documentElement).getPropertyValue("--font-mono"), weight: 800, inks: INKS, field: NETWORK_FIELD });
    return {
      resize(size) { s.current.size = [size.width, size.height]; field.resize(size); },
      draw(now, dt) {
        if (!canvas.current) return REST;
        const st = s.current, quiet = still(), [w, h] = st.size;
        st.born ||= now;
        const age = now - st.born;
        const shift = (d: Point) => { st.view = multiply(translation(d), st.view); };
        // Travel: towards the chosen hub, or on from the last push, or a slow sway while nobody is steering.
        if (st.goal) {
          const p = apply(st.view, st.goal), far = length(p);
          if (far < 1e-3) st.goal = null;
          else { const step = quiet ? 1 : 1 - Math.exp(-dt * 4.6), k = Math.tanh(Math.atanh(Math.min(far, 0.999)) * step) / far; shift([-p[0] * k, -p[1] * k]); }
        } else if (!st.held && length(st.speed) > 0.004) {
          shift([st.speed[0] * dt, st.speed[1] * dt]);
          const k = Math.exp(-dt * 2.6); st.speed = [st.speed[0] * k, st.speed[1] * k];
        } else if (!quiet && !st.held && !calm()) {
          st.clock += dt;
          shift([0.02 * Math.cos(st.clock * 0.23) * dt, 0.014 * Math.sin(st.clock * 0.19) * dt]);
          if (now - Math.max(st.auto, st.born) > 5600) { st.auto = now; st.waves.push({ from: hubNear(apply(inverse(st.view), O)), t: now, power: 0.8 }); }
        }
        const settled = settle(st.view);
        if (settled.step) {
          const back = inverse(settled.step);
          st.view = settled.view; st.tags = st.tags.map((p) => apply(back, p)); if (st.goal) st.goal = apply(back, st.goal);
          st.waves = st.waves.map((v) => ({ ...v, from: apply(back, v.from) }));
        }
        st.waves = quiet ? [] : st.waves.filter((v) => now - v.t < 2600).slice(-2);
        st.touch.on = quiet ? 0 : follow(st.touch.on, st.touch.want, dt, 7);

        const box = frame(w, h), gone = quiet ? 0 : ease(-canvas.current.getBoundingClientRect().top / h);
        const wave = (v?: Wave) => { if (!v) return [0, 0, 0, 0]; const t = (now - v.t) / 1000; return [...v.from, 0.2 + t * 2.3, v.power * ease(t, 0, 0.12) * (1 - ease(t, 1.5, 2.6))]; };
        const grown = quiet ? 99 : age > GROW ? 99 : 0.35 + ease(age, 0, GROW) * 7;
        field.draw({ DISC: [box.x, box.y, box.r * (1 + gone * 0.22)], BACK: inverse(st.view), WAVE_A: wave(st.waves[0]), WAVE_B: wave(st.waves[1]), TOUCH: [...st.touch.at, st.touch.on], GROWN: grown, TIME: (now / 1000) % 1000 });

        const placed: { x: number; y: number; wide: number }[] = [];
        st.tags.forEach((hub, i) => {
          const el = tagRefs.current[i], p = apply(st.view, hub);
          if (!el) return;
          const x = box.x + p[0] * box.r * (1 + gone * 0.22), y = box.y + p[1] * box.r * (1 + gone * 0.22), wide = el.offsetWidth / 2 + 8;
          const show = length(p) < 0.82 && grown > 2.4 && x > wide && x < w - wide && y > 70 && y < h && !placed.some((o) => Math.abs(o.x - x) < o.wide + wide && Math.abs(o.y - y) < 48);
          if (show) placed.push({ x, y, wide });
          el.style.visibility = show ? "visible" : "hidden"; el.style.opacity = show ? "1" : "0";
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        });
        const busy = st.held || st.goal || st.waves.length > 0 || length(st.speed) > 0.004 || Math.abs(st.touch.on - st.touch.want) > 0.02 || (!quiet && age < GROW + 100);
        return busy ? 0 : quiet || calm() ? REST : DRIFT;
      },
    };
  });

  const go = (hub: Point) => {
    const st = s.current;
    st.waves.push({ from: hubNear(apply(inverse(st.view), O)), t: performance.now(), power: 1 });
    st.speed = O; st.goal = hub;
    wake();
  };

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const st = s.current;
    let grab: { x: number; y: number; moved: number; t: number } | null = null;
    const disc = (e: PointerEvent): Point | null => {
      const b = el.getBoundingClientRect(), c = frame(b.width, b.height), p: Point = [(e.clientX - b.left - c.x) / c.r, (e.clientY - b.top - c.y) / c.r];
      return length(p) < 0.95 ? p : null;
    };
    const down = (e: PointerEvent) => {
      if (e.button || !disc(e)) return;
      grab = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
      st.held = true; st.goal = null; st.speed = O;
      if (e.pointerType === "mouse") el.setPointerCapture(e.pointerId);
      wake();
    };
    const move = (e: PointerEvent) => {
      const p = disc(e);
      if (p && (grab || e.pointerType === "mouse")) { st.touch.at = p; st.touch.want = 1; } else st.touch.want = 0;
      el.style.cursor = grab ? "grabbing" : p ? "grab" : "";
      if (grab) {
        const r = frame(el.clientWidth, el.clientHeight).r, now = performance.now(), dt = Math.max(8, now - grab.t) / 1000;
        const dx = (e.clientX - grab.x) / r, dy = (e.clientY - grab.y) / r, k = Math.min(1, 0.3 / (Math.hypot(dx, dy) || 1));
        grab = { x: e.clientX, y: e.clientY, moved: grab.moved + Math.hypot(dx, dy), t: now };
        st.view = multiply(translation([dx * k, dy * k]), st.view);
        const cap = Math.min(1, 1.4 / (Math.hypot(dx, dy) / dt || 1));
        st.speed = [follow(st.speed[0], (dx / dt) * cap, dt, 14), follow(st.speed[1], (dy / dt) * cap, dt, 14)];
      }
      wake();
    };
    const release = () => { if (grab && (still() || performance.now() - grab.t > 90)) st.speed = O; grab = null; st.held = false; };
    const up = (e: PointerEvent) => { const p = disc(e), tap = grab && grab.moved < 0.012; release(); if (e.pointerType !== "mouse") st.touch.want = 0; if (tap && p) go(hubNear(apply(inverse(st.view), p))); wake(); };
    const leave = () => { release(); st.touch.want = 0; wake(); };
    const scroll = () => { if (el.getBoundingClientRect().bottom > 0) wake(); };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", leave); el.addEventListener("pointerleave", leave); addEventListener("scroll", scroll, { passive: true });
    return () => { el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", leave); el.removeEventListener("pointerleave", leave); removeEventListener("scroll", scroll); };
  });

  return (
    <div className={className}>
      <Decor><canvas ref={canvas} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "pan-y" }} /></Decor>
      {tags.map((t, i) => (
        <button key={t.text} type="button" ref={(el) => { tagRefs.current[i] = el; }} className={tagClassName} style={{ position: "absolute", left: 0, top: 0, visibility: "hidden" }} onClick={() => go(s.current.tags[i]!)}>{t.text}</button>
      ))}
    </div>
  );
}
