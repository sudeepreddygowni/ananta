"use client";
import { useEffect, useState } from "react";
import { FineIcon } from "@/components/icons";
import { describeVoice, speakerOf } from "@/features/languages/voices";
import { LiveAccess } from "@/features/live/LiveAccess";
import { readVolume, saveVolume } from "@/features/simulation/sound";
import { player, useRate } from "@/lib/player";
import { DeliveryIntent, type AccessStatus, type Condition, type Language, type Speaker } from "@/schemas";
import { Face, Pick, Slider } from "./Controls";
import { speakerLabel, type Voices } from "./describe";
import s from "./Panel.module.css";

const sentence = (x: string) => x[0]!.toUpperCase() + x.slice(1);
export type Side = { /** "A" or "B", or nothing when there is one voice. */ name?: string; value: Condition; set: (c: Condition) => void };

/** Chooses who speaks. The menu says whether a voice is listed as female or male, as the provider does; the closed pill shows the name alone. */
export function SpeakerPick({ label, kind, language, value: c, set, bytes = null }: { label: string; kind: "speaker" | "voice"; language: Language; value: Condition; set: (c: Condition) => void; bytes?: ArrayBuffer | null }) {
  const name = c.voice === "stable" ? speakerOf(language, c.speaker).name : speakerLabel(c, language);
  return <Pick kind={kind} label={label} value={c.speaker ?? "one"} shown={name} lead={<Face bytes={bytes} />} onChange={(v) => set({ ...c, speaker: v as Speaker })}>{(["one", "two"] as const).map((n) => <option key={n} value={n}>{c.voice === "stable" ? describeVoice(language, n) : speakerLabel({ voice: c.voice, speaker: n }, language)}</option>)}</Pick>;
}

function Model({ label, voices, value: c, set }: { label: string; voices: Voices; value: Condition; set: (c: Condition) => void }) {
  const voice = voices.find((v) => v.key === c.voice)!;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 9 KB picture that is already the right size
    <Pick kind="model" label={label} value={c.voice} lead={<img src="/art/voice.webp" alt="" width={44} height={44} />} shown={<><span>{voice.label}</span><small>{voice.closed ? "Not open yet" : voice.key === "stable" ? "Sarvam's released speech model" : "Its price is not published"}</small></>} onChange={(v) => set({ ...c, voice: v as Condition["voice"], settings: {}, delivery: "neutral" })}>
      {voices.map((v) => <option key={v.key} value={v.key} disabled={!!v.closed}>{v.label}{v.closed ? `: ${v.closed}` : ""}</option>)}
    </Pick>
  );
}

const SPEEDS = [0.75, 1, 1.25];
/** The settings. A model shows only the controls it has. Listening speed and volume belong to this device, never to how a voice was made. */
export function Settings({ voices, sides, language, access, sounds }: { voices: Voices; sides: Side[]; language: Language; access: AccessStatus; sounds?: (ArrayBuffer | null)[] }) {
  const rate = useRate(), [volume, setVolume] = useState(1), [asking, setAsking] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a browser-only preference
  useEffect(() => { const v = readVolume(); setVolume(v); player.setVolume(v); }, []);
  const of = (what: string, name?: string) => (name ? `${what} ${name}` : what), open = voices.filter((v) => !v.closed);
  // With one model to choose from, two voices share it, and saying so twice would only be noise.
  const shared = sides.length > 1 && open.length === 1 && sides.every((x) => x.value.voice === open[0]!.key), models = shared ? [{ ...sides[0]!, name: undefined }] : sides;
  return (
    <div>
      {models.map(({ name, value, set }) => <div key={name ?? "one"} className={s.item}><h3>{of("Model", name)}</h3><Model label={of("Model", name)} voices={voices} value={value} set={set} /></div>)}
      {shared && <p className={s.note}>Both voices use it.</p>}
      <div className={s.item}>
        <h3>Sound source</h3>
        <Pick kind="wide" label="Sound source" value={access.active || asking ? "live" : "recorded"} shown={access.active ? "Live voices" : asking ? "Live voices, with a code" : "Prerecorded voices"} onChange={(v) => setAsking(v === "live")}>
          <option value="recorded" disabled={access.active}>Prerecorded voices{access.active ? ", after leaving live mode" : ""}</option>
          <option value="live" disabled={!access.available}>Live voices{access.available ? "" : ", not open on this site"}</option>
        </Pick>
        {(access.active || asking) && <div className={s.access}><LiveAccess access={access} /></div>}
      </div>
      <p className={s.group}><FineIcon name="sliders" size={14} />Speaker settings</p>
      {sides.map(({ name, value: c, set }, n) => {
        const voice = voices.find((v) => v.key === c.voice)!;
        return (
          <div key={name ?? "one"} className={s.item} role="group" aria-label={of("Voice", name)}>
            <h3>{name ? `Voice ${name}` : "Selected voice"}</h3><SpeakerPick kind="voice" label={name ? `Voice ${name}` : "Selected voice"} language={language} value={c} set={set} bytes={sounds?.[n] ?? null} />
            {c.voice !== "stable" && <><h3 className={s.next}>{of("Delivery", name)}</h3><Pick kind="wide" label={of("Delivery", name)} value={c.delivery} shown={sentence(c.delivery)} onChange={(v) => set({ ...c, delivery: v as DeliveryIntent })}>{DeliveryIntent.options.map((d) => <option key={d} value={d}>{sentence(d)}</option>)}</Pick></>}
            {voice.controls.map((k) => { const v = Number(c.settings[k.id] ?? k.default); return <Slider key={k.id} label={of(k.label, name)} icon="wavebox" min={k.min} max={k.max} step={k.step} value={v} shown={v.toFixed(2)} onChange={(n) => { const settings = { ...c.settings, [k.id]: n }; if (n === k.default) delete settings[k.id]; set({ ...c, settings }); }} />; })}
          </div>
        );
      })}
      <div role="group" aria-label="Playback">
        <Slider label="Listening speed" icon="gauge" min={SPEEDS[0]!} max={SPEEDS[2]!} step={0.25} dots={3} value={rate} shown={`${rate}x`} said={`${rate} times`} onChange={(n) => player.setRate(n)} />
        <Slider label="Volume" icon="volume" min={0} max={1} step={0.05} value={volume} shown={`${Math.round(volume * 100)}%`} said={`${Math.round(volume * 100)} percent`} onChange={(v) => { setVolume(v); saveVolume(v); }} />
      </div>
    </div>
  );
}
