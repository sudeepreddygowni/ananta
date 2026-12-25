"use client";
import { useCallback, useEffect, useState } from "react";
import { Button, ClipPlayer, Confirm, Notice, TextButton } from "@/components/ui";
import { htmlLang, LANGUAGES } from "@/features/scenarios/data";
import { newId } from "@/features/simulation/session";
import { CallError } from "@/lib/api";
import { download } from "@/lib/download";
import { estimateSpeechCredits } from "@/lib/estimate";
import { hasMarkup } from "@/lib/markup";
import { player, usePlayer } from "@/lib/player";
import { speak } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { Clip, Condition, Experiment, Language } from "@/schemas";
import { csv } from "./blind";
import { scriptById, SCRIPTS } from "./scripts";
import type { Voices } from "./Lab";
import s from "./Lab.module.css";

const DELIVERIES = ["neutral", "warm", "firm"] as const;
export const describe = (c: Condition, voices: Voices | null) => {
  const pace = c.settings.pace;
  return `${voices?.find((v) => v.key === c.voice)?.label ?? c.voice}, ${c.delivery}${pace !== undefined ? `, pace ${pace}` : ""}`;
};

type Props = { voices: Voices; a: Condition; b: Condition; setA: (c: Condition) => void; setB: (c: Condition) => void };

