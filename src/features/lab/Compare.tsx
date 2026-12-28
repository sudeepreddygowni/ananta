"use client";
import { useEffect, useRef, useState } from "react";
import { FineIcon } from "@/components/icons";
import { Button, Confirm, Notice, SourceLabel, TextButton } from "@/components/ui";
import { languageName, supports } from "@/features/languages/registry";
import { htmlLang } from "@/features/scenarios/data";
import { newId } from "@/features/simulation/session";
import { CallError, FIXTURE } from "@/lib/api";
import { download } from "@/lib/download";
import { estimateSpeechCredits } from "@/lib/estimate";
import { hasMarkup } from "@/lib/markup";
import { player, usePlayer } from "@/lib/player";
import { canHear, speak } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { Clip, Condition, Evaluation, Experiment, Source } from "@/schemas";
import { AudioPlayer } from "./AudioPlayer";
import { comparisonCsv, comparisonExport, isRated } from "./comparison";
import { metaClass } from "./Controls";
import { describe, labVia, type Voices } from "./describe";
import { difference } from "./difference";
import { Evaluate } from "./Evaluate";
import { SpeakerPick } from "./Panel";
import { recordedLine, ScriptEditor, type Line } from "./ScriptEditor";
import s from "./Compare.module.css";
import t from "./Studio.module.css";

/** A pair that is ready to play, with the sound itself, so what is drawn is what is heard. */
type Pair = { x: Experiment; a: ArrayBuffer; b: ArrayBuffer; kept: boolean };
type Props = { source: Source; voices: Voices; line: Line; setLine: (l: Line) => void; a: Condition; b: Condition; setA: (c: Condition) => void; setB: (c: Condition) => void; onSound: (x: (ArrayBuffer | null)[]) => void };

