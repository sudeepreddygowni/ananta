"use client";
import type { Language } from "@/schemas";
import { EXPLAINED_IN, htmlLang, nativeName } from "./registry";
import s from "./ExplainIn.module.css";

/** Which language hints and feedback are written in. It never changes the conversation itself. */
export const ExplainIn = ({ value, onChange }: { value: Language; onChange: (l: Language) => void }) => (
  <label className={s.explain}>
    <span>Explain things in</span>
    <select value={value} onChange={(e) => onChange(e.target.value as Language)}>{EXPLAINED_IN.map((l) => <option key={l} value={l} lang={htmlLang(l)}>{nativeName(l)}</option>)}</select>
  </label>
);
