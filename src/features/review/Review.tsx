"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button, ButtonLink, Confirm, Message, Notice, SourceLabel, TextButton } from "@/components/ui";
import { GraphOutline, Observatory } from "@/features/graph/Observatory";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { ReadIn } from "@/features/languages/ReadIn";
import { explainedInSample, htmlLang, isExplained, languageName, resolveLanguages, sampledIn } from "@/features/languages/registry";
import { DIMENSIONS, nameOf, SCENARIOS, titleOf } from "@/features/scenarios/data";
import { explainQuestion, writtenFor } from "@/features/scenarios/explanations";
import { hiddenLimits } from "@/features/simulation/engine/reducer";
import { branchName, byId, childrenOf, endFrom, leaves, pathTo, turnName } from "@/features/simulation/engine/tree";
import { Keep, useTheirs } from "@/features/prepare/FromConversation";
import look from "@/features/prepare/look.module.css";
import { exchangeAt } from "@/features/prepare/talk";
import { shownFor } from "@/features/profile/coverage";
import { buildExport } from "@/features/simulation/session";
import { hears, useSession, viaOf, type Loaded } from "@/features/simulation/useSession";
import { download } from "@/lib/download";
import { player } from "@/lib/player";
import { getStore } from "@/lib/storage";
import type { ConversationNode, Judgement } from "@/schemas";
import { Another } from "./Another";
import { Compare } from "./Compare";
import { normalise } from "./evidence";
import { lakh } from "@/lib/format";
import { outcomeSentence } from "./outcome";
import { TOPICS } from "@/features/simulation/engine/reducer";
import { counted, summarisePath, type Point } from "./summary";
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

