"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, ButtonLink, Message, Notice, PlayIcon, SourceLabel, TextButton } from "@/components/ui";
import { htmlLang, languageName } from "@/features/languages/registry";
import { download } from "@/lib/download";
import { player, usePlayer } from "@/lib/player";
import { getStore } from "@/lib/storage";
import type { Language } from "@/schemas";
import type { BlindCorpus, Device, HeardAs, PairMarks, Stimulus, StudyRun } from "@/schemas/study";
import { answerItem, exportRun, itemsOf, newRun, type Item, type StudyReply } from "./corpus";
import { checkFor, DEVICES, HEARD, PAIR_SCALES, PREFER, SINGLE_SCALES } from "./questionnaire";
import { loadClips, loadCorpus } from "./stimuli";
import s from "./Listen.module.css";

/** The formal listening study. Everyone hears the same clips. This page never loads the answer key. */
export function Study() {
  const query = useSearchParams(), runId = query.get("run"), wanted = query.get("corpus");
  const [state, setState] = useState<{ blind: BlindCorpus; run: StudyRun | null; open: StudyRun[] } | "loading" | "missing" | "failed">("loading");
  useEffect(() => {
    let here = true;
    (async () => {
      const store = await getStore(), runs = await store.listRuns(), run = runId ? (runs.find((r) => r.id === runId) ?? null) : null;
      const blind = runId && !run ? null : await loadCorpus(run?.corpus.id ?? wanted);
      if (here) setState(blind ? { blind, run, open: runs.filter((r) => !r.finishedAt && r.corpus.checksum === blind.checksum) } : "missing");
    })().catch(() => { if (here) setState("failed"); });
    return () => { here = false; player.stop(); };
  }, [runId, wanted]);

  if (state === "loading") return <main id="main" tabIndex={-1} className={s.page} aria-busy="true"><p className="quiet">Opening the study</p></main>;
  if (state === "failed") return <Message title="This browser can't run the study"><p>It has to keep your answers as you go. Leave private browsing, or try another browser.</p><ButtonLink href="/lab">Back to the Voice Lab</ButtonLink></Message>;
  if (state === "missing") return <Message title="There is no study here"><p>Answers are kept in the browser they were given in, and some clips are only on the researcher&apos;s computer.</p><ButtonLink href="/lab/study">Start from the beginning</ButtonLink></Message>;
  const { blind, run, open } = state;
  if (!run) return <Welcome blind={blind} open={open} />;
  if (run.corpus.checksum !== blind.checksum) return <Message title="These clips have changed"><p>Your answers so far were about other clips, so this set can&apos;t be carried on. They are still saved in this browser.</p><ButtonLink href="/lab/study">Start again</ButtonLink></Message>;
  return <Running blind={blind} run={run} onRun={(next) => setState({ blind, run: next, open })} />;
}

function Welcome({ blind, open }: { blind: BlindCorpus; open: StudyRun[] }) {
  const router = useRouter(), offered = blind.checks.map((c) => c.language);
  const [languages, setLanguages] = useState<Language[]>([]), [device, setDevice] = useState<Device | null>(null), [practise, setPractise] = useState<Language | "">("");
  const [purpose, setPurpose] = useState<"study" | "rehearsal" | null>(null), [before, setBefore] = useState<boolean | null>(null), [failed, setFailed] = useState(false);
  const count = languages.length ? itemsOf(blind, languages, 1).length : 0, ready = count > 0 && device && purpose && (purpose === "rehearsal" || before !== null);
  const start = async () => {
    if (!ready) return;
    // A browser driven by a program can never produce a real listener's answers.
    const run = newRun(blind, { device: device!, languages: offered.filter((l) => languages.includes(l)), practise: practise || null }, { synthetic: purpose === "rehearsal" || navigator.webdriver, repeat: before === true });
    try { await (await getStore()).saveRun(run); router.push(`/lab/study?run=${run.id}`); } catch { setFailed(true); }
  };
  const pick = <T,>(name: string, legend: string, options: readonly (readonly [T, string])[], value: T | null, set: (v: T) => void) => (
    <fieldset className={s.choose}><legend>{legend}</legend>{options.map(([v, label]) => <label key={label}><input type="radio" name={name} checked={value === v} onChange={() => set(v)} /><span>{label}</span></label>)}</fieldset>
  );
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <h1 className={s.title}>Listening study</h1>
      <p className={s.intro}>You will hear short lines spoken by AI voices, and say how they sounded to you. First one clip at a time, then in pairs. You won&apos;t be told which voice is which. Two short questions check that you can hear the clips and are reading the questions.</p>
      <ul className={s.terms}>
        <li>Your answers stay in this browser until you save them as a file and hand it over.</li><li>No name, email or recording of you is collected.</li><li>You can stop at any time. If you close the page, you can carry on later.</li>
      </ul>
      <p><SourceLabel source={blind.kind === "sample" ? "recorded" : "live"}>{blind.kind === "sample" ? "Prerecorded AI voices" : "AI voices"}</SourceLabel> Clip set {blind.id}. Everyone hears the same clips.</p>
      {open.map((r) => <Notice key={r.id} action={<ButtonLink kind="secondary" href={`/lab/study?run=${r.id}`}>Carry on</ButtonLink>}>An unfinished study is saved here{r.synthetic ? ", as a rehearsal" : ""}, with {r.answers.length} answered.</Notice>)}
      <fieldset className={s.choose}><legend>Which of these do you understand well?</legend>
        {offered.map((l) => <label key={l}><input type="checkbox" checked={languages.includes(l)} onChange={(e) => setLanguages((x) => (e.target.checked ? [...x, l] : x.filter((y) => y !== l)))} /><span>{languageName(l)}</span></label>)}
      </fieldset>
      {pick("device", "What are you listening on?", DEVICES, device, setDevice)}
      <label className={s.heard}><span>Which language would you practise a hard conversation in? Optional</span>
        <select value={practise} onChange={(e) => setPractise(e.target.value as Language | "")}><option value="">Choose one</option>{offered.map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select></label>
      {pick("purpose", "Why are you here?", [["study", "I'm taking part in the study"], ["rehearsal", "I'm only trying it out"]] as const, purpose, setPurpose)}
      {purpose === "study" && pick("before", "Have you taken part before?", [[false, "No, this is my first time"], [true, "Yes"]] as const, before, setBefore)}
      {purpose === "rehearsal" && <p className="quiet">Your answers will be marked as a rehearsal and never counted.</p>}
      {failed && <Notice tone="error">This browser won&apos;t store answers, so the study can&apos;t start. Leave private browsing and try again.</Notice>}
      <div className={s.next}><Button onClick={() => void start()} disabled={!ready}>I agree, start</Button><p className="quiet" aria-live="polite">{count ? `${count} questions, about ${Math.max(5, Math.round(count * 0.8))} minutes.` : "Choose at least one language."}</p></div>
      <p><Link href="/lab">Back to the Voice Lab</Link></p>
    </main>
  );
}

