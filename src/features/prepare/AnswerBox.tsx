"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Decor } from "@/components/Decor";
import { FineIcon, Icon } from "@/components/icons";
import { Button, Notice, PlayButton, SourceLabel } from "@/components/ui";
import { Help } from "@/features/assist/Help";
import { placeholders } from "@/features/assist/placeholders";
import { htmlLang, LANGUAGE_CODES, languageName, writtenIn } from "@/features/languages/registry";
import { translateLine } from "@/features/languages/translate";
import { initialState } from "@/features/simulation/engine/reducer";
import { useRecorder } from "@/features/simulation/useRecorder";
import { askTranscript, askTranslation, CallError } from "@/lib/api";
import { PROBLEMS } from "@/lib/recorder";
import { getStore } from "@/lib/storage";
import type { Language } from "@/schemas";
import type { HardLine } from "@/schemas/prepare";
import { Pill, Text } from "./parts";
import { startTalk } from "./talk";
import { tell } from "./tell";
import { usePreparation } from "./usePreparation";
import look from "./look.module.css";
import s from "./Rehearse.module.css";

const later = (f: () => HTMLElement | null | undefined, o?: FocusOptions) => requestAnimationFrame(() => f()?.focus(o));
const MAX = 1200, MAX_ANSWERS = 30, whySpeak = (e: CallError) => tell(e, "speak");

/** Where an answer is written, or spoken and then checked. Nothing is saved until they press Save. */
export function AnswerBox({ line }: { line: HardLine }) {
  const { p, change, answer, live: { on }, via } = usePreparation(), theirs = p.situation.language, [text, setText] = useState(() => (p.draft?.lineId === line.id ? p.draft.text : "")), [open, setOpen] = useState<"facts" | "help" | null>(null), [wrong, setWrong] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null), latest = useRef(text), full = line.answers.length >= MAX_ANSWERS, [mine, setMine] = useState<Language>(theirs), [explain, setExplain] = useState<Language>("en-IN");
  /** The recording these words came from. It stays in memory, so they can hear themselves until they save. */ const [heard, setHeard] = useState<{ id: string; bytes: ArrayBuffer } | null>(null);
  /** Set when the words began as a suggestion, with the facts it left open. */ const [from, setFrom] = useState<{ gaps: string[] } | null>(null);
  useEffect(() => { latest.current = text; }, [text]);
  const keep = useCallback(() => { const t = latest.current; change((q) => (t.trim() ? (q.draft?.lineId === line.id && q.draft.text === t ? q : { ...q, draft: { lineId: line.id, text: t } }) : q.draft?.lineId === line.id ? { ...q, draft: null } : q)); }, [change, line.id]);
  useEffect(() => { const t = setTimeout(keep, 400); return () => clearTimeout(t); }, [text, keep]);
  useEffect(() => keep, [keep]); // leaving the line keeps a half-written answer

  const read = useCallback(async (wav: ArrayBuffer) => {
    const got = await askTranscript(wav, { scenarioId: "own", language: mine, topics: [], turn: 0 }, via), words = got.text.trim();
    if (!words) return PROBLEMS.silent;
    // Speaking again replaces what was spoken. What was typed before stays in front of it.
    setText((t) => (heard || !t.trim() ? words : `${t.trim()} ${words}`).slice(0, MAX)); setFrom(null); setHeard({ id: `mine-${crypto.randomUUID()}`, bytes: wav }); later(() => field.current);
    return null;
  }, [mine, via, heard]);
  const { status, problem, unread, meter, start, stop, cancel, again, left, clock } = useRecorder(read, whySpeak), busy = status !== "idle";
  const speak = async () => { setOpen(null); if (!(await start())) field.current?.focus(); };
  const helper = useMemo(() => ({ ...startTalk(p).session, id: p.id, inputLanguage: mine, explanationLanguage: explain }), [p, mine, explain]);

  const save = () => {
    const t = latest.current; if (!t.trim() || full || busy) return;
    if (from && placeholders(t).some((x) => from.gaps.includes(x))) { setWrong("Fill in the parts in [brackets] first. Only you know them."); field.current?.focus(); return; }
    if (!answer(line.id, t, { input: heard ? "voice" : "text", helped: !!from })) { setWrong("Please write it in plain words, without symbols such as < and >."); return; }
    latest.current = ""; setText(""); setOpen(null); setHeard(null); setFrom(null); later(() => document.getElementById("kept"), { preventScroll: true }); requestAnimationFrame(() => document.getElementById("kept")?.scrollIntoView({ block: "center" }));
  };
  const put = (t: string, gaps: string[] | null) => { setText(t.slice(0, MAX)); setHeard(null); setFrom(gaps && { gaps }); setWrong(null); later(() => field.current); };
  const use = (f: string) => { const t = text.trim(); setText(`${t}${t ? (/[.!?।]$/.test(t) ? " " : ". ") : ""}${f}`.slice(0, MAX)); setOpen(null); later(() => field.current); };
  const edit = (t: string) => { setText(t); setWrong(null); if (!t.trim()) { setHeard(null); setFrom(null); } };
  const facts = open === "facts", helping = open === "help" && on;
  return (
    <div className={s.answer}><h2 id="yours">{line.answers.length ? "Try again" : "What do you say?"}</h2>
      {on && !full && <SayFirst line={line} onUse={(t) => put(t, null)} />}
      {helping && <div className={s.help}><Help session={helper} state={initialState("own")} previousLine={line.text} draft={text} onUse={put} onExplain={setExplain} /></div>}
      <form className={s.surface} data-voice={status} onSubmit={(e) => { e.preventDefault(); save(); }}>
        {status === "recording" ? <>
          <Decor><canvas ref={meter} className={s.meter} /></Decor>
          <div className={s.row}><button type="button" className={`${s.tool} ${s.stop}`} aria-label="Stop recording" autoFocus onClick={() => void stop()}><Icon name="stop" />Stop</button><span className={s.clock} role="timer" aria-live={left <= 8 ? "polite" : "off"}>{clock}</span><Text onClick={cancel}>Cancel</Text></div>
        </> : <>
          <textarea ref={field} aria-labelledby="yours" aria-describedby="how" rows={2} maxLength={MAX} value={text} disabled={full || busy} lang={writtenIn(text, "en-IN") ? "en" : htmlLang(mine)} placeholder={status === "asking" ? "Waiting for permission to use the microphone" : status === "reading" ? "Reading what you said" : on ? "Speak, or type your answer" : "Say it out loud, then type what you said"} onChange={(e) => edit(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }} />
          {facts && <div className={s.pop} id="facts">{p.situation.facts.map((f) => <button key={f} type="button" onClick={() => use(f)}>{f}</button>)}</div>}
          <div className={s.row}>
            {on && <button type="button" className={s.tool} disabled={full || busy} onClick={() => void speak()}><FineIcon name="mic" size={18} />{heard ? "Speak again" : "Speak"}</button>}
            {p.situation.facts.length > 0 && <button type="button" className={s.tool} aria-expanded={facts} aria-controls={facts ? "facts" : undefined} disabled={busy} onClick={() => setOpen(facts ? null : "facts")}><FineIcon name="research" size={18} />Your facts</button>}
            {on && <button type="button" className={s.tool} aria-expanded={helping} disabled={full || busy} onClick={() => setOpen(helping ? null : "help")}><FineIcon name="hint" size={18} />{helping ? "Hide help" : "Help me word it"}</button>}
            <Button type="submit" disabled={!text.trim() || full || busy}>Save answer</Button></div>
        </>}
      </form>
      {problem && <Notice tone="error" action={unread ? <Button kind="secondary" onClick={() => void again(unread)}>Try again</Button> : undefined}>{problem}</Notice>}
      {wrong && <p className={look.wrong} role="alert">{wrong}</p>}
      <div className={`${look.small} ${s.under}`} id="how">{full ? "Thirty answers is the most for one line." : !on ? "Speaking your answer needs live AI, which isn't open here."
        : heard ? <><SourceLabel source="live">Written down by a model</SourceLabel> <span>Check the words before you save.</span> <PlayButton small id={heard.id} load={async () => heard.bytes} label="your recording" /> <span>Hear yourself</span></>
        : theirs !== "en-IN" ? <label>You speak <select value={mine} onChange={(e) => setMine(e.target.value as Language)}>{LANGUAGE_CODES.map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select></label> : "Up to 28 seconds at a time. You check the words before they are saved."}</div>
    </div>
  );
}

