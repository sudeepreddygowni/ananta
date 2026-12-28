"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FineIcon, Icon } from "@/components/icons";
import { Button, ButtonLink, Confirm, Message } from "@/components/ui";
import { AudioPlayer } from "@/features/lab/AudioPlayer";
import { ReadIn } from "@/features/languages/ReadIn";
import { htmlLang, writtenIn } from "@/features/languages/registry";
import { SCENARIOS } from "@/features/scenarios/data";
import { CallError, FIXTURE } from "@/lib/api";
import { player } from "@/lib/player";
import { audioKey, canHear, sayLine } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { Answer, HardLine } from "@/schemas/prepare";
import { AnswerBox } from "./AnswerBox";
import { FromConversation } from "./FromConversation";
import { pickNotes } from "./notes";
import { Pill, PillLink, Text } from "./parts";
import { choose, chosenOf, nextOpen, ticked } from "./preparation";
import { SIMILAR, startTalk } from "./talk";
import { tell } from "./tell";
import { usePreparation } from "./usePreparation";
import look from "./look.module.css";
import s from "./Rehearse.module.css";

const later = (f: () => HTMLElement | null | undefined, o?: FocusOptions) => requestAnimationFrame(() => f()?.focus(o));
const state = (l: HardLine) => (chosenOf(l) ? "Ready" : l.answers.length ? `${l.answers.length} answer${l.answers.length > 1 ? "s" : ""}` : "Not answered");
const them = (who: string) => who.replace(/^my /i, "Your ").replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export function Rehearse() {
  const { p } = usePreparation(), lines = ticked(p), at = useSearchParams(), asked = at.get("line"), back = at.get("from"), [first] = useState(() => lines[nextOpen(p)]?.id), now = Math.max(0, lines.findIndex((l) => l.id === (asked ?? first))), line = lines[now], moved = useRef(false);
  const go = (to: number) => { const l = lines[to]; if (!l) return; player.stop(); moved.current = true; history.replaceState(null, "", `?line=${l.id}`); };
  // The address changes first and the line after it, so the heading is there only once this runs.
  useEffect(() => { if (moved.current) { moved.current = false; scrollTo(0, 0); document.getElementById("line")?.focus({ preventScroll: true }); } }, [line?.id]);
  if (!line) return <Message title="Pick a line first"><p>Choose what they might say, and it will be here to answer.</p><ButtonLink href={`/prepare/${p.id}`}>Pick lines</ButtonLink></Message>;
  const open = lines.filter((l) => !chosenOf(l)).length;
  return (
    <div className={look.page}>{back && <FromConversation key={back} id={back} onClose={() => history.replaceState(null, "", `?line=${line.id}`)} />}<div className={s.work}>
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

/** Their own whole conversation needs live models. Without them it says what is there instead. */
function Whole() {
  const { p, change, live: { on } } = usePreparation(), router = useRouter(), id = SIMILAR[p.situation.topic], [asking, setAsking] = useState(false), [failed, setFailed] = useState(false), n = ticked(p).length, last = p.sessionIds.at(-1);
  const begin = async () => {
    const { session, root } = startTalk(p); player.stop();
    try { await (await getStore()).createSession(session, root); } catch { setAsking(false); setFailed(true); return; }
    change((q) => ({ ...q, sessionIds: [...q.sessionIds, session.id].slice(-20) })); router.push(`/simulation/${session.id}`);
  };
  if (on) return <div className={s.whole}><p className={look.label}>The whole conversation</p><p className={look.small}>Meet these lines in one go, with a made-up {p.situation.who.replace(/^my /i, "")}.</p>
    <Pill onClick={() => setAsking(true)}><FineIcon name="sessions" />Practise it whole</Pill>{last && <PillLink className={s.lastOne} href={`?from=${last}`}>From the last one</PillLink>}{failed && <p className={look.wrong} role="alert">This browser couldn&apos;t save a new conversation.</p>}
    <Confirm starts open={asking} title="The whole conversation" confirm="Start" onConfirm={() => void begin()} onClose={() => setAsking(false)}><p>About ten minutes, with a made-up character. Your goal, your facts and {n === 1 ? "your line" : `your ${n} lines`} go with you.</p><p>The character brings the lines up when they fit, and reacts to what you say. You can go back to any moment and answer differently.</p></Confirm></div>;
  return <div className={s.whole}><p className={look.label}>The whole conversation</p><p className={look.small}>{id ? "A ready-made one on much the same subject. Somebody answers back, and you can go back and try again. It doesn't know your lines." : "Ready-made ones, on other subjects. Somebody answers back, and you can go back and try again."}</p><PillLink href={id ? `/scenarios/${id}` : "/scenarios"}><FineIcon name="sessions" />{id ? SCENARIOS[id].title : "See them all"}</PillLink></div>;
}

function Said({ line }: { line: HardLine }) {
  const { p, live: { on }, via } = usePreparation(), [bytes, setBytes] = useState<ArrayBuffer | null>(null), [failed, setFailed] = useState<string | null>(null), [means, setMeans] = useState(false);
  const { language } = p.situation, speech = { text: line.text, language, voice: "stable" as const, speaker: p.speaker, delivery: "neutral" as const, settings: {} }, recorded = canHear(speech, FIXTURE), key = audioKey(p.id, speech), id = `${p.id}:${line.id}`, [making, setMaking] = useState(false);
  const load = useCallback(async () => {
    setFailed(null);
    try { setBytes(await sayLine(p.id, { text: line.text, language, voice: "stable", speaker: p.speaker, delivery: "neutral", settings: {} }, FIXTURE)); } catch (e) { setFailed(e instanceof CallError ? e.message : "The recording didn't load. Try again."); }
  }, [p.id, line.text, language, p.speaker]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches a recording, which is free
  useEffect(() => { if (recorded) void load(); return () => player.stop(); }, [recorded, load]);
  // A voice made for this line earlier is kept in this browser, so it is never paid for twice.
  useEffect(() => { let here = true; if (!recorded) void getStore().then((x) => x.getAudio(key)).then((b) => { if (here && b) setBytes(b); }, () => {}); return () => { here = false; }; }, [recorded, key]);
  const say = async () => {
    setMaking(true); setFailed(null);
    try { const made = await sayLine(p.id, speech, via); setBytes(made); void player.play(id, async () => made).catch(() => {}); } catch (e) { setFailed(e instanceof CallError ? tell(e, "hear") : "The voice couldn't be played. Read the line aloud the way they would."); }
    setMaking(false);
  };
  return <>
    <p className={`${look.label} quiet`}>{them(p.situation.who)} might say</p>
    <h2 className={s.said} id="line" tabIndex={-1} lang={htmlLang(language)}>{line.text}</h2>
    {!line.means && on && language !== "en-IN" && <ReadIn key={line.id} text={line.text} from={language} owner={p.id} via={via} style="everyday" usual="en-IN" name="the line" />}
    {line.means && (means ? <p className={s.meaning}>{line.means}</p> : <Text onClick={() => setMeans(true)}>Show in English</Text>)}
    <div className={s.player}>{!recorded && on && !bytes ? <div className={s.say}><Pill data-media="" disabled={making} onClick={() => void say()}>{making ? "Making the voice" : "Hear this line"}</Pill>{failed && <p role="alert">{failed}</p>}</div>
      : !recorded && !bytes ? <p>{line.common ? "This line has no recording yet, so it stays silent. Read it aloud the way they would." : "There's no recording of your own line, so it stays silent. Read it aloud the way they would."}</p>
      : failed ? <p>{failed} <Text onClick={() => void load()}>Try again</Text></p> : <AudioPlayer id={id} bytes={bytes} name="the line" waiting="Loading the recording" />}</div>
    {recorded ? <p className={s.source}>Prerecorded with Sarvam&apos;s Bulbul</p> : bytes && <p className={s.source}>An AI voice, made with Sarvam&apos;s Bulbul. It isn&apos;t theirs.</p>}
  </>;
}

function Answers({ line }: { line: HardLine }) {
  const { change, live: { on } } = usePreparation(), [all, setAll] = useState(false), list = line.answers, last = list.at(-1), chosen = chosenOf(line);
  if (!last) return null;
  const model = list.some((a) => a.source === "live"), rules = list.some((a) => a.source !== "live");
  const other = chosen && chosen !== last ? chosen : list.at(-2), shown = all ? [...list].reverse() : [last, other].filter((a): a is Answer => !!a);
  return (
    <section className={s.kept} aria-labelledby="kept">
      <div className={look.edit}><h2 id="kept" tabIndex={-1}>{list.length > 1 ? "Compare your answers" : "Your answer"}</h2>{list.length > 2 && <Text onClick={() => setAll(!all)}>{all ? "Show two" : `Show all ${list.length}`}</Text>}</div>
      {list.length > 1 && !chosen && <p className={look.small}>Which one would you want to have said? It goes on your card.</p>}
      <div className={s.pair}>{shown.map((a) => <One key={a.id} a={a} line={line} last={a === last && list.length > 1} onChoose={() => { change((q) => choose(q, line.id, a.id)); later(() => document.querySelector<HTMLElement>("#next button, #next a")); }} />)}</div>
      {model && <p className={s.source}>A Sarvam model answered{rules ? ", for some of these," : ""} a few yes or no questions about your answer, and the notes follow from that. They quote you, never score you, and can be wrong. For them, your answer, your facts and the lines you picked go to Sarvam AI.</p>}
      {rules && !(on && list.every((a) => a.source !== "fixture")) && <p className={s.source}>{model ? "The other notes" : "Notes"} come from fixed rules, not from a model. They quote you, and never score you. For them, your answer, your facts and the lines you picked go to Ananta&apos;s own server, which keeps nothing.</p>}
    </section>
  );
}

function One({ a, line, last, onChoose }: { a: Answer; line: HardLine; last: boolean; onChoose: () => void }) {
  const { p, asking, askAgain, why } = usePreparation(), nth = line.answers.indexOf(a) + 1, on = line.chosen === a.id, notes = pickNotes(a.text, a.judgements, p.situation.facts, line.text), quote = notes.worked?.quote ?? null, at = quote ? a.text.indexOf(quote) : -1, id = `a-${a.id}`;
  return (
    <article className={s.one} data-on={on || undefined} aria-labelledby={id}>
      <h3 id={id}>Answer {nth}{a.fromTalk ? ", from the whole conversation" : last ? ", latest" : ""}</h3>
      <blockquote lang={writtenIn(a.text, "en-IN") ? "en" : htmlLang(p.situation.language)}>{at < 0 ? a.text : <>{a.text.slice(0, at)}<mark>{quote}</mark>{a.text.slice(at + quote!.length)}</>}</blockquote>
      {asking.has(a.id) ? <div className={s.notes}><p role="status">Looking at your answer</p></div>
        : a.checked !== "done" ? <div className={s.notes}><p role={a.checked === "failed" ? "status" : undefined}>{a.checked === "failed" ? (why[a.id] ?? "Your answer is saved. The notes didn't come.") : "Your answer is saved. It has no notes yet."}</p><Text onClick={() => askAgain(line.id, a.id)}>Get the notes</Text></div>
        : notes.worked || notes.next ? <dl className={s.notes}>{notes.worked && <div><dt>Worked</dt><dd>{notes.worked.text}</dd></div>}{notes.next && <div><dt>Try</dt><dd>{notes.next.text}{notes.next.fact && ` You have a fact for this: “${notes.next.fact}”`}</dd></div>}</dl>
        : <div className={s.notes}><p>{a.judgements.length || a.source === "live" ? "Nothing to point out here." : "These rules only read English, so there are no notes on this one."}</p></div>}
      {on ? <span className={`${s.on} ${s.pickIt}`}><FineIcon name="check" size={18} />On your card</span> : <Pill className={s.pickIt} onClick={onChoose}>Use this one<span className="sr">: answer {nth}</span></Pill>}
    </article>
  );
}
