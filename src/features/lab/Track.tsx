"use client";
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { clock, PlayButton } from "@/components/ui";
import { player, useClip } from "@/lib/player";
import { parseWav, peaks } from "@/lib/wav";
import s from "./Track.module.css";

/** One recording, drawn from its own samples. `span` is the longer clip's length, so both tracks share one time scale and lengths can be compared by eye. */
export function Track({ side, id, bytes, span, facts, waiting, children }: { side: "a" | "b"; id: string; bytes: ArrayBuffer | null; span: number; facts: string[]; waiting: ReactNode; children: ReactNode }) {
  const clip = useClip(bytes ? id : null), name = side.toUpperCase(), plot = useRef<HTMLDivElement>(null), [hover, setHover] = useState<number | null>(null);
  const wav = useMemo(() => (bytes ? parseWav(bytes) : null), [bytes]), length = wav?.durationSec ?? 0, share = span ? length / span : 1, count = Math.max(24, Math.round(190 * share));
  const bars = useMemo(() => (wav ? peaks(wav.samples, count) : []), [wav, count]), top = Math.max(0.0001, ...bars), at = clip?.time ?? 0;
  const load = async () => bytes!, secondAt = (e: PointerEvent) => { const box = plot.current!.getBoundingClientRect(); return Math.max(0, Math.min(length, ((e.clientX - box.left) / box.width) * length)); };
  const marks = Array.from({ length: Math.floor(span) + 1 }, (_, i) => i).filter((i) => span <= 12 || i % 2 === 0);

  return (
    <section className={s.track} data-side={side} aria-label={`Voice ${name}`}>
      <div className={s.set}><h2>{name}</h2><div>{children}</div></div>
      <div className={s.sound}>
        <div className={s.lane}>
          <PlayButton id={id} load={load} label={`voice ${name}`} disabled={!bytes} />
          <div className={s.wide}>
            {wav ? (
              <div ref={plot} className={s.plot} style={{ width: `${share * 100}%` }} onPointerMove={(e) => setHover(secondAt(e))} onPointerLeave={() => setHover(null)}>
                <svg viewBox={`0 0 ${count * 4} 100`} preserveAspectRatio="none" aria-hidden="true">{bars.map((v, i) => { const h = Math.max(1.5, (v / top) * 96); return <rect key={i} x={i * 4 + 0.7} width={2.6} y={50 - h / 2} height={h} data-played={(i + 0.5) / count <= at / length || undefined} />; })}</svg>
                {clip && <i className={s.head} style={{ left: `${(at / length) * 100}%` }} />}
                {hover !== null && <span className={s.tip} style={{ left: `${(hover / length) * 100}%` }}>{hover.toFixed(1)} s</span>}
                <input type="range" min={0} max={length} step={0.05} value={at} aria-label={`Position in voice ${name}`} aria-valuetext={`${clock(at)} of ${clock(length)}`} onChange={(e) => { const t = Number(e.target.value); if (clip && clip.duration) player.seek(t); else void player.play(id, load, { from: t }); }} />
              </div>
            ) : <p className={s.waiting}>{waiting}</p>}
          </div>
        </div>
        {wav && (
          <div className={s.under}>
            <ol className={s.ruler} aria-hidden="true">{marks.map((i) => <li key={i} style={{ left: `${(i / span) * 100}%` }}>{i}</li>)}</ol>
            <p className={s.facts}>{facts.map((f) => <span key={f}>{f}</span>)}</p>
          </div>
        )}
      </div>
    </section>
  );
}
