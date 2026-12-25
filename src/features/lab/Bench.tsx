"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Confirm, Notice, SourceLabel, TextButton } from "@/components/ui";
import { htmlLang, LANGUAGES } from "@/features/scenarios/data";
import { newId } from "@/features/simulation/session";
import { readVolume, saveVolume } from "@/features/simulation/sound";
import { LANGUAGE_CODES, languageName, supports } from "@/features/languages/registry";
import { describeVoice } from "@/features/languages/voices";
import { CallError, FIXTURE, type Via } from "@/lib/api";
import { download } from "@/lib/download";
import { estimateSpeechCredits } from "@/lib/estimate";
import { hasMarkup } from "@/lib/markup";
import { player, usePlayer } from "@/lib/player";
import { canHear, speak } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import { DeliveryIntent, type AudioSource, type Clip, type Condition, type Evaluation, type Experiment, type Language, type Source, type Speaker } from "@/schemas";
import { comparisonCsv, comparisonExport, isRated } from "./comparison";
import { Evaluate } from "./Evaluate";
import { scriptById, SCRIPTS } from "./scripts";
import { Track } from "./Track";
import type { Voices } from "./Lab";
import s from "./Lab.module.css";

const DELIVERIES = DeliveryIntent.options;
/** Lab calls are counted together, apart from any conversation. */
export const labVia = (source: AudioSource): Via => (source === "live" ? { source, conversation: "lab" } : FIXTURE);
const speakerLabel = (c: Pick<Condition, "voice" | "speaker">, language: Language) => (c.voice === "stable" ? describeVoice(language, c.speaker) : c.speaker === "two" ? "Second speaker" : "First speaker");
export const describe = (c: Condition, voices: Voices | null, language?: Language) => {
  const pace = c.settings.pace;
  return `${voices?.find((v) => v.key === c.voice)?.label ?? c.voice}, ${language ? speakerLabel(c, language) : c.speaker === "two" ? "second speaker" : "first speaker"}${c.voice === "latest" ? `, ${c.delivery}` : ""}${pace !== undefined ? `, pace ${pace}` : ""}`;
};

/** A pair that is ready to play, with the sound itself, so what is drawn is what is heard. */
type Pair = { x: Experiment; a: ArrayBuffer; b: ArrayBuffer; kept: boolean };
type Props = { source: Source; voices: Voices; a: Condition; b: Condition; setA: (c: Condition) => void; setB: (c: Condition) => void };

