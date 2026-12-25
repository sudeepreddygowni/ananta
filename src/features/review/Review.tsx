"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Confirm, Message, Notice, SourceLabel, TextButton } from "@/components/ui";
import { ConversationGraph, GraphOutline } from "@/features/graph/ConversationGraph";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { htmlLang, isExplained, resolveLanguages } from "@/features/languages/registry";
import { characterOf, DIMENSIONS, SCENARIOS } from "@/features/scenarios/data";
import { explainQuestion } from "@/features/scenarios/explanations";
import { hiddenLimits } from "@/features/simulation/engine/reducer";
import { byId, childrenOf, leaves, pathTo, turnName } from "@/features/simulation/engine/tree";
import { buildExport } from "@/features/simulation/session";
import { useSession, type Loaded } from "@/features/simulation/useSession";
import { download } from "@/lib/download";
import { player } from "@/lib/player";
import { getStore } from "@/lib/storage";
import type { ConversationNode, Judgement } from "@/schemas";
import { Compare } from "./Compare";
import { normalise } from "./evidence";
import { lakh, outcomeSentence } from "./outcome";
import s from "./Review.module.css";

export function Review({ id }: { id: string }) {
  const { view, ...actions } = useSession(id);
  if (view.status === "loading") return <main id="main" tabIndex={-1} className={s.loading} aria-busy="true"><p className="quiet">Opening your review</p></main>;
  if (view.status === "broken") return <Message title="This review can't be opened"><p>{view.message}</p><ButtonLink href="/scenarios">Back to conversations</ButtonLink></Message>;
  if (view.status === "missing") return <Message title="That conversation isn't in this browser"><p>It may have been deleted, or started on another device.</p><ButtonLink href="/scenarios">Start a conversation</ButtonLink></Message>;
  if (view.nodes.length < 2) return <Message title="Nothing to review yet"><p>Reply at least once, then come back.</p><ButtonLink href={`/simulation/${id}`}>Go to the conversation</ButtonLink></Message>;
  return <Loaded {...view} {...actions} />;
}

export const verdict = (j: Judgement) => (j.status === "unclear" ? "Unclear" : j.answer === "yes" ? "Yes" : "No");
const tip = (nodes: ConversationNode[], from: ConversationNode): ConversationNode => { const kids = childrenOf(nodes, from.id); return kids.length ? tip(nodes, kids[0]!) : from; };

