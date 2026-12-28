"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Confirm, Notice } from "@/components/ui";
import { htmlLang } from "@/features/languages/registry";
import { LiveBar, useLiveMode } from "@/features/prepare/LiveBar";
import { NO_STORAGE } from "@/features/sessions/useEarlier";
import { newId } from "@/features/simulation/session";
import { FIXTURE, type Via } from "@/lib/api";
import { getStore } from "@/lib/storage";
import { MAX_WORDS, type Check, type CheckLanguage } from "@/schemas/check";
import { newCheck } from "./check";
import { instruction, sampleOf, SAMPLES, type Path, type SampleId } from "./samples";
import { LANGUAGES, Actions, Btn, Draft, Microphone, Trouble, Words } from "./pieces";
import { problemOf, read } from "./steps";
import { LIVE_KEY, LIVE_USES } from "./useCheck";
import { useVoice } from "./useVoice";
import { NAMES, say, type Word } from "./words";
import s from "./check.module.css";

const PATHS: Path[] = ["number", "match", "open"], IDS = Object.keys(SAMPLES) as SampleId[];
const stateOf = (c: Check): Word => (c.step === "agreed" ? "s_agreed" : c.step === "open" || c.step === "stopped" ? "s_open" : "s_going");

/** One screen for everything before the check: two languages, and what needs to be done. */
export function Start() {
  const router = useRouter(), live = useLiveMode(LIVE_KEY), [id] = useState(newId), via = useMemo<Via>(() => (live.on ? { source: "live", conversation: id } : FIXTURE), [live.on, id]);
  const [mine, setMine] = useState<CheckLanguage>("en-IN"), [theirs, setTheirs] = useState<CheckLanguage>("hi-IN"), [text, setText] = useState(() => instruction("garment", "en-IN")), [path, setPath] = useState<Path>("number"), [spoken, setSpoken] = useState(false);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<Word | null>(null), [blocked, setBlocked] = useState(false), [earlier, setEarlier] = useState<Check[]>([]), [removing, setRemoving] = useState<Check | null>(null), heading = useRef<HTMLHeadingElement>(null);
  const u = mine, sample = sampleOf(text, mine), heard = useCallback((t: string) => { setText(t.length > MAX_WORDS ? "" : t); setSpoken(t.length > 0 && t.length <= MAX_WORDS); setProblem(t.length > MAX_WORDS ? "long" : null); }, []), voice = useVoice(mine, u, via, heard), listening = voice.rec.status !== "idle";
  useEffect(() => { void getStore().then((x) => x.listChecks()).then(setEarlier, () => setBlocked(true)); }, []);

  const speakIn = (l: CheckLanguage) => { setMine(l); setProblem(null); if (sample) setText(instruction(sample.id, l, sample.v)); };
  const go = async () => {
    if (busy || listening) return;
    if (!text.trim()) { setProblem("empty"); document.getElementById("words")?.focus(); return; }
    setBusy(true); setProblem(null);
    try {
      const said = await read(text, mine, spoken ? "voice" : sample ? "sample" : "text", via), c = newCheck(said, theirs, sample && !live.on ? { id: sample.id, path } : null, new Date(), id);
      try { await (await getStore()).saveCheck(c); } catch { setBlocked(true); setBusy(false); return; }
      router.push(`/check/${c.id}`);
    } catch (e) { setProblem(problemOf(e)); setBusy(false); }
  };
  const remove = async () => {
    const c = removing; setRemoving(null); if (!c) return;
    try { await (await getStore()).deleteCheck(c.id); setEarlier((x) => x.filter((y) => y.id !== c.id)); requestAnimationFrame(() => heading.current?.focus()); } catch { setProblem("err_failed"); }
  };
  const pick = (name: string, legend: Word, now: CheckLanguage, set: (l: CheckLanguage) => void) => <fieldset className={s.pick}><legend>{say(legend, u)}</legend><div>{LANGUAGES.map((l) => <label key={l}><input type="radio" name={name} value={l} checked={now === l} onChange={() => set(l)} /><span lang={htmlLang(l)}>{NAMES[l][l]}</span></label>)}</div></fieldset>;

  return (
    <main id="main" tabIndex={-1} className={s.look} data-who="speaker"><LiveBar live={live} uses={LIVE_USES} /><div className={s.view} lang={htmlLang(u)}>
      {u !== "en-IN" && <Draft u={u} />}
      <h1 ref={heading} tabIndex={-1}>{say("t2", u)}</h1><p className={s.lead}>{say("p1", u)}</p>
      {blocked && <div lang="en"><Notice tone="error">{NO_STORAGE}</Notice></div>}
      <div className={s.two}>{pick("mine", "mine", mine, speakIn)}{pick("theirs", "theirs", theirs, setTheirs)}</div>
      <section className={s.tell}>
        <div className={s.tabs} role="group" aria-label={say("examples", u)}><span>{say("examples", u)}</span>{IDS.map((k) => <button key={k} type="button" aria-pressed={sample?.id === k} onClick={() => { setText(instruction(k, mine)); setSpoken(false); setProblem(null); }}>{SAMPLES[k].name[u]}</button>)}</div>
        {live.on && <Microphone rec={voice.rec} u={u} />}
        <Words label={say("yourwords", u)} language={mine} value={text} max={MAX_WORDS} bad={!!problem} onChange={(v) => { setText(v); setSpoken(false); setProblem(null); }} />
        {!live.on && <p className={s.fine}>{say("nomic", u)}{!sample && mine !== theirs && <> {say("cant4", u)}</>}</p>}
        {voice.problem && <div className={s.note} data-stop role="alert"><div>{voice.problem}{voice.detail && <small lang="en">{voice.detail}</small>}</div></div>}
        <Trouble word={problem} u={u} /><p className={s.fine}>{say("safe", u)}</p>
      </section>
      {sample && !live.on && <fieldset className={s.paths}><legend>{say("comes", u)}</legend>{PATHS.map((p) => <label key={p}><input type="radio" name="path" value={p} checked={path === p} onChange={() => setPath(p)} /><span>{say(`path_${p}`, u)}</span></label>)}</fieldset>}
      <Actions><Btn kind="main" disabled={busy || listening} onClick={() => void go()}>{say(busy ? "busy" : "usewords", u)}</Btn></Actions>
      {earlier.length > 0 && <section className={s.earlier} aria-labelledby="earlier"><h2 id="earlier">{say("recent", u)}</h2><ul>{earlier.map((c) => <li key={c.id}><Link href={`/check/${c.id}`}><span lang={htmlLang(c.speaker)}>{c.said.text}</span><small>{say(stateOf(c), u)}</small></Link><button type="button" onClick={() => setRemoving(c)} aria-label={`${say("remove", u)}: ${c.said.text}`}>{say("remove", u)}</button></li>)}</ul><p className={s.fine}>{say("kept_here", u)}</p></section>}
      <Confirm open={!!removing} title={say("removeq", u)} confirm={say("remove", u)} keep={say("keepit", u)} onConfirm={() => void remove()} onClose={() => setRemoving(null)}><p>{say("removep", u)}</p></Confirm>
    </div></main>
  );
}