function Running({ blind, run, onRun }: { blind: BlindCorpus; run: StudyRun; onRun: (r: StudyRun) => void }) {
  const items = useMemo(() => itemsOf(blind, run.about.languages, run.seed), [blind, run.about.languages, run.seed]);
  const [problem, setProblem] = useState<string | null>(null);
  const item = items[run.answers.length];
  if (run.finishedAt || !item) return <Finished run={run} />;
  const save = async (r: StudyReply) => {
    const next = answerItem(run, items, item.id, r);
    try { await (await getStore()).saveRun(next); setProblem(null); onRun(next); }
    catch (e) { setProblem((e as Error).message === "already answered" ? "This question was already answered in another tab. Reload the page to carry on from there." : "That answer couldn't be saved. Press the button to try again."); }
  };
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <p className="data" aria-live="polite">Question {run.answers.length + 1} of {items.length}{run.synthetic ? ". Rehearsal, not counted" : ""}</p>
      <progress className={s.progress} max={items.length} value={run.answers.length} aria-label="Questions answered" />
      <Question key={item.id} blind={blind} item={item} last={run.answers.length + 1 === items.length} onDone={save} problem={problem} />
    </main>
  );
}

function Question({ blind, item, last, onDone, problem }: { blind: BlindCorpus; item: Item; last: boolean; onDone: (r: StudyReply) => Promise<void>; problem: string | null }) {
  const clips = useMemo(() => (item.kind === "pair" ? [item.first, item.second] : item.clip ? [item.clip] : []).map((id) => blind.stimuli.find((x) => x.id === id)!), [blind, item]);
  const [plays, setPlays] = useState<number[]>(() => clips.map(() => 0));
  const [picked, setPicked] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const loaded = useRef<ReturnType<typeof loadClips> | null>(null), loadMs = useRef<number | null>(null), top = useRef<HTMLHeadingElement>(null);
  const now = usePlayer(), heard = plays.every((n) => n > 0);
  useEffect(() => { top.current?.focus(); return () => player.stop(); }, []);

  const names = item.kind === "pair" ? (["first", "second"] as const) : ([null] as const), key = (n: number) => `${item.id}:${n}`;
  const scales = (item.kind === "pair" ? PAIR_SCALES.filter((x) => !x.mixed || clips[0]!.language === "hi-en") : item.kind === "single" ? SINGLE_SCALES : []);
  const play = (n: number) => {
    if (now.key === key(n) && now.status === "playing") { player.pause(); return; }
    setError(null);
    loaded.current ??= loadClips(clips as Stimulus[]).then((x) => { loadMs.current = x.loadMs; return x; }).catch((e) => { loaded.current = null; throw e; });
    void player.play(key(n), async () => (await loaded.current!).clips[n]!, { onEnd: () => setPlays((x) => x.map((v, i) => (i === n ? v + 1 : v))) })
      .catch((e: Error) => setError(e.message === "changed" ? "This clip is not the one that belongs here, so it was not played. Please tell the person running the study." : "The clip didn't load. Press play to try again."));
  };
  const ready = heard && picked !== null && scales.every((x) => names.every((w) => marks[`${x.id}:${w}`]));
  const done = async () => {
    if (!ready || saving) return;
    setSaving(true);
    const common = { plays: plays.reduce((a, b) => a + b, 0), loadMs: loadMs.current, ...(comment.trim() && { comment: comment.trim() }) };
    const of = (w: "first" | "second" | null) => Object.fromEntries(scales.map((x) => [x.id, marks[`${x.id}:${w}`]!]));
    await onDone((item.kind === "pair" ? { ...common, preferred: picked, firstMarks: of("first") as PairMarks, secondMarks: of("second") as PairMarks }
      : item.kind === "single" ? { ...common, heard: picked as HeardAs, ...of(null) } : { ...common, chose: picked }) as StudyReply);
    setSaving(false);
  };
  const ask = item.kind === "pair" ? PREFER : item.kind === "single" ? HEARD : checkFor(item.check, item.language);
  const title = item.kind === "pair" ? clips[0]!.text : item.kind === "single" || item.clip ? "Listen to this clip" : "A quick check";
  return (
    <>
      <h1 ref={top} tabIndex={-1} className={s.line} lang={item.kind === "pair" ? htmlLang(clips[0]!.language) : undefined}>{title}</h1>
      {clips.length > 0 && <div className={s.pair} data-one={clips.length === 1 || undefined}>
        {clips.map((_, n) => {
          const on = now.key === key(n) && (now.status === "playing" || now.status === "loading"), at = now.key === key(n) && now.duration ? now.time / now.duration : 0, name = names[n];
          return (
            <button key={n} type="button" className={s.clip} data-on={on || undefined} onClick={() => play(n)} aria-label={`${on ? "Pause" : "Play"} ${name ? `${name} clip` : "the clip"}`}>
              <PlayIcon on={on} /><span>{name === "first" ? "First" : name === "second" ? "Second" : "Clip"}</span><small>{plays[n] ? "Heard" : "Not heard yet"}</small><i style={{ transform: `scaleX(${at})` }} />
            </button>
          );
        })}
      </div>}
      {error && <Notice tone="error">{error}</Notice>}
      <fieldset className={s.ask} disabled={!heard}>
        <legend>{ask.ask}</legend>
        <div className={s.prefer} data-many={ask.options.length > 3 || undefined}>{ask.options.map(([v, label]) => <label key={v}><input type="radio" name="answer" checked={picked === v} onChange={() => setPicked(v)} /><span>{label}</span></label>)}</div>
      </fieldset>
      {scales.length > 0 && <div className={s.clarity}>
        {scales.flatMap((x) => names.map((w) => { const k = `${x.id}:${w}`; return (
          <fieldset key={k} className={s.ask} disabled={!heard}>
            <legend>{x.ask(w)}</legend>
            <div className={s.scale}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={k} checked={marks[k] === n} onChange={() => setMarks((m) => ({ ...m, [k]: n }))} aria-label={`${n} of 5${n === 1 ? `, ${x.low.toLowerCase()}` : n === 5 ? `, ${x.high.toLowerCase()}` : ""}`} /><span>{n}</span></label>)}</div>
            <p className={s.ends}><span>{x.low}</span><span>{x.high}</span></p>
          </fieldset>
        ); }))}
        <label className={s.comment}><span>Anything else you noticed? Optional</span><textarea rows={2} maxLength={500} disabled={!heard} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      </div>}
      {problem && <Notice tone="error">{problem}</Notice>}
      <div className={s.next}><Button onClick={() => void done()} disabled={!ready || saving}>{last ? "Finish" : "Next"}</Button>
        <p className="quiet">{!heard ? (clips.length > 1 ? "Listen to both clips to the end to answer." : "Listen to the clip to the end to answer.") : !ready ? "Answer every question to go on." : ""}</p></div>
    </>
  );
}

