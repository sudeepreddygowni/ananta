"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { FineIcon } from "@/components/icons";
import { clock } from "@/components/ui";
import { download } from "@/lib/download";
import { player, useClip } from "@/lib/player";
import { shapeOf } from "./Controls";
import s from "./AudioPlayer.module.css";

const MID = 14;
type Props = {
  id: string; bytes: ArrayBuffer | null;
  /** How it is called aloud, such as "voice A". */ name: string;
  /** What stands here while there is nothing to play. */ waiting: ReactNode;
  /** The longer clip's length, so two players share one time scale and their lengths can be compared by eye. */ span?: number;
  /** The name of the file, where the sound may be saved. */ file?: string;
};
const toggle = (id: string, on: boolean, bytes: ArrayBuffer) => (on ? player.pause() : void player.play(id, async () => bytes));
const isOn = (clip: ReturnType<typeof useClip>) => clip?.status === "playing" || clip?.status === "loading";
export const Glyph = ({ on }: { on: boolean }) => <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{on ? <><rect x=".5" y=".5" width="7.1" height="15" rx="2" /><rect x="8.4" y=".5" width="7.1" height="15" rx="2" /></> : <path d="M4 2.2v11.6a.7.7 0 0 0 1.05.6l9.4-5.8a.7.7 0 0 0 0-1.2l-9.4-5.8A.7.7 0 0 0 4 2.2z" />}</svg>;

/** One clip on one line. The bars are its own loudest samples: 2 px wide, 1 px apart, at any width. */
export function AudioPlayer({ id, bytes, name, waiting, span = 0, file }: Props) {
  const clip = useClip(bytes ? id : null), shape = shapeOf(bytes), length = shape?.seconds ?? 0, share = span ? length / span : 1, at = Math.min(length, clip?.time ?? 0);
  const lane = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0);
  useEffect(() => { const el = lane.current; if (!el) return; const o = new ResizeObserver(() => setWidth(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, [shape]);
  if (!bytes || !shape) return <div className={s.waiting} role="status">{waiting}</div>;

  const go = (t: number) => { const to = Math.max(0, Math.min(length, t)); if (clip?.duration) player.seek(to); else void player.play(id, async () => bytes, { from: to }); };
  const keys = (e: KeyboardEvent) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); go(at + by); } };
  const on = isOn(clip);
  return (
    <div className={s.player}>
      <button type="button" className={s.toggle} aria-label={`${on ? "Pause" : "Play"} ${name}`} onClick={() => toggle(id, on, bytes)}><Glyph on={on} /></button>
      <div className={s.lane}>
        <div ref={lane} className={s.wave} style={{ width: `${share * 100}%`, "--at": `${100 - (at / length) * 100}%` } as React.CSSProperties}>
          <Bars peaks={shape.peaks} width={width} />
          <input type="range" min={0} max={length.toFixed(2)} step={0.01} value={at} aria-label={`Position in ${name}`} aria-valuetext={`${clock(at)} of ${clock(length)}`} onKeyDown={keys} onChange={(e) => go(Number(e.target.value))} />
        </div>
      </div>
      <span className={s.time}>{clock(at)} / {clock(length)}</span>
      <span className={s.tools}>
        <button type="button" aria-label={file ? "Play from the start" : `Play ${name} from the start`} title="Play from the start" onClick={() => void player.play(id, async () => bytes, { from: 0 })}><FineIcon name="replay" /></button>
        {file && <button type="button" aria-label="Download" title="Download as a WAV file" onClick={() => download(file, bytes, "audio/wav")}><FineIcon name="download" /></button>}
      </span>
    </div>
  );
}

/** Drawn twice, once grey and once cobalt. Progress only uncovers the second, so nothing is laid out again while it plays. */
function Bars({ peaks, width }: { peaks: number[]; width: number }) {
  const n = Math.min(peaks.length, Math.floor((width + 1) / 3)), top = Math.max(0.0001, ...peaks);
  let d = "";
  for (let i = 0; i < n; i++) { const from = Math.floor((i / n) * peaks.length), to = Math.max(from + 1, Math.floor(((i + 1) / n) * peaks.length)), h = Math.max(1, (Math.max(...peaks.slice(from, to)) / top) * 13); d += `M${i * 3} ${(MID - h).toFixed(2)}h2v${(h * 2).toFixed(2)}h-2z`; }
  const one = <svg viewBox={`0 0 ${Math.max(1, width)} 28`} preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>;
  return <>{one}{one}</>;
}

/** The wide button under a player. It does what the round one does. */
export function PlayLine({ id, bytes, className }: { id: string; bytes: ArrayBuffer | null; className?: string }) {
  const on = isOn(useClip(bytes ? id : null));
  return <button type="button" className={className} disabled={!bytes} onClick={() => bytes && toggle(id, on, bytes)}>{on ? "Pause" : "Play line"}</button>;
}
