"use client";
import { useId, useMemo, type ReactNode } from "react";
import { FineIcon, type IconName } from "@/components/icons";
import { parseWav, peaks } from "@/lib/wav";
import s from "./Controls.module.css";

export type Shape = { seconds: number; peaks: number[] };
const shapes = new WeakMap<ArrayBuffer, Shape | null>();
/** A clip's length and its loudest samples, measured once. */
export function shapeOf(bytes: ArrayBuffer | null): Shape | null {
  if (!bytes) return null;
  if (!shapes.has(bytes)) { const wav = parseWav(bytes); shapes.set(bytes, wav && { seconds: wav.durationSec, peaks: peaks(wav.samples, 400) }); }
  return shapes.get(bytes)!;
}

/** A voice's portrait: five bars out of its own sound. Until there is a sound it is a plain disc. */
export function Face({ bytes }: { bytes: ArrayBuffer | null }) {
  const d = useMemo(() => {
    const p = shapeOf(bytes)?.peaks; if (!p) return "";
    const five = [0.2, 0.35, 0.5, 0.65, 0.8].map((at) => Math.max(0.15, p[Math.floor(at * p.length)]!)), top = Math.max(...five);
    return five.map((v, i) => { const h = (v / top) * 5; return `M${5 + i * 2.5} ${10 - h}v${h * 2}`; }).join("");
  }, [bytes]);
  return <svg className={s.face} viewBox="0 0 20 20" aria-hidden="true"><path d={d} /></svg>;
}

type Pick = { label: string; value: string; onChange: (v: string) => void; children: ReactNode; /** What the closed menu shows. */ shown: ReactNode; /** Before the words. */ lead?: ReactNode; kind: "language" | "speaker" | "voice" | "model" | "wide"; disabled?: boolean };
/** A menu in the shape of a pill. The real menu lies over it, so it opens, reads and works like any other. */
export const Pick = ({ label, value, onChange, children, shown, lead, kind, disabled }: Pick) => (
  <span className={s.pill} data-pick={kind}>{lead}<span aria-hidden="true">{shown}</span><FineIcon name="down" size={kind === "language" || kind === "wide" ? 14 : 13} />
    <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{children}</select></span>
);

type Slider = { label: string; icon: IconName; min: number; max: number; step: number; value: number; shown: string; /** The value in words. */ said?: string; dots?: number; onChange: (v: number) => void };
export function Slider({ label, icon, min, max, step, value, shown, said, dots = 11, onChange }: Slider) {
  const id = useId();
  return (
    <div className={s.slider}>
      <label htmlFor={id}>{label}</label><FineIcon name={icon} />
      <span className={s.track}>
        <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={said ?? shown} style={{ "--at": `calc(12px + (100% - 24px) * ${(value - min) / (max - min)})` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
        <span className={s.dots} aria-hidden="true">{Array.from({ length: dots }, (_, i) => <i key={i} />)}</span>
      </span>
      <b aria-hidden="true">{shown}</b>
    </div>
  );
}
export const pillClass = s.pill, chipClass = s.chip, chipsClass = s.chips, metaClass = s.meta;
