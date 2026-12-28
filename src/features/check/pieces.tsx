"use client";
import type { ComponentProps, ReactNode, RefObject } from "react";
import { SourceLabel } from "@/components/ui";
import { htmlLang } from "@/features/languages/registry";
import type { RecorderStatus } from "@/features/simulation/useRecorder";
import type { Source } from "@/schemas";
import { MAX_TEXT, type CheckLanguage, type Fact } from "@/schemas/check";
import { Mark, type MarkName } from "./marks";
import { NAMES, say, type Word } from "./words";
import s from "./check.module.css";

export const LANGUAGES: CheckLanguage[] = ["en-IN", "hi-IN", "te-IN"];
export const Btn = ({ kind, mark, children, ...p }: ComponentProps<"button"> & { kind?: "main" | "plain" | "ghost" | "done"; mark?: MarkName }) => <button type="button" {...p} className={s.btn} data-kind={kind} data-action={kind==="ghost" && mark==="edit" ? "edit" : undefined}>{mark && <Mark name={mark} />}<span>{children}</span></button>;
export const Actions = ({ children }: { children: ReactNode }) => <div className={s.actions}>{children}</div>;
export const Ways = ({ children }: { children: ReactNode }) => <div className={s.ways}>{children}</div>;
/** A title, and the same words small for the other person when both are looking. */
export const Title = ({ word, u, other, head }: { word: Word; u: CheckLanguage; other?: CheckLanguage; head?: RefObject<HTMLHeadingElement | null> }) => <h1 ref={head} tabIndex={-1}>{say(word, u)}{other && other !== u && <small lang={htmlLang(other)}>{say(word, other)}</small>}</h1>;
export const Note = ({ children, stop, alert }: { children: ReactNode; stop?: boolean; alert?: boolean }) => <div className={s.note} data-stop={stop || undefined} role={alert ? "alert" : undefined}>{stop && <Mark name="ask" />}<div>{children}</div></div>;
export const Trouble = ({ word, u }: { word: Word | null; u: CheckLanguage }) => (word ? <Note stop alert>{say(word, u)}</Note> : null);

export function Languages({ u, of, onPick }: { u: CheckLanguage; of: CheckLanguage[]; onPick: (l: CheckLanguage) => void }) {
  return of.length < 2 ? null : <div className={s.langs} role="group" aria-label="Language of this screen">{of.map((l) => <button key={l} type="button" lang={htmlLang(l)} aria-pressed={l === u} onClick={() => onPick(l)}>{NAMES[l][l]}</button>)}</div>;
}
/** Whose turn it is, in which language, and the way out. English is offered so that anybody can follow. */
export function Strip({ mark, name, u, of, onPick, source, draft, onStop }: { mark: MarkName; name: string; u: CheckLanguage; of: CheckLanguage[]; onPick: (l: CheckLanguage) => void; source: Source; draft: boolean; onStop?: () => void }) {
  return <><div className={s.strip}><p className={s.who}><Mark name={mark} /><span>{name}</span></p><SourceLabel source={source} />{onStop && <button type="button" className={s.stop} onClick={onStop}>{say("stop", u)}</button>}<Languages u={u} of={of} onPick={onPick} /></div>{draft && <Draft u={u} />}</>;
}
export const Draft = ({ u }: { u: CheckLanguage }) => <p className={s.draft}>{say("draft", u)}</p>;

/** The name of a part. A count also says of what, in the words of the sentence, and never says its number. */
export const Kind = ({ fact, u, l }: { fact: Pick<Fact, "kind" | "about">; u: CheckLanguage; l: CheckLanguage }) => <>{say(`k_${fact.kind}`, u)}{fact.kind === "quantity" && fact.about && <>: <span lang={htmlLang(l)}>{fact.about}</span></>}</>;

export function Words({ id = "words", label, language, value, onChange, max = MAX_TEXT, bad }: { id?: string; label: string; language: CheckLanguage; value: string; onChange: (v: string) => void; max?: number; bad?: boolean }) {
  return <div className={s.write}><label htmlFor={id}>{label}</label><textarea id={id} lang={htmlLang(language)} rows={4} maxLength={max} value={value} aria-invalid={bad || undefined} onChange={(e) => onChange(e.target.value)} /></div>;
}
type Rec = { status: RecorderStatus; meter: RefObject<HTMLCanvasElement | null>; clock: string; start: () => Promise<boolean>; stop: () => Promise<void>; cancel: () => void };
/** The large microphone. While it listens, its place is taken by the sound's own shape, the time and one way to finish. */
export function Microphone({ rec: { status, meter, clock, start, stop, cancel }, u, onPress }: { rec: Rec; u: CheckLanguage; onPress?: () => void }) {
  if (status === "recording") return <div className={s.micbox}><canvas ref={meter} className={s.meter} aria-hidden="true" /><p className={s.clock} role="timer">{clock}</p><button type="button" className={s.mic} data-on onClick={() => void stop()}><Mark name="done" size={44} /><span>{say("done", u)}</span></button><Btn kind="plain" onClick={cancel}>{say("cancel", u)}</Btn></div>;
  const wait = status !== "idle";
  return <div className={s.micbox}><button type="button" className={s.mic} disabled={wait} onClick={onPress ?? (() => void start())}><Mark name="mic" size={44} /><span>{say(wait ? "busy" : "speak", u)}</span></button></div>;
}
