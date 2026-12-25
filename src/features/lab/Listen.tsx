"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, ButtonLink, Message, Notice, PlayIcon, SourceLabel } from "@/components/ui";
import { htmlLang } from "@/features/scenarios/data";
import { CallError } from "@/lib/api";
import { player, usePlayer } from "@/lib/player";
import { audioKey, speak } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import { matchLoudness } from "@/lib/wav";
import type { ListeningTest } from "@/schemas";
import { answerTrial, trialsOf, type Reply } from "./blind";
import { scriptById } from "./scripts";
import s from "./Listen.module.css";

export function Listen() {
  const id = useSearchParams().get("test");
  const [test, setTest] = useState<ListeningTest | null | undefined>(id ? undefined : null);
  const [begun, setBegun] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let live = true; if (id) getStore().then((st) => st.getTest(id)).then((t) => { if (live) setTest(t); }).catch(() => { if (live) setTest(null); }); return () => { live = false; player.stop(); }; }, [id]);

  if (test === undefined) return <main id="main" tabIndex={-1} className={s.page} aria-busy="true"><p className="quiet">Opening the test</p></main>;
  if (test === null) return <Message title="There is no test here"><p>Tests are kept in the browser that made them. Set one up in the Voice Lab.</p><ButtonLink href="/lab?tab=listen">Set up a test</ButtonLink></Message>;
  if (test.completedAt) return <Message title="That was the last one"><p>All {test.answers.length} answers are saved in this browser. Now you can see which voice was which.</p><ButtonLink href={`/lab?tab=results&test=${test.id}`}>See the answer key</ButtonLink></Message>;
  if (!begun) return (
    <Message title={test.answers.length ? "Pick up where you stopped" : "A short listening test"}>
      <p>You&apos;ll hear {test.scriptIds.length - test.answers.length} short lines, each one twice. Say which version you prefer, and how clear each one was. Use headphones if you can.</p>
      <p><SourceLabel>Fixture tones</SourceLabel> This rehearsal plays generated tones, not voices.</p>
      <p>Your answers are saved in this browser with a random code, and never with your name. You can stop at any time by closing the page.</p>
      <Button onClick={() => setBegun(true)}>{test.answers.length ? "Continue" : "I agree, start"}</Button>
    </Message>
  );
  const trial = trialsOf(test)[test.answers.length]!;
  const save = async (r: Reply) => {
    const next = answerTrial(test, trial.trial, r);
    try { await (await getStore()).saveTest(next); setFailed(false); setTest(next); } catch { setFailed(true); }
  };
  return <TrialView key={trial.trial} test={test} trial={trial} onDone={save} failed={failed} />;
}

const CLARITY = ["Unclear", "", "", "", "Clear"];

function TrialView({ test, trial, onDone, failed }: { test: ListeningTest; trial: ReturnType<typeof trialsOf>[number]; onDone: (r: Reply) => Promise<void>; failed: boolean }) {
  const script = scriptById(trial.scriptId)!;
  const [heard, setHeard] = useState({ first: 0, second: 0 });
  const [preferred, setPreferred] = useState<Reply["preferred"] | null>(null);
  const [clarity, setClarity] = useState<{ first: number | null; second: number | null }>({ first: null, second: null });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const now = usePlayer();
  const pair = useRef<Promise<[ArrayBuffer, ArrayBuffer]> | null>(null);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); return () => player.stop(); }, []);

  const conditions = useMemo(() => trial.firstIs === "a" ? [test.a, test.b] : [test.b, test.a], [test, trial]);
  const clips = useCallback(() => {
    pair.current ??= Promise.all(conditions.map(async (c) => {
      const line = { text: script.text, language: script.language, ...c };
      return (await (await getStore()).getAudio(audioKey(test.id, line))) ?? (await speak(test.id, line)).bytes;
    })).then(([x, y]) => matchLoudness(x!, y!)).catch((e) => { pair.current = null; throw e; });
    return pair.current;
  }, [conditions, script, test.id]);

  const key = (w: "first" | "second") => `${test.id}:${trial.trial}:${w}`;
  const play = (w: "first" | "second") => {
    if (now.key === key(w) && now.status === "playing") { player.pause(); return; }
    setError(null);
    void player.play(key(w), async () => (await clips())[w === "first" ? 0 : 1], { onEnd: () => setHeard((h) => ({ ...h, [w]: h[w] + 1 })) })
      .catch((e) => setError(e instanceof CallError ? e.message : "The clip didn't load. Press play to try again."));
  };
  const both = heard.first > 0 && heard.second > 0, ready = both && preferred && clarity.first && clarity.second;
  const done = async () => {
    if (!ready || saving) return;
    setSaving(true);
    await onDone({ preferred, clarityFirst: clarity.first!, claritySecond: clarity.second!, replays: heard.first + heard.second - 2 });
    setSaving(false);
  };

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <p className="data" aria-live="polite">Line {trial.trial + 1} of {test.scriptIds.length}</p>
      <progress className={s.progress} max={test.scriptIds.length} value={test.answers.length} aria-label="Lines answered" />
      <h1 ref={top} tabIndex={-1} className={s.line} lang={htmlLang(script.language)}>{script.text}</h1>
      <div className={s.pair}>
        {(["first", "second"] as const).map((w) => {
          const on = now.key === key(w) && (now.status === "playing" || now.status === "loading"), at = now.key === key(w) && now.duration ? now.time / now.duration : 0;
          return (
            <button key={w} type="button" className={s.clip} data-on={on || undefined} onClick={() => play(w)} aria-label={`${on ? "Pause" : "Play"} ${w} version`}>
              <PlayIcon on={on} /><span>{w === "first" ? "First" : "Second"}</span><small>{heard[w] ? "Heard" : "Not heard yet"}</small><i style={{ transform: `scaleX(${at})` }} />
            </button>
          );
        })}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <fieldset className={s.ask} disabled={!both}>
        <legend>Which version do you prefer?</legend>
        <div className={s.prefer}>{([["first", "First"], ["none", "No difference"], ["second", "Second"]] as const).map(([v, label]) => <label key={v}><input type="radio" name="prefer" checked={preferred === v} onChange={() => setPreferred(v)} /><span>{label}</span></label>)}</div>
      </fieldset>
      <div className={s.clarity}>
        {(["first", "second"] as const).map((w) => (
          <fieldset key={w} className={s.ask} disabled={!both}>
            <legend>How clear was the {w} one?</legend>
            <div className={s.scale}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={`clear-${w}`} checked={clarity[w] === n} onChange={() => setClarity((c) => ({ ...c, [w]: n }))} aria-label={`${n} of 5${CLARITY[n - 1] ? `, ${CLARITY[n - 1]!.toLowerCase()}` : ""}`} /><span>{n}</span></label>)}</div>
            <p className={s.ends}><span>Unclear</span><span>Clear</span></p>
          </fieldset>
        ))}
      </div>
      {failed && <Notice tone="error">That answer couldn&apos;t be saved. Press the button to try again.</Notice>}
      <div className={s.next}><Button onClick={done} disabled={!ready || saving}>{trial.trial + 1 === test.scriptIds.length ? "Finish" : "Next line"}</Button>{!both && <p className="quiet">Listen to both all the way through to answer.</p>}</div>
    </main>
  );
}
