"use client";
import { Decor } from "@/components/Decor";
import { useEffect, useRef, useState } from "react";
import { program, rgb } from "@/features/art/gl";
import { ease, follow, reducedMotion, still } from "@/features/art/motion";
import { DRIFT, REST, useArt } from "@/features/art/useArt";
import { lakh } from "@/lib/format";
import { sampleNode } from "./sample";
import { STEPS, story, strands } from "./strand";
import { LAID, PARTS, PLIES, STRAND_FRAGMENT, STRAND_VERTEX } from "./strandShader";
import s from "./Fork.module.css";

const DEEP = "#101b70";

/** One moment, answered twice. Scrolling tells it; every word is in the page from the start. */
export function Fork() {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ to: 0, at: 0, enter: 0, x: 0, y: 0, on: 0, want: 0, clock: 0 });
  const [step, setStep] = useState(0);
  const start = sampleNode("start"), a = sampleNode("a1"), b = sampleNode("b1");

  const wake = useArt(canvas, "webgl2", (gl, calm) => {
    const threads = program(gl, STRAND_VERTEX, STRAND_FRAGMENT);
    let w = 1, h = 1, dpr = 1;
    return {
      resize(size) { ({ width: w, height: h, dpr } = size); },
      draw(_, dt) {
        const st = live.current, quiet = still(), wide = w > 899, laid = wide ? LAID.wide : LAID.tall;
        // The picture trails the scroll a little, like something with weight.
        st.at = quiet ? (reducedMotion() ? 1 : st.to) : Math.abs(st.to - st.at) > 0.5 ? st.to : follow(st.at, st.to, dt, 9);
        if (!quiet && !calm()) st.clock += dt;
        st.on = quiet ? 0 : follow(st.on, st.want, dt, 6);
        const now = story(st.at), paths = strands(now, wide, st.clock);
        // Between scrolls, small signals keep passing: first one path, then the other.
        const beat = (st.clock * 0.16) % 2, idle = (on: number) => (quiet || on < 0 || on > 1 ? [0, 0] : [on * 1.04, 0.42 * ease(on, 0, 0.1) * (1 - ease(on, 0.9, 1))]);
        const flat = (p: readonly (readonly [number, number])[]) => new Float32Array(p.flat());
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.clearColor(...rgb(DEEP), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
        threads.use({
          STAGE: [w, h], THICK: wide ? Math.min(h * 0.072, w * 0.048) : Math.min(w * 0.056, 40), LONG: wide ? w * 1.1 : h * 1.05, TURN: st.clock * 0.32 + st.at * 5, LAID: laid, FINE: 1.1 / dpr + 0.15,
          SHOWN: quiet ? 2 : ease(st.enter, 0.35, 1.15) * 1.12, OPEN: [now.a, now.b], TOUCH: [st.x, st.y, st.on],
          SIGNAL_A: [now.signals.a.at, now.signals.a.power, ...idle(beat)], SIGNAL_B: [now.signals.b.at, now.signals.b.power, ...idle(beat - 1)],
          GROUND: rgb(DEEP), FAR: rgb("#3346bf"), TINT: rgb("#a3b0ff"), PAPER: rgb("#f2f1eb"),
        });
        gl.uniform2fv(threads.at("A[0]"), flat(paths.a)); gl.uniform2fv(threads.at("B[0]"), flat(paths.b));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (PARTS + 1) * 2, laid * PLIES);
        const moving = Math.abs(st.to - st.at) > 0.0004 || Math.abs(st.on - st.want) > 0.02;
        return moving && !quiet ? 0 : quiet || calm() ? REST : DRIFT / 2;
      },
    };
  }, { depth: true });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = el.getBoundingClientRect(), p = Math.max(0, Math.min(1, -box.top / Math.max(1, box.height - innerHeight)));
      live.current.to = p; live.current.enter = 1 - box.top / innerHeight;
      setStep(reducedMotion() ? STEPS.length : STEPS.filter((x) => p >= x).length);
      if (box.top < innerHeight && box.bottom > 0) wake();
    };
    const queue = () => { frame ||= requestAnimationFrame(read); };
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const box = canvas.current!.getBoundingClientRect(); Object.assign(live.current, { x: e.clientX - box.left, y: e.clientY - box.top, want: 1 }); };
    const leave = () => { live.current.want = 0; };
    read();
    addEventListener("scroll", queue, { passive: true }); addEventListener("resize", queue); el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", queue); removeEventListener("resize", queue); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [wake]);

  const show = (at: number) => ({ "data-on": step >= at || undefined });
  return (
    <section ref={root} className={s.story} aria-labelledby="fork">
      <div className={s.stage}>
        <Decor><canvas ref={canvas} /></Decor>
        <h2 id="fork">Answer it twice.</h2>
        <div className={s.open}>
          <p className={s.who}>Kavya, HR partner</p>
          <blockquote>{start.character.text}</blockquote>
        </div>
        <div className={s.answer} data-branch="a">
          <p className={s.said} {...show(1)}>{a.user!.text}</p>
          <div className={s.result} {...show(2)}><b>{lakh(a.state.offer!.currentLpa)}</b><blockquote>{a.character.text}</blockquote></div>
        </div>
        <div className={s.answer} data-branch="b">
          <p className={s.said} {...show(3)}>{b.user!.text}</p>
          <div className={s.result} {...show(4)}><b>{lakh(b.state.offer!.currentLpa)}</b><blockquote>{b.character.text}</blockquote></div>
        </div>
        <p className={s.end} {...show(5)}>Same person. Same budget. One sentence changed.</p>
      </div>
    </section>
  );
}
