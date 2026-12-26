"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FineIcon, Icon } from "@/components/icons";
import { ButtonLink, Message, Button } from "@/components/ui";
import { AudioPlayer } from "@/features/lab/AudioPlayer";
import { htmlLang, writtenIn } from "@/features/languages/registry";
import { SCENARIOS } from "@/features/scenarios/data";
import { CallError, FIXTURE } from "@/lib/api";
import { player } from "@/lib/player";
import { canHear, sayLine } from "@/lib/speech";
import type { Answer, HardLine } from "@/schemas/prepare";
import { pickNotes } from "./notes";
import { Pill, PillLink, Text } from "./parts";
import { choose, chosenOf, nextOpen, ticked } from "./preparation";
import { SIMILAR } from "./talk";
import { usePreparation } from "./usePreparation";
import look from "./look.module.css";
import s from "./Rehearse.module.css";

const later = (f: () => HTMLElement | null | undefined, o?: FocusOptions) => requestAnimationFrame(() => f()?.focus(o));
const state = (l: HardLine) => (chosenOf(l) ? "Ready" : l.answers.length ? `${l.answers.length} answer${l.answers.length > 1 ? "s" : ""}` : "Not answered");
const them = (who: string) => who.replace(/^my /i, "Your ").replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export function Rehearse() {
  const { p } = usePreparation(), lines = ticked(p), asked = useSearchParams().get("line"), [first] = useState(() => lines[nextOpen(p)]?.id), now = Math.max(0, lines.findIndex((l) => l.id === (asked ?? first))), line = lines[now], moved = useRef(false);
  const go = (to: number) => { const l = lines[to]; if (!l) return; player.stop(); moved.current = true; history.replaceState(null, "", `?line=${l.id}`); };
  // The address changes first and the line after it, so the heading is there only once this runs.
  useEffect(() => { if (moved.current) { moved.current = false; scrollTo(0, 0); document.getElementById("line")?.focus({ preventScroll: true }); } }, [line?.id]);
  if (!line) return <Message title="Pick a line first"><p>Choose what they might say, and it will be here to answer.</p><ButtonLink href={`/prepare/${p.id}`}>Pick lines</ButtonLink></Message>;
  const open = lines.filter((l) => !chosenOf(l)).length;
  return (
    <div className={look.page}><div className={s.work}>
      <aside className={s.list}><p className={look.label}>One line at a time</p>
        <nav className={s.lines} aria-label="Lines">{lines.map((l, i) => <button key={l.id} type="button" className={s.goLine} aria-current={i === now || undefined} onClick={() => go(i)}><span className={s.n}>{chosenOf(l) ? <Icon name="check" /> : i + 1}</span><span><span className={s.words} lang={htmlLang(p.situation.language)}>{l.text}</span><small>{state(l)}</small></span></button>)}</nav>
        <Whole /></aside>
      <section aria-labelledby="line" className={look.enter} key={line.id}>
        <div className={s.phoneline}><button type="button" aria-label="Previous line" disabled={!now} onClick={() => go(now - 1)}><Icon name="arrow" /></button><b>Line {now + 1} of {lines.length}</b><button type="button" aria-label="Next in the list" disabled={now === lines.length - 1} onClick={() => go(now + 1)}><Icon name="arrow" /></button></div>
        <Said line={line} />
        <AnswerBox line={line} />
        <Answers line={line} />
        {chosenOf(line) && <div className={s.next} id="next">{open ? <><Button onClick={() => go(nextOpen(p, now))}>Next line</Button><span className={look.small}>{open} left</span></> : <><ButtonLink href={`/prepare/${p.id}/card`}>See your card</ButtonLink><span className={look.small}>Every line has an answer.</span></>}</div>}
        <div className={s.phonewhole}><Whole /></div>
      </section>
    </div></div>
  );
}

/** Your own whole conversation needs live models, and this version has none. So it says what is there today. */
function Whole() {
  const { p } = usePreparation(), id = SIMILAR[p.situation.topic];
  return <div className={s.whole}><p className={look.label}>The whole conversation</p><p className={look.small}>{id ? "A ready-made one on much the same subject. Somebody answers back, and you can go back and try again. It doesn't know your lines." : "Ready-made ones, on other subjects. Somebody answers back, and you can go back and try again."}</p><PillLink href={id ? `/scenarios/${id}` : "/scenarios"}><FineIcon name="sessions" />{id ? SCENARIOS[id].title : "See them all"}</PillLink></div>;
}

