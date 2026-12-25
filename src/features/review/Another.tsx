"use client";
import { useState } from "react";
import { Button, Notice, SourceLabel } from "@/components/ui";
import { htmlLang, resolveLanguages } from "@/features/languages/registry";
import { settingsOf } from "@/features/simulation/session";
import { viaOf } from "@/features/simulation/useSession";
import { askHelp, CallError } from "@/lib/api";
import type { AssistResponse, ConversationNode, Language, Session } from "@/schemas";
import s from "./Review.module.css";

/** Other ways to give one answer, asked for after the fact. Nothing here changes the conversation. */
export function Another({ session, node, parent, explainIn }: { session: Session; node: ConversationNode; parent: ConversationNode; explainIn: Language }) {
  const [help, setHelp] = useState<AssistResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const live = session.source === "live", mine = htmlLang(resolveLanguages(session).input);
  const ask = async () => {
    setBusy(true); setProblem(null);
    try { setHelp(await askHelp({ settings: { ...settingsOf(session), explanationLanguage: explainIn }, state: parent.state, previousLine: parent.character.text, draft: node.user!.text, explainIn, after: true }, viaOf(session))); }
    catch (e) { setProblem(e instanceof CallError ? e.message : "That didn't load. Try again."); }
    setBusy(false);
  };
  const lang = help ? htmlLang(help.explainedIn) : undefined;
  return (
    <section aria-labelledby="another">
      <h2 id="another">Another way to say it</h2>
      {!help && <Button kind="secondary" onClick={() => void ask()} disabled={busy}>{busy ? "Finding another way" : "Show me other ways"}</Button>}
      {problem && <Notice tone="error">{problem}</Notice>}
      {help && (
        <>
          <p className={s.note}><SourceLabel source={help.source}>{live ? "Written by a model" : "Fixture help"}</SourceLabel> The [brackets] are facts only you know.</p>
          <ul className={s.ways}>
            {help.rewrites.map((x) => <li key={x.kind}><h3>{x.kind === "simpler" ? "Your words, simpler" : "Your words, more professional"}</h3><p lang={mine}>{x.text}</p></li>)}
            {help.suggestions.map((x) => <li key={x.id}><h3 lang={lang}>{x.approach}</h3><p lang={mine}>{x.text}</p><p className={s.note} lang={lang}>{x.why}</p></li>)}
          </ul>
        </>
      )}
    </section>
  );
}
