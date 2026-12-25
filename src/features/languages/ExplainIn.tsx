"use client";
import type { Language } from "@/schemas";
import { EXPLAINED_IN, htmlLang, LANGUAGE_CODES, nativeName } from "./registry";
import s from "./ExplainIn.module.css";

/** Which language hints and feedback are written in. It never changes the conversation itself. */
export const ExplainIn = ({ value, onChange, live = false, choices, label = "Explain things in" }: { value: Language; onChange: (l: Language) => void; /** A live model can explain in every language. Written explanations exist in three. */ live?: boolean; /** Fewer choices, where less has been written. */ choices?: readonly Language[]; label?: string }) => (
  <label className={s.explain}>
    <span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value as Language)}>{(choices ?? (live ? LANGUAGE_CODES : EXPLAINED_IN)).map((l) => <option key={l} value={l} lang={htmlLang(l)}>{nativeName(l)}</option>)}</select>
  </label>
);