export function Compare({ source, voices, line: script, setLine, a, b, setA, setB, onSound }: Props) {
  const [pair, setPair] = useState<Pair | null>(null);
  const [history, setHistory] = useState<Experiment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Experiment | null>(null);
  const [attempt, setAttempt] = useState(0);
  const now = usePlayer(), top = useRef<HTMLDivElement>(null);

  useEffect(() => { let live = true; getStore().then((st) => st.listExperiments()).then((x) => { if (live) setHistory(x); }).catch(() => { if (live) { setHistory([]); setError("This browser won't store clips, so comparisons can't be saved."); } }); return () => { live = false; }; }, []);

  const live = source === "live", language = script.language, line = script.text.trim(), wanted = JSON.stringify([live ? "live" : "recorded", line, language, a, b]);
  const ready = pair && JSON.stringify([pair.x.a.source, pair.x.text, pair.x.language, pair.x.a.condition, pair.x.b.condition]) === wanted ? pair : null;

  const inA = ready?.a ?? null, inB = ready?.b ?? null; useEffect(() => { onSound([inA, inB]); }, [inA, inB, onSound]);

  const latestIn = voices.find((v) => v.key === "latest")?.languages ?? [];
  const closed = [a, b].map((c) => voices.find((v) => v.key === c.voice)).find((v) => v?.closed);
  const unrecorded = !live && !closed && !!line && [a, b].some((c) => !canHear({ text: line, language, ...c }, FIXTURE));
  const unsaid = live && !closed ? [...new Set([a, b].filter((c) => !supports(language, c.voice, latestIn)).map((c) => voices.find((v) => v.key === c.voice)!.label))] : [];
  const samePerson = a.speaker === b.speaker && voices.some((v) => v.sameSpeaker?.some((x) => x.language === language && x.speaker === (a.speaker ?? "one")));
  const prices = [a, b].map((c) => estimateSpeechCredits(line.length, c.voice)), known = prices.reduce<number>((n, p) => n + (p ?? 0), 0).toFixed(2);
  const estimate = prices.every((p) => p !== null) ? `${known} credits for both clips` : `${known} credits, plus Sarvam's latest TTS model, whose price is not published`;

  /** Recordings share one shelf, so browsing them keeps at most one copy of each. A live pair owns its sound. */
  const make = async (id: string): Promise<Pair> => {
    const owner = live ? id : "lab";
    const clip = async (condition: Condition) => {
      const v = await speak(owner, { text: line, language, ...condition }, labVia(source));
      return { bytes: v.bytes, clip: { id: newId(), condition, audioKey: v.audioKey, chars: v.chars, latencyMs: v.latencyMs, audioSec: v.audioSec, bytes: v.bytes.byteLength, creditsEstimated: v.costMilli / 1000, source: v.source } satisfies Clip };
    };
    const first = await clip(a), second = await clip(b);
    return { x: { id, createdAt: new Date().toISOString(), scriptId: script.id, text: line, language, a: first.clip, b: second.clip }, a: first.bytes, b: second.bytes, kept: false };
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
  // The sound of the last choice must not go on under a new one. A pair opened from the list below brings its own.
  useEffect(() => { player.stop(); }, [wanted]);
  // Recordings are free, so they load by themselves whenever the choice changes.
  const latest = useRef(make);
  useEffect(() => { latest.current = make; });
  const canLoad = !live && !!line && !unrecorded && !closed && !ready;
  useEffect(() => {
    if (!canLoad) return;
    let on = true;
    const wait = setTimeout(() => { latest.current(newId()).then((p) => { if (on) { setPair(p); setError(null); } }, () => { if (on) setError("The recordings didn't load."); }); }, 120);
    return () => { on = false; clearTimeout(wait); };
  }, [canLoad, wanted, attempt]);

  const open = async (x: Experiment) => {
    player.stop(); setError(null); setLine({ id: x.scriptId, text: x.text, language: x.language }); setA(x.a.condition); setB(x.b.condition);
    const st = await getStore(), bytes = await Promise.all((["a", "b"] as const).map(async (k) => (await st.getAudio(x[k].audioKey)) ?? (x[k].source === "recorded" ? speak("lab", { text: x.text, language: x.language, ...x[k].condition }, FIXTURE).then((v) => v.bytes, () => null) : null)));
    // A live clip that is gone is never made again here: that would spend credits without asking.
    if (bytes[0] && bytes[1]) setPair({ x, a: bytes[0], b: bytes[1], kept: true }); else setError("The sound for that comparison is no longer in this browser.");
    top.current?.scrollIntoView({ block: "start" });
  };
  const remove = async () => { if (!removing) return; player.stop(); await (await getStore()).deleteExperiment(removing.id); setHistory((h) => h?.filter((x) => x.id !== removing.id) ?? null); if (pair?.x.id === removing.id) setPair({ ...pair, x: { ...pair.x, evaluation: undefined }, kept: false }); setRemoving(null); };
  const evaluate = async (evaluation: Evaluation) => { if (ready) await keep({ ...ready.x, evaluation }); };

  const keyOf = (k: "a" | "b") => `${pair?.x.id}:${k}`, active = ready ? (now.key === keyOf("a") ? "a" : now.key === keyOf("b") ? "b" : null) : null, other = active === "a" ? "b" : "a";
  const swap = () => { if (ready && active) void player.play(keyOf(other), async () => ready[other], { from: now.duration ? (now.time / now.duration) * ready.x[other].audioSec : 0 }); };
  // B starts a moment after A ends, but only if A is still the clip in the player and nobody has pressed anything since.
  const due = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (due.current) clearTimeout(due.current); }, []);
  const both = () => {
    if (!ready) return;
    const first = keyOf("a"), second = keyOf("b"); if (due.current) clearTimeout(due.current);
    void player.play(first, async () => ready.a, { from: 0, onEnd: () => { due.current = setTimeout(() => { const p = player.get(); if (p.key === first && p.status === "paused") void player.play(second, async () => ready.b, { from: 0 }); }, 450); } });
  };
  const span = ready ? Math.max(ready.x.a.audioSec, ready.x.b.audioSec) : 0, what = difference(a, b, samePerson);

  const side = (key: "a" | "b", c: Condition, set: (c: Condition) => void) => {
    const name = key.toUpperCase(), model = voices.find((v) => v.key === c.voice)!;
    return (
      <section aria-label={`Voice ${name}`}>
        <div className={s.who}><h2>{name}</h2>
          <SpeakerPick kind="speaker" label={`Speaker ${name}`} language={language} value={c} set={set} bytes={ready?.[key] ?? null} />
          <span className={metaClass}><FineIcon name="wavebox" size={13} />{live ? `${model.label}${c.voice === "latest" ? `, ${c.delivery}` : ""}${c.settings.pace !== undefined ? `, pace ${c.settings.pace}` : ""}` : "Prerecorded"}</span>
        </div>
        <AudioPlayer id={keyOf(key)} bytes={ready?.[key] ?? null} span={span} name={`voice ${name}`} waiting={busy ? "Making the clip" : unrecorded || closed || unsaid.length || !line ? "Nothing to play for this choice." : live ? "Nothing made yet." : "Loading the recording"} />
      </section>
    );
  };
  const file = (list: Experiment[], name: string) => (
    <>
      <TextButton onClick={() => download(`${name}.json`, JSON.stringify(comparisonExport(list), null, 2))}>Export JSON</TextButton>
      <TextButton onClick={() => download(`${name}.csv`, comparisonCsv(list), "text/csv")}>Export CSV</TextButton>
    </>
  );

  return (
    <div ref={top} className={s.compare}>
      <ScriptEditor line={script} onChange={setLine} live={live} label="The line both voices say" />
      <div className={t.card}>
        {side("a", a, setA)}
        <hr className={t.rule} />
        {side("b", b, setB)}
        <hr className={t.rule} />
        <div className={s.actions}>
          {live && !ready ? <button type="button" className={t.primary} onClick={() => void makeLive()} disabled={busy || !line || unsaid.length > 0 || !!closed}>{busy ? "Generating" : "Generate both clips"}</button>
            : !live && unrecorded ? <button type="button" className={t.primary} onClick={() => setLine(recordedLine(language))}>Use a recorded line</button>
            : <button type="button" className={t.primary} onClick={both} disabled={!ready}>Play A, then B</button>}
          {active && <Button kind="media" onClick={swap}>Switch to {other.toUpperCase()} at this point</Button>}
        </div>
      </div>
      <div className={s.notes}>
        <p>{closed ? `${closed.label}: ${closed.closed}` : what.text}</p>
        {live && !closed && !ready && <p>About {estimate}.</p>}
        {unrecorded && <p role="status">Only the ready lines were recorded, in their own language. Your own words need a live voice.</p>}
        {unsaid.length > 0 && <p role="status">{unsaid.join(" and ")} can&apos;t speak {languageName(language)}. No other language or voice will be used instead.</p>}
      </div>
      {error && <Notice tone="error" action={!live && !ready ? <Button kind="secondary" onClick={() => { setError(null); setAttempt((n) => n + 1); }}>Try again</Button> : undefined}>{error}</Notice>}

      {ready && <>
        <Evaluate key={ready.x.id} experiment={ready.x} onSave={evaluate} />
        <details className={s.details}><summary>Clip details</summary>
          <div className={s.facts}>{(["a", "b"] as const).map((k) => { const x = ready.x[k]; return (
            <dl key={k} aria-label={`Voice ${k.toUpperCase()}`}><dt>{k.toUpperCase()}</dt><dd>{x.audioSec.toFixed(2)} s long</dd><dd>{(x.chars / x.audioSec).toFixed(1)} characters a second</dd>{live && <><dd>{(x.latencyMs / 1000).toFixed(2)} s wait, including your network</dd><dd>{x.creditsEstimated.toFixed(3)} credits</dd></>}</dl>); })}</div>
          {live && <p>Credits are worked out from length, at the list price of ₹2 per 1,000 characters read on 25 December 2026.</p>}
          <div className={s.links}>{file([ready.x], `ananta-comparison-${ready.x.scriptId}`)}</div>
        </details>
      </>}

      <section className={s.history} aria-labelledby="history">
        <h2 id="history">Saved comparisons</h2>
        {history === null ? <p className="quiet">Looking in this browser</p> : history.length === 0 ? <p className="quiet">{live ? "Clips you make are kept here, in this browser." : "Save your preference to keep a pair here, in this browser."}</p> : (
          <ul>{history.map((x) => (
            <li key={x.id} data-now={ready?.x.id === x.id || undefined}>
              <div><p lang={htmlLang(x.language)}>{x.text}</p><p className={s.small}>A: {describe(x.a.condition, voices, x.language)}. B: {describe(x.b.condition, voices, x.language)}.{isRated(x) && " Rated."}{x.a.source === "fixture" && " This was made with placeholder sounds by an older version, so it can't be played."}</p></div>
              <div className={s.links}>{x.a.source !== "fixture" && <SourceLabel source={x.a.source} />}<TextButton disabled={x.a.source === "fixture"} onClick={() => void open(x)} aria-label={`Open comparison of ${x.scriptId}`}>Open</TextButton><TextButton onClick={() => setRemoving(x)} aria-label={`Delete comparison of ${x.scriptId}`}>Delete</TextButton></div>
            </li>))}</ul>
        )}
      </section>
      <Confirm open={!!removing} title="Delete this comparison?" confirm="Delete comparison" onConfirm={remove} onClose={() => setRemoving(null)}><p>Both clips, their measurements and your ratings will be removed from this browser.</p></Confirm>
    </div>
  );
}
