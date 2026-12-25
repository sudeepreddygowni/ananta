"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ButtonLink, Message, Notice, SourceLabel, TextButton } from "@/components/ui";
import { htmlLang, languageName } from "@/features/languages/registry";
import type { Language } from "@/schemas";
import { ReviewSheet, type Defect, type Reader, type ReviewChange, type ReviewLine, type ReviewMarks, type ReviewPart } from "@/schemas/review";
import { ClipButtons, Choice, PLACES, Scale, useClips } from "./Clips";
import { PREFER } from "./questionnaire";
import { DEFECTS, REVIEW_SCALES } from "./review";
import l from "./Listen.module.css";
import s from "./OwnerReview.module.css";

type Send = (c: ReviewChange) => Promise<boolean>;
type Props = { sheet: ReviewSheet; send: Send; problem: string | null };
const READERS: readonly (readonly [Reader, string])[] = [["me", "I did, and I'm fluent"], ["someone", "A fluent person I asked"], ["nobody", "Nobody fluent yet"]];

/** The owner's private look at the pilot. The page is never told which model made a clip or a list of questions. */
export function OwnerReviewPage() {
  const part = useSearchParams().get("part"), [sheet, setSheet] = useState<ReviewSheet | "loading" | "missing">("loading"), [problem, setProblem] = useState<string | null>(null);
  const ask = async (init?: RequestInit) => {
    const res = await fetch("/api/review", init), body: unknown = await res.json();
    if (!res.ok) throw new Error((body as { error?: { message?: string } }).error?.message);
    return ReviewSheet.parse(body);
  };
  useEffect(() => { let here = true; ask().then((x) => { if (here) setSheet(x); }, (e: Error) => { if (here) { setProblem(e.message); setSheet("missing"); } }); return () => { here = false; }; }, []);
  const send: Send = async (c) => {
    try { setSheet(await ask({ method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(c) })); setProblem(null); return true; }
    catch (e) { setProblem(e instanceof TypeError ? "That wasn't saved, because the app on this computer isn't answering. Start it again, then try once more." : (e as Error).message || "That wasn't saved. Try again."); return false; }
  };
  if (sheet === "loading") return <main id="main" tabIndex={-1} className={l.page} aria-busy="true"><p className="quiet">Opening the review</p></main>;
  if (sheet === "missing") return <Message title="There is no review here"><p>{problem ?? "The private recordings are only on the owner's computer."}</p><ButtonLink href="/lab">Back to the Voice Lab</ButtonLink></Message>;
  const props = { sheet, send, problem };
  return part === "voices" ? <Voices {...props} /> : part === "plans" ? <Plans {...props} /> : part === "scripts" ? <Scripts {...props} /> : <Overview sheet={sheet} />;
}

const approved = (sheet: ReviewSheet, x: ReviewLine) => sheet.review.scripts.answers.find((a) => a.scriptId === x.scriptId && a.text === x.text) ?? null;

function Overview({ sheet }: { sheet: ReviewSheet }) {
  const { voices, plans } = sheet.review, need = sheet.lines.filter((x) => x.needed), right = need.filter((x) => approved(sheet, x)?.verdict === "right").length;
  const read = [...new Set(need.map((x) => x.language))].every((x) => ["me", "someone"].includes(sheet.review.scripts.readers[x] ?? "")), done = voices.submittedAt && plans.submittedAt && right === need.length && read;
  const row = (part: string, title: string, text: string, state: string, last: boolean) => <li key={part}><div><h2>{title}</h2><p>{text}</p></div><p className="data">{state}</p><ButtonLink kind={last ? "secondary" : "primary"} href={`/lab/review?part=${part}`}>{last ? "Look again" : "Open"}</ButtonLink></li>;
  const blind = (x: { answers: unknown[]; submittedAt: string | null }, of: number) => (x.submittedAt ? "Handed in" : `${x.answers.length} of ${of} answered`);
  return (
    <main id="main" tabIndex={-1} className={l.page}>
      <h1 className={l.title}>Private review</h1>
      <p className={l.intro}>Three parts, in any order. Your answers are saved on this computer after each one, so you can stop and come back. Nothing here is sent anywhere or uses credits.</p>
      <ol className={s.parts}>
        {row("voices", "Recordings", `${sheet.pairs.length} lines, each spoken by two voices. Rate both, then say which you prefer. Use headphones.`, blind(voices, sheet.pairs.length), Boolean(voices.submittedAt))}
        {row("plans", "Interview questions", `Two sets of questions for each of ${sheet.plans.length} invented people. Choose the set you would rather practise with.`, blind(plans, sheet.plans.length), Boolean(plans.submittedAt))}
        {row("scripts", "Scripts", "Hindi, mixed and Telugu lines. Approve each one as written, or say what should change.", `${right} of ${need.length} needed lines approved`, right === need.length && read)}
      </ol>
      <p>{done ? "All three parts are done. Say so in the chat, and the answers can be opened." : "You won't be told which model is which, here or in the chat, until both blind parts are handed in."}</p>
      <p><Link href="/lab">Back to the Voice Lab</Link></p>
    </main>
  );
}

