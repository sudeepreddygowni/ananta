"use client";
import { useId, type ReactNode } from "react";
import { htmlLang, LANGUAGES } from "@/features/scenarios/data";
import { LANGUAGE_CODES, languageName } from "@/features/languages/registry";
import type { Language } from "@/schemas";
import { chipClass, chipsClass, Pick } from "./Controls";
import { scriptById, SCRIPTS } from "./scripts";
import s from "./ScriptEditor.module.css";

/** What is said. The Studio and Compare share it, so a line written in one is waiting in the other. */
export type Line = { id: string; text: string; language: Language };
const lineOf = (x: (typeof SCRIPTS)[number]): Line => ({ id: x.id, text: x.text, language: x.language });
/** The Lab opens on a Hindi line. */
export const FIRST: Line = lineOf(SCRIPTS.find((x) => x.id === "HI-1")!);
/** The names people see. The study keeps its own codes. */
const NAMES: Record<string, string> = {
  "EN-1": "A polite challenge", "EN-2": "Numbers and money", "EN-3": "Names and acronyms", "EN-4": "Bad news", "HI-1": "A polite challenge", "HI-2": "Numbers and money", "HI-3": "Formal words", "HI-4": "Reassurance",
  "MX-1": "Everyday", "MX-2": "Money", "MX-3": "Technical", "MX-4": "Switching mid-sentence", "TE-1": "A polite challenge", "TE-2": "Numbers and money", "TE-3": "Formal words", "TE-4": "Reassurance",
};
export const lineName = (id: string) => NAMES[id] ?? "Your own words";
/** The recorded line to go back to: the first in this language, or the first of all. */
export const recordedLine = (language: Language): Line => { const x = SCRIPTS.find((y) => y.language === language); return x ? lineOf(x) : FIRST; };

/** Said wherever a line is shown that no fluent speaker has read yet. */
export const isDraft = (line: Line) => scriptById(line.id)?.draft === true, DRAFT = "Draft wording. A fluent speaker still has to check this line.";

export function ScriptEditor({ line, onChange, live, label, tall, children }: { line: Line; onChange: (l: Line) => void; live: boolean; label: string; /** Takes the height that is left. */ tall?: boolean; /** Between the language and the words. */ children?: ReactNode }) {
  const id = useId(), ready = SCRIPTS.filter((x) => x.language === line.language), own = line.id === "own", count = line.text.trim().length;
  const speak = (language: Language) => onChange(own || !SCRIPTS.some((x) => x.language === language) ? { ...line, id: "own", language } : recordedLine(language));
  return (
    <div className={s.editor} data-tall={tall || undefined}>
      <div className={s.bar}>
        <Pick kind="language" label="Language" value={line.language} shown={languageName(line.language)} onChange={(v) => speak(v as Language)}>{(live ? LANGUAGE_CODES : LANGUAGES.map((l) => l.id)).map((x) => <option key={x} value={x}>{languageName(x)}</option>)}</Pick>
        <span className={s.count}><span aria-hidden="true">{count}/400</span><span className="sr">{count} of 400 characters</span></span>
      </div>
      {children}
      <label className="sr" htmlFor={id}>{label}</label>
      <textarea id={id} rows={2} maxLength={400} value={line.text} lang={htmlLang(line.language)} placeholder="Write what should be said" onChange={(e) => onChange({ ...line, id: "own", text: e.target.value })} />
      {!tall && isDraft(line) && <p className={s.note}>{DRAFT}</p>}
      {ready.length > 0 && <div role="group" aria-label="Lines to try"><p className={s.start} aria-hidden="true">Get started with</p><div className={chipsClass}>{ready.map((x) => <button key={x.id} type="button" className={chipClass} aria-pressed={x.id === line.id} onClick={() => onChange(lineOf(x))}>{lineName(x.id)}</button>)}</div></div>}
    </div>
  );
}
