"use client";
import { useEffect, useRef, useState } from "react";
import { Notice, PlayIcon } from "@/components/ui";
import { player, usePlayer } from "@/lib/player";
import { loadClips, type Playable } from "./stimuli";
import s from "./Listen.module.css";

export const PLACES = ["first", "second"] as const;

/** One clip, or two at the same loudness. Counts only plays that reached the end. */
export function useClips(id: string, clips: readonly Playable[]) {
  const [plays, setPlays] = useState<number[]>(() => clips.map(() => 0)), [error, setError] = useState<string | null>(null);
  const loaded = useRef<ReturnType<typeof loadClips> | null>(null), loadMs = useRef<number | null>(null), now = usePlayer(), key = (n: number) => `${id}:${n}`;
  // Everybody hears clips at normal speed and full level, whatever was chosen elsewhere in the app. The computer sets the volume.
  useEffect(() => { player.setRate(1); player.setVolume(1); return () => player.stop(); }, []);
  const play = (n: number) => {
    if (now.key === key(n) && now.status === "playing") { player.pause(); return; }
    setError(null);
    loaded.current ??= loadClips(clips).then((x) => { loadMs.current = x.loadMs; return x; }).catch((e) => { loaded.current = null; throw e; });
    void player.play(key(n), async () => (await loaded.current!).clips[n]!, { onEnd: () => setPlays((x) => x.map((v, i) => (i === n ? v + 1 : v))) })
      .catch((e: Error) => setError(e.message === "changed" ? "This clip is not the one that belongs here, so it was not played. Please tell the person running the study." : "The clip didn't load. Press play to try again."));
  };
  return { plays, heard: plays.every((n) => n > 0), error, loadMs, play, on: (n: number) => now.key === key(n) && (now.status === "playing" || now.status === "loading"), at: (n: number) => (now.key === key(n) && now.duration ? now.time / now.duration : 0) };
}

export function ClipButtons({ set }: { set: ReturnType<typeof useClips> }) {
  const one = set.plays.length === 1;
  return (
    <>
      <div className={s.pair} data-one={one || undefined}>
        {set.plays.map((count, n) => (
          <button key={PLACES[n]} type="button" className={s.clip} data-on={set.on(n) || undefined} onClick={() => set.play(n)}>
            <PlayIcon on={set.on(n)} /><span><span className="sr">{set.on(n) ? "Pause " : "Play "}{one && "the "}</span>{one ? "Clip" : n ? "Second" : "First"}{!one && <span className="sr"> clip</span>}</span><small>{count ? "Heard" : "Not heard yet"}</small><i style={{ transform: `scaleX(${set.at(n)})` }} />
          </button>
        ))}
      </div>
      {set.error && <Notice tone="error">{set.error}</Notice>}
    </>
  );
}

export function Scale({ name, ask, low, high, value, disabled, onPick }: { name: string; ask: string; low: string; high: string; value: number | null | undefined; disabled: boolean; onPick: (n: number) => void }) {
  return (
    <fieldset className={s.ask} disabled={disabled}>
      <legend>{ask}</legend>
      <div className={s.scale}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={name} checked={value === n} onChange={() => onPick(n)} aria-label={`${n} of 5${n === 1 ? `, ${low.toLowerCase()}` : n === 5 ? `, ${high.toLowerCase()}` : ""}`} /><span>{n}</span></label>)}</div>
      <p className={s.ends}><span>{low}</span><span>{high}</span></p>
    </fieldset>
  );
}

export function Choice<T extends string>({ name, ask, options, value, disabled, onPick }: { name: string; ask: string; options: readonly (readonly [T, string])[]; value: T | null; disabled?: boolean; onPick: (v: T) => void }) {
  return (
    <fieldset className={s.ask} disabled={disabled}>
      <legend>{ask}</legend>
      <div className={s.prefer} data-many={options.length > 3 || undefined}>{options.map(([v, label]) => <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} /><span>{label}</span></label>)}</div>
    </fieldset>
  );
}