/** One question at a time, then a last screen that hands the part in. */
function Steps({ title, part, ids, answered, sheet, send, problem, children }: Props & { title: string; part: ReviewPart; ids: string[]; answered: (id: string) => boolean; children: (id: string, next: () => void) => ReactNode }) {
  const [at, setAt] = useState(() => { const n = ids.findIndex((id) => !answered(id)); return n < 0 ? ids.length : n; }), handed = Boolean(sheet.review[part].submittedAt), all = ids.every(answered), top = useRef<HTMLParagraphElement>(null), before = useRef(at);
  useEffect(() => { if (before.current === at) return; before.current = at; window.scrollTo({ top: 0 }); top.current?.focus({ preventScroll: true }); }, [at]);
  return (
    <main id="main" tabIndex={-1} className={l.page}>
      <nav className={s.back} aria-label="Review"><Link href="/lab/review">Private review</Link></nav>
      {handed ? <><h1 className={l.title}>{title}: handed in</h1><p className={l.intro}>These answers are final. Which model was which stays hidden until both blind parts are handed in.</p><ButtonLink href="/lab/review">Back to the review</ButtonLink></> : <>
        <p ref={top} tabIndex={-1} className={`data ${s.count}`} aria-live="polite">{title}. {at < ids.length ? `${at + 1} of ${ids.length}` : "Check and hand in"}</p>
        <progress className={l.progress} max={ids.length} value={ids.filter(answered).length} aria-label="Questions answered" />
        {at < ids.length ? children(ids[at]!, () => setAt(at + 1)) : <>
          <h1 className={l.title}>{all ? "Hand these answers in?" : "Some questions are still open"}</h1>
          <p className={l.intro}>{all ? "You can still go back and change an answer. After you hand them in, they are final." : "Go back and answer them first."}</p>
          <Button className={s.hand} disabled={!all} onClick={() => void send({ do: "submit", part })}>Hand in</Button>
        </>}
        {problem && <Notice tone="error">{problem}</Notice>}
        {at > 0 && <TextButton className={s.prev} onClick={() => setAt(at - 1)}>Go back one</TextButton>}
      </>}
    </main>
  );
}

function Voices(p: Props) {
  const { pairs, review } = p.sheet;
  return <Steps {...p} title="Recordings" part="voices" ids={pairs.map((x) => x.scriptId)} answered={(id) => review.voices.answers.some((a) => a.scriptId === id)}>{(id, next) => <Voice key={id} {...p} id={id} next={next} />}</Steps>;
}

