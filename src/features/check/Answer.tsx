"use client";
import { useCallback, useState, type ReactNode, type RefObject } from "react";
import { htmlLang } from "@/features/languages/registry";
import type { Via } from "@/lib/api";
import type { CheckLanguage } from "@/schemas/check";
import type { AnswerView } from "./check";
import { Mark } from "./marks";
import { Actions, Btn, Microphone, Note, Ways, Words } from "./pieces";
import { useVoice } from "./useVoice";
import { say } from "./words";
import s from "./check.module.css";

/**
 * Where the listener answers. It is given `AnswerView` and nothing else about the check: no message, no numbers, no translation.
 * It can't show or read out what it was never handed.
 */
export function Answer({ view, u, via, head, strip, onWords, onSample, onAgain, onUnsure }: { view: AnswerView; u: CheckLanguage; via: Via | null; head: RefObject<HTMLHeadingElement | null>; strip: ReactNode; onWords: (text: string, input: "voice" | "text") => void; onSample: () => void; onAgain: () => void; onUnsure: () => void }) {
  const live = via?.source === "live", prepared = via?.source === "fixture" && !!view.sample, speaks = live || prepared;
  const [typing, setTyping] = useState(!!view.draft || !speaks), [text, setText] = useState(view.draft), heard = useCallback((t: string) => onWords(t, "voice"), [onWords]), voice = useVoice(view.language, u, via, heard);
  return (
    <>{strip}<h1 ref={head} tabIndex={-1}>{say(view.asks ? "t6c" : "t6b", u)}</h1>
      {view.asks && <ul className={s.asks}>{view.asks.map((a, i) => <li key={i}><Mark name={a.kind === "other" ? "ask" : a.kind} size={24} /><span>{a.kind === "other" ? <>{say("other", u)}: <q lang={htmlLang(view.language)}>{a.own}</q></> : <>{say(a.kind === "dont" ? "k_careful" : `k_${a.kind}`, u)}{a.about && <>: <span lang={htmlLang(view.language)}>{a.about}</span></>}</>}</span></li>)}</ul>}
      <p className={s.lead}>{say("p6b", u)}</p>
      {typing ? <><Words label={say("answer", u)} language={view.language} value={text} onChange={setText} />{!speaks && <p className={s.fine}>{say(live || via ? "nomic" : "err_closed", u)}</p>}
        <Actions><Btn kind="main" disabled={!text.trim()} onClick={() => onWords(text, "text")}>{say("usewords", u)}</Btn>{speaks && <Btn kind="plain" onClick={() => setTyping(false)}>{say("back", u)}</Btn>}</Actions></>
        : <><Microphone rec={voice.rec} u={u} onPress={prepared ? onSample : undefined} />{prepared && <p className={s.fine} data-mid>{say("fake", u)}</p>}</>}
      {voice.problem && <Note stop alert>{voice.problem}{voice.detail && <small lang="en">{voice.detail}</small>}</Note>}
      <Ways>{!typing && <Btn kind="ghost" mark="edit" onClick={() => { voice.rec.cancel(); setTyping(true); }}>{say("type", u)}</Btn>}<Btn kind="ghost" mark="sound" onClick={onAgain}>{say("hear", u)}</Btn><Btn kind="ghost" mark="ask" onClick={onUnsure}>{say("unsure", u)}</Btn></Ways></>
  );
}
