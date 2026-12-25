"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Notice, SourceLabel, TextButton } from "@/components/ui";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { htmlLang, resolveLanguages } from "@/features/languages/registry";
import { settingsOf } from "@/features/simulation/session";
import { askHelp, CallError } from "@/lib/api";
import type { AssistResponse, Language, ScenarioState, Session } from "@/schemas";
import s from "./Help.module.css";

type Props = {
  session: Session; state: ScenarioState; previousLine: string; draft: string;
  /** Puts a suggestion in the reply box. Sending stays with the person. */
  onUse: (text: string, needs: string[]) => void; onExample: () => void; onExplain: (l: Language) => void;
};
type Shown = { key: string; help: AssistResponse } | { key: string; problem: string };

export function Help({ session, state, previousLine, draft, onUse, onExample, onExplain }: Props) {
  const { input, explanation } = resolveLanguages(session);
  const [shown, setShown] = useState<Shown | null>(null);
  const [tries, setTries] = useState(0);
  const key = `${explanation}|${tries}`;
  const ask = useRef({ session, state, previousLine, draft });
  useEffect(() => {
    let live = true;
    const { session: at, ...rest } = ask.current;
    askHelp({ ...rest, settings: { ...settingsOf(at), explanationLanguage: explanation }, explainIn: explanation }).then(
      (help) => { if (live) setShown({ key, help }); },
      (e) => { if (live) setShown({ key, problem: e instanceof CallError ? e.message : "The hint didn't load. You can still answer in your own words." }); },
    );
    return () => { live = false; };
  }, [explanation, key]);
  const now = shown?.key === key ? shown : null, lang = htmlLang(explanation);

  return (
    <section className={s.help} aria-label="Help with your answer" tabIndex={0} aria-busy={!now}>
      <div className={s.top}><h2>Hint</h2><SourceLabel>Fixture help</SourceLabel><ExplainIn value={explanation} onChange={onExplain} /></div>
      {!now && <p className="quiet">Finding a hint</p>}
      {now && "problem" in now && <Notice tone="error" action={<Button kind="secondary" onClick={() => setTries((n) => n + 1)}>Try again</Button>}>{now.problem}</Notice>}
      {now && "help" in now && (
        <>
          <p className={s.hint} lang={lang}>{now.help.hint}</p>
          <p className={s.why} lang={lang}>{now.help.why}</p>
          <ul>
            {now.help.suggestions.map((x) => (
              <li key={x.id}>
                <h3 lang={lang}>{x.approach}</h3>
                <p className={s.text} lang={htmlLang(input)}>{x.text}</p>
                <p className={s.why} lang={lang}>{x.why}</p>
                <TextButton onClick={() => onUse(x.text, x.needs)} aria-label={`Use and edit: ${x.approach}`}>Use and edit</TextButton>
              </li>
            ))}
          </ul>
          <p className={s.why}>The [brackets] are facts only you know. <TextButton onClick={onExample}>Show a made-up example</TextButton></p>
        </>
      )}
    </section>
  );
}