type Draft = Omit<ReviewMarks, "natural" | "words" | "clarity" | "expressive"> & Partial<Pick<ReviewMarks, "natural" | "words" | "clarity" | "expressive">> & { clean: boolean };
function Voice({ sheet, send, id, next }: Props & { id: string; next: () => void }) {
  const pair = sheet.pairs.find((x) => x.scriptId === id)!, old = sheet.review.voices.answers.find((a) => a.scriptId === id), set = useClips(id, [pair.first, pair.second]);
  const [marks, setMarks] = useState<Draft[]>(() => [old?.firstMarks, old?.secondMarks].map((m) => (m ? { ...m, clean: !m.defects.length } : { defects: [], note: "", clean: false })));
  const [prefer, setPrefer] = useState<"first" | "second" | "none" | null>(old?.preferred ?? null), [unsure, setUnsure] = useState(old?.firstMarks.words === null), [saving, setSaving] = useState(false);
  const heard = set.heard || Boolean(old), change = (n: number, x: Partial<Draft>) => setMarks((all) => all.map((m, i) => (i === n ? { ...m, ...x } : m)));
  const ready = heard && prefer !== null && marks.every((m) => REVIEW_SCALES.every((q) => m[q.id] || (q.id === "words" && unsure)) && (m.clean || m.defects.length > 0));
  const save = async () => {
    if (!ready) return;
    const of = (m: Draft): ReviewMarks => ({ natural: m.natural!, words: unsure ? null : m.words!, clarity: m.clarity!, expressive: m.expressive!, defects: m.defects, note: m.note });
    setSaving(true); const ok = await send({ do: "voice", scriptId: id, preferred: prefer!, firstMarks: of(marks[0]!), secondMarks: of(marks[1]!) }); setSaving(false);
    if (ok) next();
  };
  return (
    <>
      <h1 className={l.line} lang={htmlLang(pair.language)}>{pair.text}</h1>
      <p><SourceLabel source="live">AI voices</SourceLabel> {languageName(pair.language)}. Both clips say these words, at the same loudness.</p>
      <ClipButtons set={set} />
      <div className={l.clarity}>
        {REVIEW_SCALES.map((q) => PLACES.map((w, n) => <Scale key={`${q.id}:${w}`} name={`${q.id}:${w}`} ask={q.ask(w)} low={q.low} high={q.high} value={marks[n]![q.id]} disabled={!heard || (q.id === "words" && unsure)} onPick={(v) => change(n, { [q.id]: v })} />))}
      </div>
      <label className={s.tick}><input type="checkbox" checked={unsure} disabled={!heard} onChange={(e) => setUnsure(e.target.checked)} /><span>I don&apos;t know this language well enough to judge the words</span></label>
      <div className={l.clarity}>
        {PLACES.map((w, n) => { const m = marks[n]!; return (
          <fieldset key={w} className={s.faults} disabled={!heard}>
            <legend>Did you hear a fault in the {w} clip?</legend>
            <label className={s.tick}><input type="checkbox" checked={m.clean} onChange={(e) => change(n, { clean: e.target.checked, ...(e.target.checked && { defects: [] }) })} /><span>No fault</span></label>
            {DEFECTS.map(([d, label]) => <label key={d} className={s.tick}><input type="checkbox" checked={m.defects.includes(d)} onChange={(e) => change(n, { clean: false, defects: e.target.checked ? [...m.defects, d] : m.defects.filter((x: Defect) => x !== d) })} /><span>{label}</span></label>)}
            <label className={l.comment}><span>What and where? Optional</span><textarea rows={2} maxLength={500} value={m.note} onChange={(e) => change(n, { note: e.target.value })} /></label>
          </fieldset>
        ); })}
      </div>
      <Choice name="prefer" ask={PREFER.ask} options={PREFER.options} value={prefer} disabled={!heard} onPick={setPrefer} />
      <div className={l.next}><Button onClick={() => void save()} disabled={!ready || saving}>Save and go on</Button><p className="quiet">{!heard ? "Listen to both clips to the end to answer." : !ready ? "Answer every question to go on. For faults, tick at least one box for each clip." : ""}</p></div>
    </>
  );
}

function Plans(p: Props) {
  const { plans, review } = p.sheet;
  return <Steps {...p} title="Interview questions" part="plans" ids={plans.map((x) => x.person)} answered={(id) => review.plans.answers.some((a) => a.person === id)}>{(id, next) => <Plan key={id} {...p} id={id} next={next} />}</Steps>;
}
const PERSON: Record<string, string> = { support: "A support engineer who wants to be a data analyst", student: "A history student who wants a museum internship", nurse: "A ward nurse who wants to be a ward manager" };
function Plan({ sheet, send, id, next }: Props & { id: string; next: () => void }) {
  const plan = sheet.plans.find((x) => x.person === id)!, old = sheet.review.plans.answers.find((a) => a.person === id), [chose, setChose] = useState<"A" | "B" | null>(old?.chose ?? null), [why, setWhy] = useState(old?.why ?? ""), [saving, setSaving] = useState(false);
  const save = async () => { if (!chose) return; setSaving(true); const ok = await send({ do: "plan", person: id, chose, why }); setSaving(false); if (ok) next(); };
  return (
    <>
      <h1 className={l.title}>{PERSON[id] ?? id}</h1>
      <p className="quiet">This person is invented. Both sets were written from exactly these details.</p>
      <div className={s.brief}><section><h2>What they said about themselves</h2><ul>{plan.details.map((d) => <li key={d}>{d}</li>)}</ul></section><section><h2>The job</h2><p>{plan.job}</p></section></div>
      <div className={s.sets}>{(["A", "B"] as const).map((side) => <section key={side} aria-label={`Set ${side}`}><h2>Set {side}</h2><ol>{plan[side].map((q) => <li key={q}>{q}</li>)}</ol></section>)}</div>
      <Choice name="set" ask="Which questions would you rather be asked, to practise for this job?" options={[["A", "Set A"], ["B", "Set B"]]} value={chose} onPick={setChose} />
      <label className={l.comment}><span>Why? Optional</span><textarea rows={2} maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} /></label>
      <div className={l.next}><Button onClick={() => void save()} disabled={!chose || saving}>Save and go on</Button></div>
    </>
  );
}