function Loaded({ session, nodes, audioFor, assess, explainIn }: Loaded & Omit<ReturnType<typeof useSession>, "view">) {
  const router = useRouter();
  const scenario = SCENARIOS[session.scenarioId], who = characterOf(session.scenarioId, session.characterId), first = who.name.split(" ")[0]!, lang = htmlLang(session.language);
  const spoken = resolveLanguages(session), mine = htmlLang(spoken.input), learnIn = isExplained(spoken.explanation) ? spoken.explanation : "en-IN", explained = htmlLang(learnIn);
  const [selected, setSelected] = useState(() => { const at = byId(nodes, session.currentNodeId); return at.parentId ? at.id : childrenOf(nodes, at.id)[0]!.id; });
  const [quote, setQuote] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useRef(0);
  const node = byId(nodes, selected);
  const end = tip(nodes, node);
  const path = pathTo(nodes, end.id);
  const said = path.filter((n) => n.user);
  const limits = hiddenLimits(session.scenarioId, session.seed);
  const branches = leaves(nodes);

  useEffect(() => () => { run.current++; player.stop(); }, []);
  const choose = (id: string) => { setQuote(null); setSelected(id); };
  const stop = () => { run.current++; player.stop(); setReplaying(false); };
  const replay = () => {
    const mine = ++run.current;
    setReplaying(true); setProblem(null);
    const step = (i: number) => {
      if (mine !== run.current) return;
      const n = path[i];
      if (!n) { setReplaying(false); return; }
      setQuote(null); setSelected(n.id);
      player.play(n.id, audioFor(n.id), { onEnd: () => setTimeout(() => step(i + 1), n === path[0] ? 500 : 900) }).catch(() => { if (mine === run.current) { setReplaying(false); setProblem("The replay stopped because a voice didn't load. Press Replay to try again."); } });
    };
    step(0);
  };
  const remove = async () => { stop(); await (await getStore()).deleteSession(session.id); router.push("/scenarios"); };
  const saveText = () => download(`ananta-${session.scenarioId}.txt`, [`${scenario.title} with ${who.name}. Simulated conversation, fixture data.`, "", ...path.flatMap((n) => [...(n.user ? [`You: ${n.user.text}`] : []), `${first}: ${n.character.text}`, ""])].join("\n"), "text/plain");

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <div className={s.head}>
        <p className={s.what}>{scenario.title} with {who.name}</p>
        <h1>{outcomeSentence(session.scenarioId, end.state)}</h1>
        <div className={s.tools}>
          {replaying ? <Button onClick={stop}>Stop replay</Button> : <Button onClick={replay}>Replay this path</Button>}
          <ButtonLink kind="secondary" href={`/simulation/${session.id}`}>Back to the conversation</ButtonLink>
          <TextButton onClick={() => download(`ananta-${session.scenarioId}.json`, JSON.stringify(buildExport(session, nodes), null, 2))}>Export data</TextButton>
          <TextButton onClick={saveText}>Save transcript</TextButton>
          <TextButton onClick={() => setDeleting(true)}>Delete</TextButton>
        </div>
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>

      <div className={s.body}>
        <div className={s.map}>
          <ConversationGraph nodes={nodes} focusId={selected} onSelect={(id) => { stop(); choose(id); }} label="Conversation map" level={player.level} className={s.graph} />
          <details className={s.outline} open><summary>All turns as a list</summary><GraphOutline nodes={nodes} focusId={selected} onSelect={(id) => { stop(); choose(id); }} /></details>
        </div>

        <div className={s.detail}>
          <section aria-label={`Turn ${turnName(nodes, node.id)}`} className={s.turn}>
            {node.parentId && <blockquote className={s.asked} lang={lang}>{byId(nodes, node.parentId).character.text}</blockquote>}
            {node.user && <p className={s.reply} lang={mine}><Marked text={node.user.text} quote={quote} /></p>}
            <blockquote className={s.answered} lang={lang}>{node.character.text}</blockquote>
            {node.user?.transcript && <p className="quiet">Spoken, {node.user.transcript.durationSec} s. {node.user.transcript.source === "fixture" ? "The words came from an example transcript" : "Transcribed"}{node.user.transcript.edited ? ", then edited by you." : "."}</p>}
            {node.user?.helped && <p className="quiet">Started from a suggestion.</p>}
            {node.user && <ButtonLink href={`/simulation/${session.id}?retry=${node.id}`}>Try {turnName(nodes, node.id)} again</ButtonLink>}
          </section>

          {node.user && (
            <section className={s.feedback} aria-labelledby="fb">
              <h2 id="fb">What your answer did</h2>
              <p className={s.note}><SourceLabel source={node.source}>Fixture feedback</SourceLabel> Pattern rules wrote this, with fixed percentages. No model read your answer.</p>
              <ExplainIn value={learnIn} onChange={(l) => void explainIn(l)} />
              {node.judgements.length === 0 ? <Notice action={<Button kind="secondary" onClick={() => void assess(node.id).catch(() => setProblem("Feedback didn't load. Try again in a moment."))}>Get feedback</Button>}>Feedback for this turn hasn&apos;t arrived.</Notice> : (
                <ul>
                  {node.judgements.map((j) => {
                    const q = scenario.questions.find((x) => x.id === j.questionId), e = j.evidence[0]!, whole = normalise(node.user!.text) === e.quote;
                    return q && (
                      <li key={j.questionId} data-status={j.status} data-answer={j.answer}>
                        <div className={s.verdict}><b>{verdict(j)}</b><span className="data">{Math.round(j.probability * 100)}%</span></div>
                        <div>
                          <h3 lang={explained}>{explainQuestion(q, learnIn).label}</h3>
                          <button type="button" className={s.quote} lang={mine} aria-pressed={quote === e.quote} onClick={() => setQuote(quote === e.quote ? null : e.quote)}>{whole ? <span lang="en">Based on your whole reply</span> : `“${e.quote}”`}</button>
                          {(j.answer === "no" || j.status === "unclear") && <p className={s.tip} lang={explained}>{explainQuestion(q, learnIn).tip}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <details className={s.judged}>
                <summary>How this is judged</summary>
                <p>Each reply gets the same yes or no questions. There is no overall score. Nothing is judged from your voice, and nothing here describes your confidence, feelings or personality.</p>
                <dl>{scenario.questions.map((q) => <div key={q.id}><dt>{DIMENSIONS[q.dimension]}</dt><dd>{q.test}</dd></div>)}</dl>
              </details>
            </section>
          )}

          <section className={s.glance} aria-labelledby="glance">
            <h2 id="glance">This path, turn by turn</h2>
            <div className={s.scroll} tabIndex={0} role="region" aria-labelledby="glance">
              <table>
                <thead><tr><th scope="col">Turn</th>{scenario.questions.map((q) => <th key={q.id} scope="col" lang={explained}>{explainQuestion(q, learnIn).label}</th>)}{session.scenarioId === "offer" && <th scope="col">Offer after</th>}</tr></thead>
                <tbody>
                  {said.map((n) => (
                    <tr key={n.id} data-now={n.id === selected || undefined}>
                      <th scope="row"><button type="button" onClick={() => { stop(); choose(n.id); }} aria-label={`Show turn ${turnName(nodes, n.id)}`}>{turnName(nodes, n.id)}</button></th>
                      {scenario.questions.map((q) => { const j = n.judgements.find((x) => x.questionId === q.id); return <td key={q.id} data-v={j ? verdict(j) : undefined}>{j ? verdict(j) : "Not yet"}</td>; })}
                      {n.state.offer && <td>{lakh(n.state.offer.currentLpa)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {branches.length > 1 ? <Compare session={session} nodes={nodes} />
        : <section className={s.invite}><h2>What if you had said something else?</h2><p>Go back to any turn and answer it another way. Both paths stay here, side by side.</p><ButtonLink href={`/simulation/${session.id}?retry=${node.user ? node.id : said[0]!.id}`}>Answer a turn differently</ButtonLink></section>}

      <section className={s.hidden}>
        <h2>What {first} wasn&apos;t telling you</h2>
        <ul>{scenario.hiddenGoals.map((g) => <li key={g}>{g}</li>)}</ul>
        <div>
          {limits && <p>Their ceiling was <b>{lakh(limits.ceilingLpa)}</b> from the first word, and the same in every branch.</p>}
          <p className="quiet">These limits make a playable simulation. They are not facts about real employers.</p>
        </div>
      </section>

      <Confirm open={deleting} title="Delete this conversation?" confirm="Delete conversation" onConfirm={remove} onClose={() => setDeleting(false)}>
        <p>{nodes.length - 1} replies, {branches.length} {branches.length === 1 ? "path" : "paths"} and their audio will be removed from this browser. There is no other copy.</p>
      </Confirm>
    </main>
  );
}

/** Marks evidence inside the reply. The quote is matched on normalised text, the same way it was checked. */
function Marked({ text, quote }: { text: string; quote: string | null }) {
  const clean = normalise(text), at = quote ? clean.indexOf(quote) : -1;
  return at < 0 ? <>{text}</> : <>{clean.slice(0, at)}<mark>{quote}</mark>{clean.slice(at + quote!.length)}</>;
}
