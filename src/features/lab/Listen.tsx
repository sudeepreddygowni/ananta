"use client";
import Link from "next/link";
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
import { Pick, pillClass } from "./Controls";
import { labVia } from "./describe";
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
  if (test === null) return <Message title="There is no test here"><p>Tests are kept in the browser that made them. Set one up in Blind listening.</p><ButtonLink href="/lab?tab=listen">Set up a test</ButtonLink></Message>;
  if (test.completedAt) return <Message title="That was the last one"><p>All {test.answers.length} answers are saved in this browser. Now you can see which voice was which.</p><ButtonLink href={`/lab?tab=results&test=${test.id}`}>See the answer key</ButtonLink></Message>;
  if (test.source === "fixture") return <Message title="This test can't be continued"><p>An older version of Ananta made it with placeholder sounds in place of voices. Start a new one to hear real speech.</p><ButtonLink href="/lab?tab=listen">Set up a test</ButtonLink></Message>;
  if (!begun) return (
    <Message title={test.answers.length ? "Pick up where you stopped" : "A short listening test"}>
      <p>You&apos;ll hear {test.scriptIds.length - test.answers.length} short lines, each one twice. Say which version you prefer, then rate each one. Use headphones if you can.</p>
      <p><SourceLabel source={test.source}>{test.source === "live" ? "AI voices" : "Prerecorded AI voices"}</SourceLabel> {test.source === "live" ? "Both versions are made by AI. No person recorded them." : "Both versions were made earlier by a Sarvam speech model. No person recorded them."}</p>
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

type Which = "first" | "second";
/** Each is about the clip, never about the person listening. */
const SCALES = [
  { id: "clarity", name: "clear", ask: (w: Which) => `How clear was the ${w} one?`, low: "Unclear", high: "Clear" },
  { id: "natural", name: "natural", ask: (w: Which) => `How natural did the ${w} one sound?`, low: "Like a machine", high: "Like a person" },
  { id: "words", name: "words", ask: (w: Which) => `Were the words in the ${w} one said correctly?`, low: "Many wrong", high: "All correct" },
  { id: "expressive", name: "expressive", ask: (w: Which) => `How expressive was the ${w} one?`, low: "Flat", high: "Expressive" },
] as const;
const HEARD = [["neutral", "Neutral"], ["warm", "Warm"], ["firm", "Firm"], ["curious", "Curious"], ["hesitant", "Hesitant"], ["unsure", "Can't tell"]] as const;
type Marks = Record<(typeof SCALES)[number]["id"], Record<Which, number | null>>;

function TrialView({ test, trial, onDone, failed }: { test: ListeningTest; trial: ReturnType<typeof trialsOf>[number]; onDone: (r: Reply) => Promise<void>; failed: boolean }) {
  const script = scriptById(trial.scriptId)!;
  const [heard, setHeard] = useState({ first: 0, second: 0 });
  const [preferred, setPreferred] = useState<Reply["preferred"] | null>(null);
  const [marks, setMarks] = useState<Marks>({ clarity: { first: null, second: null }, natural: { first: null, second: null }, words: { first: null, second: null }, expressive: { first: null, second: null } });
  const [sounded, setSounded] = useState<Partial<Record<Which, Reply["heardFirst"]>>>({});
  const [comment, setComment] = useState("");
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
      return (await (await getStore()).getAudio(audioKey(test.id, line))) ?? (await speak(test.id, line, labVia(test.source))).bytes;
    })).then(([x, y]) => matchLoudness(x!, y!)).catch((e) => { pair.current = null; throw e; });
    return pair.current;
  }, [conditions, script, test.id, test.source]);

  const key = (w: "first" | "second") => `${test.id}:${trial.trial}:${w}`;
  const play = (w: "first" | "second") => {
    if (now.key === key(w) && now.status === "playing") { player.pause(); return; }
    setError(null);
    void player.play(key(w), async () => (await clips())[w === "first" ? 0 : 1], { onEnd: () => setHeard((h) => ({ ...h, [w]: h[w] + 1 })) })
      .catch((e) => setError(e instanceof CallError ? e.message : "The clip didn't load. Press play to try again."));
  };
  const both = heard.first > 0 && heard.second > 0, ready = both && preferred && SCALES.every((x) => marks[x.id].first && marks[x.id].second);
  const done = async () => {
    if (!ready || saving) return;
    setSaving(true);
    await onDone({
      preferred, clarityFirst: marks.clarity.first!, claritySecond: marks.clarity.second!, naturalFirst: marks.natural.first!, naturalSecond: marks.natural.second!, wordsFirst: marks.words.first!, wordsSecond: marks.words.second!, expressiveFirst: marks.expressive.first!, expressiveSecond: marks.expressive.second!,
      heardFirst: sounded.first, heardSecond: sounded.second, ...(comment.trim() && { comment: comment.trim() }), replays: heard.first + heard.second - 2,
    });
    setSaving(false);
  };

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <div className={s.top}><p className="data" aria-live="polite">Line {trial.trial + 1} of {test.scriptIds.length}</p><Link href="/lab?tab=listen" prefetch={false} className={`${pillClass} ${s.quit}`}>Leave the test</Link></div>
      <progress className={s.progress} max={test.scriptIds.length} value={test.answers.length} aria-label="Lines answered" />
      <h1 ref={top} tabIndex={-1} className={s.line} lang={htmlLang(script.language)}>{script.text}</h1>
      <div className={s.pair}>
        {(["first", "second"] as const).map((w) => {
          const on = now.key === key(w) && (now.status === "playing" || now.status === "loading"), at = now.key === key(w) && now.duration ? now.time / now.duration : 0;
          return (
            <button key={w} type="button" className={s.clip} data-on={on || undefined} onClick={() => play(w)}>
              <PlayIcon on={on} /><span><span className="sr">{on ? "Pause " : "Play "}</span>{w === "first" ? "First" : "Second"}<span className="sr"> version</span></span><small>{heard[w] ? "Heard" : "Not heard yet"}</small><i style={{ transform: `scaleX(${at})` }} />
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
        {SCALES.flatMap((x) => (["first", "second"] as const).map((w) => (
          <fieldset key={`${x.id}-${w}`} className={s.ask} disabled={!both}>
            <legend>{x.ask(w)}</legend>
            <div className={s.scale}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={`${x.id}-${w}`} checked={marks[x.id][w] === n} onChange={() => setMarks((m) => ({ ...m, [x.id]: { ...m[x.id], [w]: n } }))} aria-label={`${n} of 5${n === 1 ? `, ${x.low.toLowerCase()}` : n === 5 ? `, ${x.high.toLowerCase()}` : ""}`} /><span>{n}</span></label>)}</div>
            <p className={s.ends}><span>{x.low}</span><span>{x.high}</span></p>
          </fieldset>
        )))}
        {(["first", "second"] as const).map((w) => (
          <div key={w} className={s.heard}><span aria-hidden="true">How did the {w} one come across? Optional</span>
            <Pick kind="wide" label={`How did the ${w} one come across? Optional`} disabled={!both} value={sounded[w] ?? ""} shown={HEARD.find(([v]) => v === sounded[w])?.[1] ?? "Choose one"} onChange={(v) => setSounded((x) => ({ ...x, [w]: (v || undefined) as Reply["heardFirst"] }))}><option value="">Choose one</option>{HEARD.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</Pick>
          </div>
        ))}
        <label className={s.comment}><span>Anything else you noticed? Optional</span><textarea rows={2} maxLength={500} disabled={!both} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      </div>
      {failed && <Notice tone="error">That answer couldn&apos;t be saved. Press the button to try again.</Notice>}
      <div className={s.next}><Button onClick={done} disabled={!ready || saving}>{trial.trial + 1 === test.scriptIds.length ? "Finish" : "Next line"}</Button>{!both && <p className="quiet">Listen to both all the way through to answer.</p>}</div>
    </main>
  );
}