function Said({ line }: { line: HardLine }) {
  const { p } = usePreparation(), [bytes, setBytes] = useState<ArrayBuffer | null>(null), [failed, setFailed] = useState<string | null>(null), [means, setMeans] = useState(false);
  const { language } = p.situation, speech = { text: line.text, language, voice: "stable" as const, speaker: p.speaker, delivery: "neutral" as const, settings: {} }, heard = canHear(speech, FIXTURE);
  const load = useCallback(async () => {
    setFailed(null);
    try { setBytes(await sayLine(p.id, { text: line.text, language, voice: "stable", speaker: p.speaker, delivery: "neutral", settings: {} }, FIXTURE)); } catch (e) { setFailed(e instanceof CallError ? e.message : "The recording didn't load. Try again."); }
  }, [p.id, line.text, language, p.speaker]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches a recording, which is free
  useEffect(() => { if (heard) void load(); return () => player.stop(); }, [heard, load]);
  return <>
    <p className={`${look.label} quiet`}>{them(p.situation.who)} might say</p>
    <h2 className={s.said} id="line" tabIndex={-1} lang={htmlLang(language)}>{line.text}</h2>
    {line.means && (means ? <p className={s.meaning}>{line.means}</p> : <Text onClick={() => setMeans(true)}>Show in English</Text>)}
    <div className={s.player}>{!heard ? <p>{line.common ? "This line has no recording yet, so it stays silent. Read it aloud the way they would." : "There's no recording of your own line, so it stays silent. Read it aloud the way they would."}</p>
      : failed ? <p>{failed} <Text onClick={() => void load()}>Try again</Text></p> : <AudioPlayer id={`${p.id}:${line.id}`} bytes={bytes} name="the line" waiting="Loading the recording" />}</div>
    {heard && <p className={s.source}>Prerecorded with Sarvam&apos;s Bulbul</p>}
  </>;
}

const MAX = 1200, MAX_ANSWERS = 30;
function AnswerBox({ line }: { line: HardLine }) {
  const { p, change, answer } = usePreparation(), [text, setText] = useState(() => (p.draft?.lineId === line.id ? p.draft.text : "")), [facts, setFacts] = useState(false), [wrong, setWrong] = useState(false), field = useRef<HTMLTextAreaElement>(null), latest = useRef(text), full = line.answers.length >= MAX_ANSWERS;
  useEffect(() => { latest.current = text; }, [text]);
  const keep = useCallback(() => { const t = latest.current; change((q) => (t.trim() ? (q.draft?.lineId === line.id && q.draft.text === t ? q : { ...q, draft: { lineId: line.id, text: t } }) : q.draft?.lineId === line.id ? { ...q, draft: null } : q)); }, [change, line.id]);
  useEffect(() => { const t = setTimeout(keep, 400); return () => clearTimeout(t); }, [text, keep]);
  useEffect(() => keep, [keep]); // leaving the line keeps a half-written answer
  const save = () => { const t = latest.current; if (!t.trim() || full) return; if (!answer(line.id, t)) { setWrong(true); return; } latest.current = ""; setText(""); setFacts(false); later(() => document.getElementById("kept"), { preventScroll: true }); requestAnimationFrame(() => document.getElementById("kept")?.scrollIntoView({ block: "center" })); };
  const use = (f: string) => { const t = text.trim(); setText(`${t}${t ? (/[.!?।]$/.test(t) ? " " : ". ") : ""}${f}`.slice(0, MAX)); setFacts(false); later(() => field.current); };
  return (
    <div className={s.answer}><h2 id="yours">{line.answers.length ? "Try again" : "What do you say?"}</h2>
      <form className={s.surface} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <textarea ref={field} aria-labelledby="yours" aria-describedby="how" rows={2} maxLength={MAX} value={text} disabled={full} lang={writtenIn(text, "en-IN") ? "en" : htmlLang(p.situation.language)} placeholder="Say it out loud, then type what you said" onChange={(e) => { setText(e.target.value); setWrong(false); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }} />
        {facts && <div className={s.pop} id="facts">{p.situation.facts.map((f) => <button key={f} type="button" onClick={() => use(f)}>{f}</button>)}</div>}
        <div className={s.row}>{p.situation.facts.length > 0 && <button type="button" className={s.tool} aria-expanded={facts} aria-controls={facts ? "facts" : undefined} onClick={() => setFacts(!facts)}><FineIcon name="research" size={18} />Your facts</button>}<Button type="submit" disabled={!text.trim() || full}>Save answer</Button></div>
      </form>
      {wrong ? <p className={look.wrong} role="alert">Please write it in plain words, without symbols such as &lt; and &gt;.</p> : <p className={`${look.small} ${s.under}`} id="how">{full ? "Thirty answers is the most for one line." : "Speaking your answer needs live AI, which isn't open here."}</p>}
    </div>
  );
}

function Answers({ line }: { line: HardLine }) {
  const { change } = usePreparation(), [all, setAll] = useState(false), list = line.answers, last = list.at(-1), chosen = chosenOf(line);
  if (!last) return null;
  const other = chosen && chosen !== last ? chosen : list.at(-2), shown = all ? [...list].reverse() : [last, other].filter((a): a is Answer => !!a);
  return (
    <section className={s.kept} aria-labelledby="kept">
      <div className={look.edit}><h2 id="kept" tabIndex={-1}>{list.length > 1 ? "Compare your answers" : "Your answer"}</h2>{list.length > 2 && <Text onClick={() => setAll(!all)}>{all ? "Show two" : `Show all ${list.length}`}</Text>}</div>
      {list.length > 1 && !chosen && <p className={look.small}>Which one would you want to have said? It goes on your card.</p>}
      <div className={s.pair}>{shown.map((a) => <One key={a.id} a={a} line={line} last={a === last && list.length > 1} onChoose={() => { change((q) => choose(q, line.id, a.id)); later(() => document.querySelector<HTMLElement>("#next button, #next a")); }} />)}</div>
      <p className={s.source}>Notes come from fixed rules, not from a model. They quote you, and never score you. For them, your answer, your facts and the lines you picked go to Ananta&apos;s own server, which keeps nothing.</p>
    </section>
  );
}

function One({ a, line, last, onChoose }: { a: Answer; line: HardLine; last: boolean; onChoose: () => void }) {
  const { p, asking, askAgain } = usePreparation(), nth = line.answers.indexOf(a) + 1, on = line.chosen === a.id, notes = pickNotes(a.text, a.judgements, p.situation.facts), quote = notes.worked?.quote ?? null, at = quote ? a.text.indexOf(quote) : -1, id = `a-${a.id}`;
  return (
    <article className={s.one} data-on={on || undefined} aria-labelledby={id}>
      <h3 id={id}>Answer {nth}{a.fromTalk ? ", from the whole conversation" : last ? ", latest" : ""}</h3>
      <blockquote lang={writtenIn(a.text, "en-IN") ? "en" : htmlLang(p.situation.language)}>{at < 0 ? a.text : <>{a.text.slice(0, at)}<mark>{quote}</mark>{a.text.slice(at + quote!.length)}</>}</blockquote>
      {asking.has(a.id) ? <div className={s.notes}><p role="status">Looking at your answer</p></div>
        : a.checked !== "done" ? <div className={s.notes}><p role={a.checked === "failed" ? "status" : undefined}>{a.checked === "failed" ? "Your answer is saved. The notes didn't come." : "Your answer is saved. It has no notes yet."}</p><Text onClick={() => askAgain(line.id, a.id)}>Get the notes</Text></div>
        : notes.worked || notes.next ? <dl className={s.notes}>{notes.worked && <div><dt>Worked</dt><dd>{notes.worked.text}</dd></div>}{notes.next && <div><dt>Try</dt><dd>{notes.next.text}</dd></div>}</dl>
        : <div className={s.notes}><p>{a.judgements.length ? "Nothing to point out here." : "These rules only read English, so there are no notes on this one."}</p></div>}
      {on ? <span className={`${s.on} ${s.pickIt}`}><FineIcon name="check" size={18} />On your card</span> : <Pill className={s.pickIt} onClick={onChoose}>Use this one<span className="sr">: answer {nth}</span></Pill>}
    </article>
  );
}