/** For someone who knows what to say in their own language first. The original stays beside the translation. */
function SayFirst({ line, onUse }: { line: HardLine; onUse: (text: string) => void }) {
  const { p, via } = usePreparation(), to = p.situation.language, choices = LANGUAGE_CODES.filter((l) => l !== to);
  const [open, setOpen] = useState(false), [from, setFrom] = useState<Language>(choices[0]!), [text, setText] = useState(""), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  const go = async () => {
    const said = text.trim(); if (!said || busy) return;
    setBusy(true); setProblem(null);
    try { const got = await translateLine(await getStore(), askTranslation, { text: said, from, to, style: "everyday", latin: false }, p.id, via); setDone(said); onUse(got.text); }
    catch (e) { setProblem(e instanceof CallError ? tell(e, "translate") : "That didn't work. What you wrote is still here."); }
    setBusy(false);
  };
  if (!open) return <Text className={s.first} onClick={() => setOpen(true)}>Say it in another language first</Text>;
  if (done) return <div className={s.mother}><p className={look.label}>You wrote</p><p lang={htmlLang(from)}>{done}</p><p className={look.small}>Check it. Translation can change what you mean.</p><Text onClick={() => setDone(null)}>Change it</Text></div>;
  return (
    <div className={s.mother}>
      <label className={look.label}>Your language <select value={from} onChange={(e) => setFrom(e.target.value as Language)}>{choices.map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select></label>
      <textarea className={look.field} aria-label="In your language" rows={2} maxLength={1000} lang={htmlLang(from)} value={text} onChange={(e) => setText(e.target.value)} />
      {problem && <Notice tone="error">{problem}</Notice>}
      <div><Pill disabled={busy || !text.trim()} onClick={() => void go()}>{busy ? "Translating" : `Put it in ${languageName(to)}`}</Pill><Text onClick={() => setOpen(false)}>Close<span className="sr">: another language, line “{line.text}”</span></Text></div>
    </div>
  );
}
