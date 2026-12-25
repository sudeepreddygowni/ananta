"use client";
import { useId, useRef, useState } from "react";
import { Notice, SourceLabel, TextButton } from "@/components/ui";
import { askTranslation, CallError, type Via } from "@/lib/api";
import { savePref, usePref } from "@/lib/prefs";
import { getStore } from "@/lib/storage";
import { Language } from "@/schemas";
import type { TranslateRequest, TranslateResponse } from "@/schemas/profile";
import { htmlLang, intoLanguages, languageName, nativeName } from "./registry";
import { translateLine } from "./translate";
import s from "./ReadIn.module.css";

type Props = { text: string; from: Language; /** The conversation it is kept with. */ owner: string; via: Via; style: TranslateRequest["style"]; /** The language this person reads explanations in. */ usual: Language; /** What the line is, for screen readers. */ name: string; /** Languages that already have our own wording. */ written?: readonly Language[]; disabled?: boolean };

/** One line in another language, only when asked. The original stays where it is, and the translation is shown under it. */
export function ReadIn({ text, from, owner, via, style, usual, name, written, disabled }: Props) {
  const saved = Language.safeParse(usePref("ananta.read")), id = useId();
  const [open, setOpen] = useState(false), [chosen, setChosen] = useState<Language | null>(null), [latin, setLatin] = useState(false);
  const [got, setGot] = useState<(TranslateResponse & { to: Language; latin: boolean }) | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  const run = useRef(0);
  const live = via.source === "live", choices = intoLanguages(live, from, written);
  const to = [chosen, saved.success ? saved.data : null, usual, "hi-IN" as const, "en-IN" as const, choices[0]!].find((l): l is Language => l !== null && (choices as readonly Language[]).includes(l))!;

  const ask = async (target: Language, letters: boolean) => {
    const mine = ++run.current;
    setBusy(true); setProblem(null); setGot(null);
    try {
      const answer = await translateLine(await getStore(), askTranslation, { text, from, to: target, style, latin: letters }, owner, via);
      if (mine === run.current) setGot({ ...answer, to: target, latin: letters });
    } catch (e) { if (mine === run.current) setProblem(e instanceof CallError ? e.message : "That didn't load. Try again."); }
    if (mine === run.current) setBusy(false);
  };
  const toggle = () => { if (open) { run.current++; setOpen(false); setBusy(false); } else { setOpen(true); if (!got) void ask(to, latin); } };
  return (
    <div className={s.translate}>
      <TextButton className={s.ask} onClick={toggle} disabled={disabled} aria-expanded={open} aria-controls={open ? id : undefined} aria-label={open ? `Hide translation of ${name}` : `Translate ${name}`}>{open ? "Hide translation" : "Translate"}</TextButton>
      {open && (
        <div id={id} className={s.panel}>
          <div className={s.choose}>
            <label><span>Into</span><select value={to} onChange={(e) => { const l = e.target.value as Language; setChosen(l); savePref("ananta.read", l); const letters = latin && l !== "en-IN"; setLatin(letters); void ask(l, letters); }}>{choices.map((l) => <option key={l} value={l} lang={htmlLang(l)}>{nativeName(l)}</option>)}</select></label>
            {live && to !== "en-IN" && <label><input type="checkbox" checked={latin} onChange={(e) => { setLatin(e.target.checked); void ask(to, e.target.checked); }} /><span>In Latin letters</span></label>}
          </div>
          {busy && <p role="status" className={s.note}>Translating into {languageName(to)}</p>}
          {problem && <Notice tone="error">{problem}</Notice>}
          {got && <div role="status"><p className={s.text} lang={got.latin ? `${htmlLang(got.to)}-Latn` : htmlLang(got.to)}>{got.text}</p><p className={s.note}><SourceLabel source={got.source}>{got.source === "live" ? "Translated by Sarvam Mayura" : "Fixture translation"}</SourceLabel> {got.source === "live" ? "Not checked by a person." : "Written beforehand, not by a model. Not checked by a fluent reader."}</p></div>}
        </div>
      )}
    </div>
  );
}