function Finished({ run }: { run: StudyRun }) {
  const router = useRouter(), top = useRef<HTMLHeadingElement>(null), [saved, setSaved] = useState(false);
  useEffect(() => { top.current?.focus(); }, []);
  const save = async () => { download(`ananta-study-${run.listenerId}.json`, JSON.stringify(await exportRun(run), null, 2)); setSaved(true); };
  const remove = async () => { await (await getStore()).deleteRun(run.id); router.push("/lab/study"); };
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <h1 ref={top} tabIndex={-1} className={s.title}>That was the last question. Thank you.</h1>
      <p className={s.intro}>{run.synthetic ? "This was a rehearsal. The file says so, and it is never counted." : "Save your answers as a file and give it to the person running the study. That file is the only copy outside this browser."}</p>
      <p>Your code is <b>{run.listenerId}</b>. It isn&apos;t linked to your name. {run.answers.length} answers.</p>
      <div className={s.next}><Button onClick={() => void save()}>{saved ? "Save the file again" : "Save my answers"}</Button><TextButton onClick={() => void remove()}>{saved ? "Delete them from this browser" : "Delete without saving"}</TextButton></div>
      <p className="quiet">The page doesn&apos;t show which voice was which, so that nobody can tell the next listener.</p>
    </main>
  );
}
