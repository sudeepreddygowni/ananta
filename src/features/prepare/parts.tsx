"use client";
import Link from "next/link";
import { useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { FineIcon } from "@/components/icons";
import { LANGUAGE_CODES, languageName, PLAYABLE } from "@/features/languages/registry";
import type { Language } from "@/schemas";
import s from "./look.module.css";

export const Pill = (p: ComponentProps<"button">) => <button type="button" {...p} className={`${s.pill} ${p.className ?? ""}`} />;
export const PillLink = (p: ComponentProps<typeof Link>) => <Link {...p} className={`${s.pill} ${p.className ?? ""}`} />;
export const Text = (p: ComponentProps<"button">) => <button type="button" {...p} className={`${s.text} ${p.className ?? ""}`} />;

/** The languages somebody has written lines in. The rest open with live models. */
export const TheySpeak = ({ value, onChange, live = false }: { value: Language; onChange: (l: Language) => void; live?: boolean }) => (
  <span className={`${s.pill} ${s.pick}`}><span aria-hidden="true">{languageName(value)}</span><FineIcon name="down" size={14} />
    <select aria-label="They speak" value={value} onChange={(e) => onChange(e.target.value as Language)}>{(live ? LANGUAGE_CODES : [...new Set<Language>([...PLAYABLE, value])]).map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select></span>
);

/** Enter moves on or saves, as in a one-line field. A line break has no use in these answers. */
export const onEnter = (go: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } };

/** One line and a button. What was typed stays when it can't be added. */
export function Add({ label, hint, max, onAdd }: { label: string; hint: string; max: number; onAdd: (text: string) => string | null }) {
  const [text, setText] = useState(""), [wrong, setWrong] = useState<string | null>(null), id = label.toLowerCase().replace(/ /g, "-");
  const add = () => { if (!text.trim()) return document.getElementById(id)?.focus(); const no = onAdd(text); setWrong(no); if (!no) setText(""); document.getElementById(id)?.focus(); };
  return <>
    <div className={s.add}><input id={id} className={s.field} value={text} maxLength={max} aria-label={label} placeholder={hint} aria-invalid={!!wrong || undefined} aria-describedby={wrong ? `${id}-w` : undefined} onChange={(e) => { setText(e.target.value); setWrong(null); }} onKeyDown={onEnter(add)} /><Pill onClick={add}>Add</Pill></div>
    {wrong && <p className={s.wrong} id={`${id}-w`} role="alert">{wrong}</p>}
  </>;
}

/** A part that is read until somebody presses Edit. Leaving the field saves it. */
export function Editable({ label, value, hint, max, onSave, children }: { label: string; value: string; hint: string; max: number; onSave: (text: string) => string | null; children?: ReactNode }) {
  const [draft, setDraft] = useState<string | null>(null), [wrong, setWrong] = useState<string | null>(null), id = `e-${label.toLowerCase().replace(/\W/g, "-")}`;
  const done = () => { if (draft === null) return; const no = draft.trim() === value ? null : onSave(draft); setWrong(no); if (!no) setDraft(null); };
  return draft !== null ? <>
    <div className={s.edit}><label className={s.label} htmlFor={id}>{label}</label><Text onClick={done}>Done</Text></div>
    <textarea id={id} className={s.field} autoFocus rows={1} maxLength={max} value={draft} aria-invalid={!!wrong || undefined} aria-describedby={wrong ? `${id}-w` : undefined} onFocus={(e) => e.target.setSelectionRange(value.length, value.length)} onChange={(e) => { setDraft(e.target.value); setWrong(null); }} onKeyDown={onEnter(done)} onBlur={done} />
    {wrong && <p className={s.wrong} id={`${id}-w`} role="alert">{wrong}</p>}
  </> : <>
    <div className={s.edit}><p className={s.label}>{label}</p><Text aria-label={`${value ? "Edit" : "Add"}: ${label}`} onClick={() => setDraft(value)}>{value ? "Edit" : "Add"}</Text></div>
    {value ? <p>{value}</p> : <p className="quiet">{hint}</p>}{children}
  </>;
}