export function Bench({ voices, a, b, setA, setB }: Props) {
  const [scriptId, setScriptId] = useState("EN-1");
  const [text, setText] = useState(SCRIPTS[0]!.text);
  const [language, setLanguage] = useState<Language>("en-IN");
  const [shown, setShown] = useState<Experiment | null>(null);
  const [history, setHistory] = useState<Experiment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Experiment | null>(null);
  const now = usePlayer();

  useEffect(() => { let live = true; getStore().then((st) => st.listExperiments()).then((x) => { if (live) setHistory(x); }).catch(() => { if (live) { setHistory([]); setError("This browser won't store clips, so comparisons can't be saved."); } }); return () => { live = false; }; }, []);

  const same = JSON.stringify(a) === JSON.stringify(b);
  const fresh = shown && shown.text === text.trim() && shown.language === language && JSON.stringify([shown.a.condition, shown.b.condition]) === JSON.stringify([a, b]);
  const line = text.trim();

  const make = async () => {
    if (hasMarkup(line)) { setError("Brackets and tags can't be spoken. Take them out and choose a delivery instead."); return; }
    setBusy(true); setError(null); player.stop();
    const id = newId();
    const clip = async (condition: Condition): Promise<Clip> => {
      const v = await speak(id, { text: line, language, ...condition });
      return { id: newId(), condition, audioKey: v.audioKey, chars: v.chars, latencyMs: v.latencyMs, audioSec: v.audioSec, bytes: v.bytes.byteLength, creditsEstimated: 0, source: v.source };
    };
    try {
      const x: Experiment = { id, createdAt: new Date().toISOString(), scriptId, text: line, language, a: await clip(a), b: await clip(b) };
      await (await getStore()).saveExperiment(x);
      setShown(x); setHistory((h) => [x, ...(h ?? [])]);
    } catch (e) { setError(e instanceof CallError ? e.message : "The clips couldn't be saved in this browser. Delete older comparisons and try again."); }
    setBusy(false);
  };
  const open = (x: Experiment) => { player.stop(); setScriptId(x.scriptId); setText(x.text); setLanguage(x.language); setA(x.a.condition); setB(x.b.condition); setShown(x); window.scrollTo({ top: 0 }); };
  const load = useCallback((x: Experiment, side: "a" | "b") => async () => {
    const saved = await (await getStore()).getAudio(x[side].audioKey);
    return saved ?? (await speak(x.id, { text: x.text, language: x.language, ...x[side].condition })).bytes;
  }, []);
  const remove = async () => { if (!removing) return; player.stop(); await (await getStore()).deleteExperiment(removing.id); setHistory((h) => h?.filter((x) => x.id !== removing.id) ?? null); if (shown?.id === removing.id) setShown(null); setRemoving(null); };

  const active = fresh && shown ? (now.key === `${shown.id}:a` ? "a" : now.key === `${shown.id}:b` ? "b" : null) : null;
  const other = active === "a" ? "b" : "a";
  const swap = () => { if (shown && active) void player.play(`${shown.id}:${other}`, load(shown, other), { from: now.duration ? (now.time / now.duration) * shown[other].audioSec : 0 }); };

  const side = (key: "a" | "b", c: Condition, set: (c: Condition) => void) => {
    const voice = voices.find((v) => v.key === c.voice)!, clip = fresh && shown ? shown[key] : null, name = key.toUpperCase();
    return (
      <section className={s.side} data-side={key} aria-label={`Voice ${name}`}>
        <h2>{name}</h2>
        <label className={s.voice}><span className="sr">Voice {name}</span>
          <select value={c.voice} onChange={(e) => set({ ...c, voice: e.target.value as Condition["voice"], settings: {} })}>{voices.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}</select>
        </label>
        <p className={s.about}>{voice.note}</p>
        <fieldset className={s.delivery}><legend>Intended delivery</legend>
          {DELIVERIES.map((d) => <label key={d}><input type="radio" name={`delivery-${key}`} checked={c.delivery === d} onChange={() => set({ ...c, delivery: d })} /><span>{d}</span></label>)}
        </fieldset>
        <div className={s.controls}>
          {voice.controls.map((k) => {
            const v = Number(c.settings[k.id] ?? k.default);
            return <label key={k.id}><span>{k.label} <b className="data">{v.toFixed(2)}</b></span><input type="range" min={k.min} max={k.max} step={k.step} value={v} aria-valuetext={`${v}`} onChange={(e) => { const n = Number(e.target.value), settings = { ...c.settings, [k.id]: n }; if (n === k.default) delete settings[k.id]; set({ ...c, settings }); }} /></label>;
          })}
        </div>
        <div className={s.player}>
          {clip && shown ? <ClipPlayer id={`${shown.id}:${key}`} audioKey={clip.audioKey} load={load(shown, key)} label={`voice ${name}`} onError={() => setError(`Clip ${name} didn't load. Make the clips again.`)} /> : <p className="quiet">{busy ? "Making the clip" : shown ? "Something changed. Make the clips again to hear it." : "No clip yet."}</p>}
        </div>
      </section>
    );
  };

  const rows = (x: Experiment): [string, string, string][] => {
    const f = (g: (c: Clip) => string): [string, string] => [g(x.a), g(x.b)];
    const live = (c: Clip) => { const v = estimateSpeechCredits(c.chars, c.condition.voice); return v === null ? "Price not known" : `₹${v.toFixed(2)}`; };
    return [["Clip length", ...f((c) => `${c.audioSec.toFixed(2)} s`)], ["Characters per second", ...f((c) => (c.chars / c.audioSec).toFixed(1))], ["Wait for the clip", ...f((c) => `${c.latencyMs} ms`)], ["Size", ...f((c) => `${Math.round(c.bytes / 1024)} KB`)], ["Spent", ...f(() => "₹0")], ["Would cost live, at list price", ...f(live)]];
  };
  const exportAll = (x: Experiment) => download(`ananta-comparison-${x.scriptId}.json`, JSON.stringify({ format: "ananta.comparison", version: 1, exportedAt: new Date().toISOString(), notice: "Fixture tones, not real voices. Timings describe this browser and a mock server.", experiment: x }, null, 2));
  const exportCsv = (x: Experiment) => download(`ananta-comparison-${x.scriptId}.csv`, csv([["experiment", "script", "side", "voice", "delivery", "settings", "chars", "audio_sec", "latency_ms", "bytes", "credits", "source"], ...(["a", "b"] as const).map((k) => [x.id, x.scriptId, k, x[k].condition.voice, x[k].condition.delivery, JSON.stringify(x[k].condition.settings), x[k].chars, x[k].audioSec, x[k].latencyMs, x[k].bytes, x[k].creditsEstimated, x[k].source])]), "text/csv");

  return (
    <>
      <section className={s.script} aria-label="Script">
        <div className={s.pick}>
          <label><span className="sr">Script</span>
            <select value={scriptId} onChange={(e) => { const x = scriptById(e.target.value); setScriptId(e.target.value); if (x) { setText(x.text); setLanguage(x.language); } }}>
              {SCRIPTS.map((x) => <option key={x.id} value={x.id}>{x.id}: {x.tests}</option>)}<option value="own">My own line</option>
            </select>
          </label>
          <label><span className="sr">Language</span><select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
          <span className="data quiet">{line.length} / 400</span>
        </div>
        <label className="sr" htmlFor="line">The line both voices say</label>
        <textarea id="line" rows={2} maxLength={400} value={text} lang={htmlLang(language)} onChange={(e) => { setText(e.target.value); setScriptId("own"); }} />
        {scriptById(scriptId)?.draft && <p className={s.small}>Draft wording. A fluent speaker still has to check this line.</p>}
      </section>

      <div className={s.sides}>{side("a", a, setA)}{side("b", b, setB)}</div>
      <div className={s.make}>
        <Button onClick={make} disabled={busy || !line || !!fresh}>{busy ? "Making clips" : "Make both clips"}</Button>
        {active && <Button kind="secondary" onClick={swap}>Switch to {other.toUpperCase()} at this point</Button>}
        {same && <p className="quiet">A and B are the same. Change one thing to compare.</p>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}

      {fresh && shown && (
        <section className={s.measure} aria-labelledby="measured">
          <h2 id="measured">Measured</h2>
          <table><thead><tr><td /><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody>{rows(shown).map(([k, x, y]) => <tr key={k}><th scope="row">{k}</th><td>{x}</td><td>{y}</td></tr>)}</tbody></table>
          <p className={s.small}>List price for Bulbul is ₹2 per 1,000 characters, checked on 25 December 2026.</p>
          <div className={s.actions}><TextButton onClick={() => exportAll(shown)}>Export JSON</TextButton><TextButton onClick={() => exportCsv(shown)}>Export CSV</TextButton></div>
        </section>
      )}

      <section className={s.history} aria-labelledby="history">
        <h2 id="history">Earlier comparisons</h2>
        {history === null ? <p className="quiet">Looking in this browser</p> : history.length === 0 ? <p className="quiet">Clips you make are saved here, in this browser.</p> : (
          <ul>{history.map((x) => (
            <li key={x.id} data-now={shown?.id === x.id || undefined}>
              <div><p lang={htmlLang(x.language)}>{x.text}</p><p className={s.small}>A: {describe(x.a.condition, voices)}. B: {describe(x.b.condition, voices)}.</p></div>
              <div className={s.actions}><TextButton onClick={() => open(x)} aria-label={`Open comparison of ${x.scriptId}`}>Open</TextButton><TextButton onClick={() => setRemoving(x)} aria-label={`Delete comparison of ${x.scriptId}`}>Delete</TextButton></div>
            </li>))}</ul>
        )}
      </section>
      <Confirm open={!!removing} title="Delete this comparison?" confirm="Delete comparison" onConfirm={remove} onClose={() => setRemoving(null)}><p>Both clips and their measurements will be removed from this browser.</p></Confirm>
    </>
  );
}