export function Bench({ source, voices, a, b, setA, setB }: Props) {
  const [scriptId, setScriptId] = useState("EN-1");
  const [text, setText] = useState(SCRIPTS[0]!.text);
  const [language, setLanguage] = useState<Language>("en-IN");
  const [pair, setPair] = useState<Pair | null>(null);
  const [history, setHistory] = useState<Experiment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Experiment | null>(null);
  const [volume, setVolume] = useState(1), [attempt, setAttempt] = useState(0);
  const now = usePlayer(), top = useRef<HTMLDivElement>(null);

  useEffect(() => { let live = true; getStore().then((st) => st.listExperiments()).then((x) => { if (live) setHistory(x); }).catch(() => { if (live) { setHistory([]); setError("This browser won't store clips, so comparisons can't be saved."); } }); return () => { live = false; }; }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a browser-only preference
  useEffect(() => { const v = readVolume(); setVolume(v); player.setVolume(v); }, []);

  const live = source === "live", line = text.trim(), wanted = JSON.stringify([live ? "live" : "recorded", line, language, a, b]);
  const same = JSON.stringify(a) === JSON.stringify(b);
  const ready = pair && JSON.stringify([pair.x.a.source, pair.x.text, pair.x.language, pair.x.a.condition, pair.x.b.condition]) === wanted ? pair : null;

  const latestIn = voices.find((v) => v.key === "latest")?.languages ?? [];
  const closed = [a, b].map((c) => voices.find((v) => v.key === c.voice)).find((v) => v?.closed);
  const unrecorded = !live && !closed && !!line && [a, b].some((c) => !canHear({ text: line, language, ...c }, FIXTURE));
  const unsaid = live && !closed ? [...new Set([a, b].filter((c) => !supports(language, c.voice, latestIn)).map((c) => voices.find((v) => v.key === c.voice)!.label))] : [];
  const sharedSpeaker = a.speaker === b.speaker && voices.some((v) => v.sameSpeaker?.some((x) => x.language === language && x.speaker === (a.speaker ?? "one")));
  const prices = [a, b].map((c) => estimateSpeechCredits(line.length, c.voice)), known = prices.reduce<number>((n, p) => n + (p ?? 0), 0).toFixed(2);
  const estimate = prices.every((p) => p !== null) ? `${known} credits for both clips` : `${known} credits, plus the latest model, whose price is not published`;

  /** Recordings share one shelf, so browsing them keeps at most one copy of each. A live pair owns its sound. */
  const make = async (id: string): Promise<Pair> => {
    const owner = live ? id : "lab";
    const clip = async (condition: Condition) => {
      const v = await speak(owner, { text: line, language, ...condition }, labVia(source));
      return { bytes: v.bytes, clip: { id: newId(), condition, audioKey: v.audioKey, chars: v.chars, latencyMs: v.latencyMs, audioSec: v.audioSec, bytes: v.bytes.byteLength, creditsEstimated: v.costMilli / 1000, source: v.source } satisfies Clip };
    };
    const first = await clip(a), second = await clip(b);
    return { x: { id, createdAt: new Date().toISOString(), scriptId, text: line, language, a: first.clip, b: second.clip }, a: first.bytes, b: second.bytes, kept: false };
  };
  const keep = async (x: Experiment) => { await (await getStore()).saveExperiment(x); setHistory((h) => [x, ...(h ?? []).filter((y) => y.id !== x.id)]); setPair((p) => p && { ...p, x, kept: true }); };

  /** Live clips cost credits, so they are made only on a press, and kept at once. */
  const makeLive = async () => {
    if (hasMarkup(line)) { setError("Brackets and tags can't be spoken. Take them out and choose a delivery instead."); return; }
    setBusy(true); setError(null); player.stop();
    try { const p = await make(newId()); setPair(p); await keep(p.x); }
    catch (e) { setError(e instanceof CallError ? e.message : "The clips couldn't be saved in this browser. Delete older comparisons and try again."); }
    setBusy(false);
  };
  // Recordings are free, so they load by themselves whenever the choice changes.
  const latest = useRef(make);
  useEffect(() => { latest.current = make; });
  const canLoad = !live && !!line && !unrecorded && !closed && !ready;
  useEffect(() => {
    if (!canLoad) return;
    let on = true;
    const wait = setTimeout(() => { player.stop(); latest.current(newId()).then((p) => { if (on) { setPair(p); setError(null); } }, () => { if (on) setError("The recordings didn't load."); }); }, 120);
    return () => { on = false; clearTimeout(wait); };
  }, [canLoad, wanted, attempt]);

  const open = async (x: Experiment) => {
    player.stop(); setError(null); setScriptId(x.scriptId); setText(x.text); setLanguage(x.language); setA(x.a.condition); setB(x.b.condition);
    const st = await getStore(), bytes = await Promise.all((["a", "b"] as const).map(async (k) => (await st.getAudio(x[k].audioKey)) ?? (x[k].source === "recorded" ? speak("lab", { text: x.text, language: x.language, ...x[k].condition }, FIXTURE).then((v) => v.bytes, () => null) : null)));
    // A live clip that is gone is never made again here: that would spend credits without asking.
    if (bytes[0] && bytes[1]) setPair({ x, a: bytes[0], b: bytes[1], kept: true }); else setError("The sound for that comparison is no longer in this browser.");
    top.current?.scrollIntoView({ block: "start" });
  };
  const remove = async () => { if (!removing) return; player.stop(); await (await getStore()).deleteExperiment(removing.id); setHistory((h) => h?.filter((x) => x.id !== removing.id) ?? null); if (pair?.x.id === removing.id) setPair({ ...pair, x: { ...pair.x, evaluation: undefined }, kept: false }); setRemoving(null); };
  const evaluate = async (evaluation: Evaluation) => { if (ready) await keep({ ...ready.x, evaluation }); };

  const keyOf = (k: "a" | "b") => `${pair?.x.id}:${k}`, active = ready ? (now.key === keyOf("a") ? "a" : now.key === keyOf("b") ? "b" : null) : null, other = active === "a" ? "b" : "a";
  const swap = () => { if (ready && active) void player.play(keyOf(other), async () => ready[other], { from: now.duration ? (now.time / now.duration) * ready.x[other].audioSec : 0 }); };
  const both = () => { if (ready) void player.play(keyOf("a"), async () => ready.a, { from: 0, onEnd: () => setTimeout(() => void player.play(keyOf("b"), async () => ready.b, { from: 0 }), 450) }); };
  const rate = now.rate;

  const side = (key: "a" | "b", c: Condition, set: (c: Condition) => void) => {
    const voice = voices.find((v) => v.key === c.voice)!, clip = ready?.x[key], name = key.toUpperCase();
    return (
      <Track side={key} id={keyOf(key)} bytes={ready?.[key] ?? null} span={ready ? Math.max(ready.x.a.audioSec, ready.x.b.audioSec) : 0}
        facts={clip ? [`${clip.audioSec.toFixed(2)} s`, `${(clip.chars / clip.audioSec).toFixed(1)} characters a second`, ...(live ? [`${(clip.latencyMs / 1000).toFixed(2)} s wait`, `${clip.creditsEstimated.toFixed(3)} credits`] : [])] : []}
        waiting={busy ? "Making the clip" : unrecorded || closed || unsaid.length ? "Nothing to play for this choice." : live ? "No clip yet. Make both clips to hear them." : "Loading the recording"}>
        <label><span className="sr">Voice {name}</span>
          <select className={s.model} value={c.voice} onChange={(e) => set({ ...c, voice: e.target.value as Condition["voice"], settings: {}, delivery: "neutral" })}>{voices.map((v) => <option key={v.key} value={v.key} disabled={!!v.closed}>{v.label}{v.closed ? ", not open yet" : ""}</option>)}</select>
        </label>
        <label><span className="sr">Speaker {name}</span>
          <select className={s.speaker} value={c.speaker ?? "one"} onChange={(e) => set({ ...c, speaker: e.target.value as Speaker })}>{(["one", "two"] as const).map((n) => <option key={n} value={n}>{speakerLabel({ voice: c.voice, speaker: n }, language)}</option>)}</select>
        </label>
        {c.voice !== "stable" && <label><span className="sr">Intended delivery {name}</span><select className={s.speaker} value={c.delivery} onChange={(e) => set({ ...c, delivery: e.target.value as DeliveryIntent })}>{DELIVERIES.map((d) => <option key={d} value={d}>{d[0]!.toUpperCase() + d.slice(1)} delivery</option>)}</select></label>}
        {voice.controls.map((k) => {
          const v = Number(c.settings[k.id] ?? k.default);
          return <label key={k.id} className={s.control}><span>{k.label}<b className="data">{v.toFixed(2)}</b></span><input type="range" min={k.min} max={k.max} step={k.step} value={v} aria-valuetext={`${v}`} onChange={(e) => { const n = Number(e.target.value), settings = { ...c.settings, [k.id]: n }; if (n === k.default) delete settings[k.id]; set({ ...c, settings }); }} /></label>;
        })}
      </Track>
    );
  };
  const file = (list: Experiment[], name: string) => (
    <>
      <TextButton onClick={() => download(`${name}.json`, JSON.stringify(comparisonExport(list), null, 2))}>Export JSON</TextButton>
      <TextButton onClick={() => download(`${name}.csv`, comparisonCsv(list), "text/csv")}>Export CSV</TextButton>
    </>
  );

  return (
    <div ref={top} className={s.bench}>
      <section className={s.desk} aria-label="Comparison">
        <div className={s.script}>
          <div className={s.pick}>
            <label><span className="sr">Script</span>
              <select value={scriptId} onChange={(e) => { const x = scriptById(e.target.value); setScriptId(e.target.value); if (x) { setText(x.text); setLanguage(x.language); } }}>
                {SCRIPTS.map((x) => <option key={x.id} value={x.id}>{x.id}: {x.tests}</option>)}<option value="own">My own line</option>
              </select>
            </label>
            <label><span className="sr">Language</span><select value={language} onChange={(e) => { const next = e.target.value as Language, x = scriptId === "own" ? undefined : SCRIPTS.find((y) => y.language === next); setLanguage(next); if (x) { setScriptId(x.id); setText(x.text); } }}>{(live ? LANGUAGE_CODES : LANGUAGES.map((l) => l.id)).map((id) => <option key={id} value={id}>{languageName(id)}</option>)}</select></label>
            <span className="data">{line.length} of 400</span>
          </div>
          <label className="sr" htmlFor="line">The line both voices say</label>
          <textarea id="line" rows={2} maxLength={400} value={text} lang={htmlLang(language)} onChange={(e) => { setText(e.target.value); setScriptId("own"); }} />
          {scriptById(scriptId)?.draft && <p className={s.small}>Draft wording. A fluent speaker still has to check this line.</p>}
        </div>
        {side("a", a, setA)}
        {side("b", b, setB)}
        <div className={s.transport}>
          {live && <Button onClick={() => void makeLive()} disabled={busy || !line || !!ready || unsaid.length > 0 || !!closed}>{busy ? "Making clips" : "Make both clips"}</Button>}
          <Button kind="secondary" onClick={both} disabled={!ready}>Play A, then B</Button>
          <Button kind="secondary" onClick={swap} disabled={!active}>Switch to {other.toUpperCase()} at this point</Button>
          <div className={s.levels}>
            <label><span>Volume</span><input type="range" min={0} max={1} step={0.05} value={volume} aria-valuetext={`${Math.round(volume * 100)} percent`} onChange={(e) => { const v = Number(e.target.value); setVolume(v); saveVolume(v); }} /></label>
            <button type="button" aria-label={`Listening speed ${rate} times. Change`} onClick={() => player.setRate(rate === 1 ? 1.25 : rate === 1.25 ? 0.75 : 1)}>{rate}×</button>
          </div>
        </div>
      </section>
      <div className={s.notes}>
        {live && !closed && !ready && <p>About {estimate}.</p>}
        {same && <p>A and B are the same. Change one thing to compare.</p>}
        {closed && <p>{closed.label}: {closed.closed}</p>}
        {unrecorded && <p>Only the lines in the list were recorded, in their own language. Your own words need a live voice.</p>}
        {unsaid.length > 0 && <p>{unsaid.join(" and ")} can&apos;t speak {languageName(language)}. No other language or voice will be used instead.</p>}
        {a.voice !== b.voice && live && <p>{sharedSpeaker ? "Both models use the same person's voice here." : "These are two different speakers, so you are comparing the speaker as well as the model."}</p>}
        {live && ready && <p>Credits are worked out from length, at the list price of ₹2 per 1,000 characters read on 25 December 2026. Waits include your network.</p>}
      </div>
      {error && <Notice tone="error" action={!live && !ready ? <Button kind="secondary" onClick={() => { setError(null); setAttempt((n) => n + 1); }}>Try again</Button> : undefined}>{error}</Notice>}

      {ready && <Evaluate key={ready.x.id} experiment={ready.x} onSave={evaluate} />}

      <section className={s.history} aria-labelledby="history">
        <div className={s.historyHead}><h2 id="history">Saved comparisons</h2>{ready && <div className={s.actions}><span>This pair</span>{file([ready.x], `ananta-comparison-${ready.x.scriptId}`)}</div>}</div>
        {history === null ? <p className="quiet">Looking in this browser</p> : history.length === 0 ? <p className="quiet">{live ? "Clips you make are saved here, in this browser." : "Rate a pair to keep it here, in this browser."}</p> : (
          <ul>{history.map((x) => (
            <li key={x.id} data-now={ready?.x.id === x.id || undefined}>
              <div><p lang={htmlLang(x.language)}>{x.text}</p><p className={s.small}>A: {describe(x.a.condition, voices, x.language)}. B: {describe(x.b.condition, voices, x.language)}.{isRated(x) && " Rated."}{x.a.source === "fixture" && " This was made with placeholder sounds by an older version, so it can't be played."}</p></div>
              <div className={s.actions}>{x.a.source !== "fixture" && <SourceLabel source={x.a.source} />}<TextButton disabled={x.a.source === "fixture"} onClick={() => void open(x)} aria-label={`Open comparison of ${x.scriptId}`}>Open</TextButton><TextButton onClick={() => setRemoving(x)} aria-label={`Delete comparison of ${x.scriptId}`}>Delete</TextButton></div>
            </li>))}</ul>
        )}
      </section>
      <Confirm open={!!removing} title="Delete this comparison?" confirm="Delete comparison" onConfirm={remove} onClose={() => setRemoving(null)}><p>Both clips, their measurements and your ratings will be removed from this browser.</p></Confirm>
    </div>
  );
}
