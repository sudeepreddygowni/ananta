"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { player, useClip } from "@/lib/player";
import { parseWav, peaks } from "@/lib/wav";
import { PlayIcon, SourceLabel } from "./marks";
import s from "./ui.module.css";

export { PlayIcon, SourceLabel };

type Kind = "media" | "primary" | "secondary" | "danger";
export const Button = ({ kind = "primary", ...p }: ComponentProps<"button"> & { kind?: Kind }) => <button type="button" {...p} data-kind={kind} className={`${s.button} ${kind === "secondary" ? "subaction" : ""} ${p.className ?? ""}`} />;
export const ButtonLink = ({ kind = "primary", ...p }: ComponentProps<typeof Link> & { kind?: Kind }) => <Link {...p} data-kind={kind} className={`${s.button} ${kind === "secondary" ? "subaction" : ""} ${p.className ?? ""}`} />;
export const TextButton = (p: ComponentProps<"button">) => <button type="button" {...p} className={`${s.link} ${p.className ?? ""}`} />;

export function Notice({ tone = "info", children, action }: { tone?: "info" | "error"; children: ReactNode; action?: ReactNode }) {
  return <div className={s.notice} data-tone={tone} role={tone === "error" ? "alert" : "status"}><p>{children}</p>{action}</div>;
}

/** Shown wherever content did not come from a real model. */
export const Message = ({ title, children }: { title: string; children: ReactNode }) => <main id="main" tabIndex={-1} className={s.center}><h1>{title}</h1>{children}</main>;


const BARS = 72;
/** Peaks of a stored clip, measured from its samples. Null until there is audio to measure. */
export function useWave(key: string | null, bars = BARS) {
  const [wave, setWave] = useState<{ key: string; bars: number[]; seconds: number } | null>(null);
  useEffect(() => {
    let live = true;
    if (key) void import("@/lib/storage").then((m) => m.getStore()).then((st) => st.getAudio(key)).then((bytes) => {
      const wav = bytes && parseWav(bytes);
      if (live && wav) setWave({ key, bars: peaks(wav.samples, bars), seconds: wav.durationSec });
    }).catch(() => {});
    return () => { live = false; };
  }, [key, bars]);
  return wave && wave.key === key ? wave : null;
}

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

type ClipProps = { id: string; audioKey: string | null; load: () => Promise<ArrayBuffer>; label: string; small?: boolean; onError?: (e: unknown) => void; disabled?: boolean };

export function PlayButton({ id, load, label, small, onError, disabled }: Omit<ClipProps, "audioKey">) {
  const clip = useClip(id);
  const on = clip?.status === "playing" || clip?.status === "loading";
  return (
    <button type="button" className={s.play} data-small={small || undefined} disabled={disabled} aria-label={`${on ? "Pause" : "Play"} ${label}`}
      onClick={() => (on ? player.pause() : void player.play(id, load).catch((e) => onError?.(e)))}>
      <PlayIcon on={on} />
    </button>
  );
}

/** Full playback: waveform, seeking and listening speed. Speed changes playback only, never the voice settings. */
export function ClipPlayer(p: ClipProps) {
  const clip = useClip(p.id);
  const wave = useWave(p.audioKey);
  const total = clip?.duration || wave?.seconds || 0;
  const at = total && clip ? clip.time / total : 0;
  const rate = clip?.rate ?? player.get().rate;
  return (
    <div className={s.clip}>
      <PlayButton {...p} />
      <div className={s.wave}>
        <svg viewBox={`0 0 ${BARS * 4} 48`} preserveAspectRatio="none" aria-hidden="true">
          {wave ? wave.bars.map((v, i) => { const h = Math.max(2, v * 46 * 2.2 > 46 ? 46 : v * 46 * 2.2); return <rect key={i} x={i * 4 + 0.75} width={2.5} y={24 - h / 2} height={h} fill={i / BARS < at ? "var(--cobalt)" : "var(--ink)"} />; }) : <line x1="0" x2={BARS * 4} y1="24" y2="24" />}
        </svg>
        <input type="range" min={0} max={total || 1} step={0.05} value={clip?.time ?? 0} disabled={!clip || !total} aria-label={`Position in ${p.label}`} aria-valuetext={`${clock(clip?.time ?? 0)} of ${clock(total)}`} onChange={(e) => player.seek(Number(e.target.value))} />
      </div>
      <div className={s.meta}>
        <span className="data">{clock(clip?.time ?? 0)} / {clock(total)}</span>
        <button type="button" className={s.rate} aria-label={`Listening speed ${rate} times. Change`} onClick={() => player.setRate(rate === 1 ? 1.25 : rate === 1.25 ? 0.75 : 1)}>{rate}×</button>
      </div>
    </div>
  );
}

/** Asks once before something that can't be undone. */
export function Confirm({ open, title, children, confirm, onConfirm, onClose, starts = false, keep = "Keep it" }: { /** The way out, in the language of the page. */ keep?: string; /** It begins something, and takes nothing away. */ starts?: boolean; open: boolean; title: string; children: ReactNode; confirm: string; onConfirm: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className={s.dialog} aria-labelledby={id} onClose={onClose}>
      <h2 id={id}>{title}</h2>
      {children}
      <div><Button kind={starts ? "primary" : "danger"} onClick={onConfirm} autoFocus={starts}>{confirm}</Button><Button kind="secondary" onClick={onClose} autoFocus={!starts}>{starts ? "Not now" : keep}</Button></div>
    </dialog>
  );
}