function Scripts({ sheet, send, problem }: Props) {
  const languages = [...new Set(sheet.lines.map((x) => x.language))];
  return (
    <main id="main" tabIndex={-1} className={l.page}>
      <nav className={s.back} aria-label="Review"><Link href="/lab/review">Private review</Link></nav>
      <h1 className={l.title}>Scripts</h1>
      <p className={l.intro}>An AI model wrote these lines and the notes under them. No fluent person has read them yet, and the notes are not a check. Someone who reads the language well should decide.</p>
      {problem && <Notice tone="error">{problem}</Notice>}
      {languages.map((x) => <Group key={x} language={x} lines={sheet.lines.filter((y) => y.language === x)} sheet={sheet} send={send} />)}
      <div className={l.next}><ButtonLink href="/lab/review">Back to the review</ButtonLink></div>
    </main>
  );
}

function Group({ language, lines, sheet, send }: { language: Language; lines: ReviewLine[]; sheet: ReviewSheet; send: Send }) {
  const needed = lines.some((x) => x.needed), [who, setWho] = useState<Reader | null>(sheet.review.scripts.readers[language] ?? null);
  // Shown at once, and put back if it could not be saved.
  const pick = async (next: Reader) => { const old = who; setWho(next); if (!(await send({ do: "reader", language, who: next }))) setWho(old); };
  return (
    <section className={s.group} aria-label={languageName(language)}>
      <h2>{languageName(language)}</h2>
      <p className="quiet">{needed ? "Every line here must be approved before the other recordings are made." : "These are not in the next set of recordings, so they can wait."}</p>
      <Choice name={`reader:${language}`} ask="Who read these lines?" options={READERS} value={who} onPick={(x) => void pick(x)} />
      {lines.map((x) => <Line key={x.scriptId} line={x} sheet={sheet} send={send} />)}
    </section>
  );
}

function Line({ line, sheet, send }: { line: ReviewLine; sheet: ReviewSheet; send: Send }) {
  const saved = approved(sheet, line), [editing, setEditing] = useState(false), [suggested, setSuggested] = useState(saved?.suggested || line.text), [note, setNote] = useState(saved?.note ?? ""), lang = htmlLang(line.language);
  const say = async (verdict: "right" | "change") => { if (await send({ do: "line", scriptId: line.scriptId, text: line.text, verdict, note, suggested: verdict === "change" && suggested.trim() !== line.text ? suggested : "" })) setEditing(false); };
  return (
    <article className={s.script} aria-label={line.scriptId} data-state={saved?.verdict}>
      <p className="data">{line.scriptId}. {saved ? (saved.verdict === "right" ? "Approved" : "Change asked for") : "Not read yet"}</p>
      <p className={s.text} lang={lang}>{line.text}</p>
      <dl><dt>Means</dt><dd>{line.means}</dd><dt>Delivery</dt><dd>{line.delivery}</dd><dt>Listen for</dt><dd><ul>{line.listenFor.map((w) => <li key={w.word}><b lang={lang}>{w.word}</b>: {w.why}</li>)}</ul></dd>
        <dt>Doubts</dt><dd><ul>{line.doubts.map((d) => <li key={d.what}>{d.what}{d.instead && <> Another way: <span lang={lang}>{d.instead}</span></>}</li>)}</ul></dd></dl>
      {line.recorded && line.needed && <p className="quiet">The pilot already recorded these words. New words need two more recordings and a new approval.</p>}
      {saved?.verdict === "change" && !editing && <p>You asked for: <span lang={lang}>{saved.suggested || saved.note}</span></p>}
      {editing && <div className={s.edit}>
        <label className={l.comment}><span>How should it be written?</span><textarea rows={3} maxLength={400} lang={lang} value={suggested} onChange={(e) => setSuggested(e.target.value)} /></label>
        <label className={l.comment}><span>Why? Optional</span><textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      </div>}
      <div className={s.actions}>{editing ? <><Button onClick={() => void say("change")} disabled={suggested.trim() === line.text && !note.trim()}>Ask for this change</Button><TextButton onClick={() => setEditing(false)}>Cancel</TextButton></>
        : <><Button kind={saved?.verdict === "right" ? "secondary" : "primary"} disabled={saved?.verdict === "right"} onClick={() => void say("right")}>{saved?.verdict === "right" ? "Approved" : "Approve as written"}</Button><TextButton onClick={() => setEditing(true)}>Ask for a change</TextButton></>}</div>
    </article>
  );
}