function Loaded({ session, nodes, goTo, audioFor, assess, explainIn }: Loaded & Omit<ReturnType<typeof useSession>, "view">) {
  const router = useRouter();
  const scenario = SCENARIOS[session.scenarioId], who = nameOf(session), { first } = who, theirs = useTheirs(session), lang = htmlLang(session.language);
  const spoken = resolveLanguages(session), mine = htmlLang(spoken.input), learnIn = isExplained(spoken.explanation) ? spoken.explanation : "en-IN", explained = htmlLang(learnIn);
  const [selected, setSelected] = useState(() => { const at = byId(nodes, session.currentNodeId); return at.parentId ? at.id : childrenOf(nodes, at.id)[0]!.id; });
  /** The path being read. Opening an earlier turn that two paths share keeps this one, so the feedback never jumps to another branch. */
  const [reading, setReading] = useState(() => endFrom(nodes, selected, selected));
  const [quote, setQuote] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useRef(0);
  const node = byId(nodes, selected);
  const exchange = session.own ? exchangeAt(session, nodes, node) : null;
  const end = byId(nodes, endFrom(nodes, selected, reading));
  const path = pathTo(nodes, end.id);
  const said = path.filter((n) => n.user), silent = path.filter((n) => !hears(session, n)).length;
  const limits = hiddenLimits(session.scenarioId, session.seed);
  const branches = leaves(nodes), live = session.source === "live";
  const open = end.state.outcome === "open" ? TOPICS[session.scenarioId].flatMap((t, i) => (end.state.topicsCovered.includes(t) ? [] : [scenario.topics[i]!])) : [];
  const wanted = shownFor(session.plan?.requirements ?? [], said);
  const sum = summarisePath(said, scenario.questions, session.difficulty, open.length);
  // Challenge keeps its promise: no help until the conversation is over.
  const helpOpen = session.mode !== "challenge" || end.state.outcome !== "open";

  // The sample has other languages for two scenarios, and none for questions made from the person's own words.
  const readable = helpOpen && (live || (sampledIn(session.scenarioId).length > 1 && !session.plan));
  const line = (n: ConversationNode, place: string) => <ReadIn key={`${place}-${n.id}`} text={n.character.text} from={session.language} owner={session.id} via={viaOf(session)} style="everyday" usual={spoken.explanation} name={`${first}'s line at ${turnName(nodes, n.id)}`} />;

  useEffect(() => () => { run.current++; player.stop(); }, []);
  const choose = (id: string) => { setQuote(null); setSelected(id); setReading((now) => endFrom(nodes, id, now)); };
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
  /** Goes back to the end of the path being read, which may not be the one that was used last. */
  const carryOn = async () => { stop(); await goTo(end.id).catch(() => {}); router.push(`/simulation/${session.id}`); };
  const back = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); void carryOn(); };
  const remove = async () => { stop(); await (await getStore()).deleteSession(session.id); router.push("/scenarios"); };
  const lines = (title: string, points: Point[], missing = false) => (points.length ? [title, ...points.map((p) => `- ${explainQuestion(p.question, "en-IN").label} ${counted(p)} You said: “${p.quote}”${missing ? ` ${explainQuestion(p.question, "en-IN").tip}` : ""}`), ""] : []);
  const saveText = () => download(`ananta-${session.scenarioId}.txt`, [`${titleOf(session)} with ${who.name}. Simulated conversation, ${live ? "written by Sarvam models" : "sample data"}.`, "", ...path.flatMap((n) => [...(n.user ? [`You: ${n.user.text}`] : []), `${first}: ${n.character.text}`, ""]), outcomeSentence(session.scenarioId, end.state), "", ...lines("What worked", sum.strengths), ...lines("Work on next", sum.improve, true), ...(wanted.length ? ["What the job asked for", ...wanted.map((r) => `- ${r.text}: ${r.shown ? `shown at ${turnName(nodes, r.shown.nodeId)}, “${r.shown.quote}”` : "not shown yet"}`)] : [])].join("\n"), "text/plain");

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <div className={s.head}>
        <p className={s.what}>{titleOf(session)} with {who.name}{branches.length > 1 ? `, branch ${branchName(nodes, end.id)}` : ""}</p>
        <h1>{session.scenarioId==="scope" && branches.length>1?"Explore your alternatives":outcomeSentence(session.scenarioId, end.state)}</h1>
        <div className={s.tools}>
          {replaying ? <Button onClick={stop}>Stop replay</Button> : <Button onClick={replay} disabled={silent > 0} aria-describedby={silent ? "silent" : undefined}>Replay this path</Button>}
          <ButtonLink kind="secondary" href={`/simulation/${session.id}`} onClick={back}>Back to the conversation</ButtonLink>
          {theirs.p && <ButtonLink kind="secondary" href={`/prepare/${theirs.p.id}/rehearse?from=${session.id}`}>Back to your preparation</ButtonLink>}
          <TextButton onClick={() => download(`ananta-${session.scenarioId}.json`, JSON.stringify(buildExport(session, nodes), null, 2))}>Export data</TextButton>
          <TextButton onClick={saveText}>Save transcript</TextButton>
          <TextButton onClick={() => setDeleting(true)}>Delete</TextButton>
        </div>
        {silent > 0 ? <p id="silent" className="quiet">{silent === path.length ? "No line here has a recorded voice" : `${silent} of the ${path.length} lines here have no recorded voice`}, so this path can only be read.</p> : !live && <p><SourceLabel source="recorded">Prerecorded voice</SourceLabel></p>}
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>

      {session.scenarioId==="scope" && branches.length > 1 && <Compare session={session} nodes={nodes} />}
      <section className={s.sum} aria-label="Summary of this path">
        <div>
          <h2>What worked</h2>
          {sum.strengths.length ? <ul>{sum.strengths.map((p) => <li key={p.question.id}><h3 lang={explained}>{explainQuestion(p.question, learnIn).label}</h3><p>{counted(p)} At {turnName(nodes, p.nodeId)} you said <q lang={mine}>{p.quote}</q></p></li>)}</ul> : <p>{sum.waiting ? "Feedback is still arriving." : "No question got a clear yes every time. That's what practice is for."}</p>}
        </div>
        <div>
          <h2>Work on next</h2>
          {sum.improve.length ? <ul>{sum.improve.map((p) => <li key={p.question.id}><h3 lang={explained}>{explainQuestion(p.question, learnIn).label}</h3><p>{counted(p)} At {turnName(nodes, p.nodeId)} you said <q lang={mine}>{p.quote}</q></p><p className={s.advice} lang={explained}>{explainQuestion(p.question, learnIn).tip}</p></li>)}</ul> : <p>{sum.waiting ? "Feedback is still arriving." : sum.unclear ? "Nothing was clearly missing, but some answers were too unclear to count." : "Nothing was missing from these replies."}</p>}
          {open.length > 0 && <p>Still to cover: {open.join(", ")}.</p>}
        </div>
        <div>
          <h2>Try this</h2>
          {sum.next?.kind === "retry" ? <><p>Give your answer at {turnName(nodes, sum.next.nodeId)} again, and change one thing: <span lang={explained}>{explainQuestion(scenario.questions.find((q) => q.id === (sum.next as { questionId: string }).questionId)!, learnIn).tip}</span></p><ButtonLink kind="secondary" href={`/simulation/${session.id}?retry=${sum.next.nodeId}`}>Answer {turnName(nodes, sum.next.nodeId)} again</ButtonLink>{helpOpen && <TextButton onClick={() => { stop(); choose((sum.next as { nodeId: string }).nodeId); requestAnimationFrame(() => document.getElementById("another")?.scrollIntoView({ block: "center" })); }}>See other ways to say it</TextButton>}</>
            : sum.next?.kind === "carry-on" ? <><p>Carry on from here. {open.length === 1 ? "One topic is" : `${open.length} topics are`} still open.</p><Button kind="secondary" onClick={() => void carryOn()}>Carry on</Button></>
            : sum.next && session.own ? <><p>Keep the answers you liked, and answer the lines that are still open.</p>{theirs.p && <ButtonLink kind="secondary" href={`/prepare/${theirs.p.id}/rehearse?from=${session.id}`}>Choose what to keep</ButtonLink>}</>
            : sum.next ? <><p>{sum.next.kind === "harder" ? "Hold the same conversation with someone less patient." : "Take these habits into a different conversation."}</p><ButtonLink kind="secondary" href={`${sum.next.kind === "harder" ? `/scenarios/${session.scenarioId}` : "/scenarios"}`}>Set it up</ButtonLink></>
            : <p>Come back when there is feedback to build on.</p>}
        </div>
      </section>

      {wanted.length > 0 && (
        <section className={s.wanted} aria-labelledby="wanted">
          <h2 id="wanted">What the job asked for</h2>
          <p className={s.note}><SourceLabel source={session.source}>{live ? "Judged by a model" : "Sample feedback"}</SourceLabel> {live ? "It only looks at what you said here. It can be wrong." : "Matched by words you share with the job description. No model read your answers."}</p>
          <dl>{wanted.map((r) => (
            <div key={r.id} data-shown={!!r.shown}>
              <dt>{r.text}</dt>
              <dd>{r.shown ? <>You showed this at <button type="button" onClick={() => { stop(); choose(r.shown!.nodeId); setQuote(r.shown!.quote); }}>{turnName(nodes, r.shown.nodeId)}</button>: <q lang={mine}>{r.shown.quote}</q></> : said.some((n) => !n.judgements.length) ? "Feedback is still arriving." : "Not in your answers yet. If you've done this, find a place to say so."}</dd>
            </div>))}
          </dl>
        </section>
      )}

      <div className={s.body}>
        <div className={s.map}>
          <Observatory session={session} nodes={nodes} focusId={selected} onSelect={(id) => { stop(); choose(id); }} className={s.graph} />
          <details className={s.outline} open><summary>All turns as a list</summary><GraphOutline nodes={nodes} focusId={selected} onSelect={(id) => { stop(); choose(id); }} /></details>
        </div>

        <div className={s.detail}>
          <section aria-label={`Turn ${turnName(nodes, node.id)}`} className={s.turn}>
            {node.parentId && <div className={s.said}><blockquote className={s.asked} lang={lang}>{byId(nodes, node.parentId).character.text}</blockquote>{readable && line(byId(nodes, node.parentId), "asked")}</div>}
            {node.user && <div className={s.said}><p className={s.reply} lang={mine}><Marked text={node.user.text} quote={quote} /></p>{live && helpOpen && <ReadIn key={`you-${node.id}`} text={node.user.text} from={spoken.input} owner={session.id} via={viaOf(session)} style="everyday" usual={spoken.explanation} name="your answer" />}</div>}
            <div className={s.said}><blockquote className={s.answered} lang={lang}>{node.character.text}</blockquote>{readable && line(node, "answered")}</div>
            {node.user?.transcript && <p className="quiet">Spoken, {node.user.transcript.durationSec} s. {node.user.transcript.source === "fixture" ? "The words came from an example transcript" : "Written down by a model"}{node.user.transcript.edited ? ", then edited by you." : "."}</p>}
            {live && node.replyMs !== undefined && <p className="data quiet">{[node.user?.transcript?.hearMs !== undefined && `Heard in ${(node.user.transcript.hearMs / 1000).toFixed(1)} s`, `Answered in ${(node.replyMs / 1000).toFixed(1)} s`, node.speech[0] && `Voiced in ${(node.speech[0].latencyMs / 1000).toFixed(1)} s`].filter(Boolean).join(". ")}.</p>}
            {node.user?.helped && <p className="quiet">Started from a suggestion.</p>}
            {node.user && <ButtonLink href={`/simulation/${session.id}?retry=${node.id}`}>Try {turnName(nodes, node.id)} again</ButtonLink>}
          </section>

          {theirs.p && exchange && <section className={`${look.look} ${s.keepIt}`} aria-labelledby="keep"><h2 id="keep">Keep it for the real one</h2><p>Put your answer into your preparation. Nothing goes there by itself.</p><Keep key={node.id} p={theirs.p} x={exchange} onKeep={(under) => void theirs.keep(exchange, under)} /></section>}
          {node.user && (
            <section className={s.feedback} aria-labelledby="fb">
              <h2 id="fb">What your answer did</h2>
              <p className={s.note}><SourceLabel source={node.source}>{node.source === "live" ? "Judged by a model" : "Sample feedback"}</SourceLabel> {node.source === "live" ? "A Sarvam model answered each question. The percentage is how sure it was, not a mark. It can be wrong." : "Pattern rules wrote this, with fixed percentages. No model read your answer."}</p>
              {learnIn !== spoken.explanation && <p className={s.note}>These questions are not written in {languageName(spoken.explanation)} yet, so they are in English.</p>}
              <ExplainIn value={learnIn} onChange={(l) => void explainIn(l)} live={live} choices={live ? undefined : explainedInSample(session.scenarioId)} />
              {node.judgements.length === 0 ? <Notice action={<Button kind="secondary" onClick={() => void assess(node.id).catch(() => setProblem(session.source === "live" ? "Feedback didn't load. Your live access may have ended." : "Feedback didn't load. Try again in a moment."))}>Get feedback</Button>}>Feedback for this turn hasn&apos;t arrived.</Notice> : (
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
                          {live && learnIn !== spoken.explanation && <ReadIn key={`${node.id}-${learnIn}`} text={`${explainQuestion(q, learnIn).label}${j.answer === "no" || j.status === "unclear" ? ` ${explainQuestion(q, learnIn).tip}` : ""}`} from={learnIn} owner={session.id} via={viaOf(session)} style="formal" usual={spoken.explanation} written={writtenFor(q)} name={`the feedback on “${explainQuestion(q, "en-IN").label}”`} />}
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

          {node.user && node.parentId && helpOpen && <Another key={`${node.id}:${spoken.explanation}`} session={session} node={node} parent={byId(nodes, node.parentId)} explainIn={spoken.explanation} />}

          <section className={s.glance} aria-labelledby="glance">
            <h2 id="glance">This path, turn by turn</h2>
            <div className={s.scroll} role="group" aria-label="Table of turns">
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

      {session.scenarioId!=="scope" && branches.length>1 && <Compare session={session} nodes={nodes} />}
      {branches.length === 1 && <section className={s.invite}><h2>What if you had said something else?</h2><p>Go back to any turn and answer it another way. Both paths stay here, side by side.</p><ButtonLink href={`/simulation/${session.id}?retry=${node.user ? node.id : said[0]!.id}`}>Answer a turn differently</ButtonLink></section>}

      <section className={s.hidden}>
        <h2>{session.own ? "What this character was listening for" : <>What {first} wasn&apos;t telling you</>}</h2>
        <ul>{scenario.hiddenGoals.map((g) => <li key={g}>{g}</li>)}</ul>
        <div>
          {limits && <p>Their ceiling was <b>{lakh(limits.ceilingLpa)}</b> from the first word, and the same in every branch.</p>}
          <p className="quiet">These limits make a playable simulation. They are not facts about real people.</p>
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
