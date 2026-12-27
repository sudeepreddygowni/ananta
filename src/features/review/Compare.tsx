"use client";
import { Implications } from "@/features/implications/Implications";
import { useEffect, useMemo, useState } from "react";
import { htmlLang, resolveLanguages } from "@/features/languages/registry";
import { nameOf, SCENARIOS } from "@/features/scenarios/data";
import { TOPICS } from "@/features/simulation/engine/reducer";
import { endFrom, pathTo, branchName, compareNodes, diffWords, leaves, turnName, type DiffPart } from "@/features/simulation/engine/tree";
import type { ConversationNode, Session } from "@/schemas";
import { lakh } from "@/lib/format";
import { outcomeSentence } from "./outcome";
import { verdict } from "./Review";
import s from "./Compare.module.css";

const Diff = ({ parts }: { parts: DiffPart[] }) => <>{parts.map((p, i) => (p.changed ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</>;

/** Two paths from the turn where they part. */
export function Compare({ session, nodes }: { session: Session; nodes: ConversationNode[] }) {
  useEffect(()=>{
    if(location.hash==="#compare"){
      const title=document.getElementById("compare");
      title?.focus({preventScroll:true});
      title?.scrollIntoView({block:"start"});
    }
  },[]);
  const tips = leaves(nodes);
  const focus = endFrom(nodes, session.currentNodeId, session.currentNodeId);
  const fork = pathTo(nodes, focus).findLast(n => n.branch.forkedFrom);
  const other = fork?.branch.forkedFrom;
  const [leftId, setLeft] = useState(other ? endFrom(nodes, other, other) : focus);
  const [rightId, setRight] = useState(other ? focus : tips.findLast(t=>t.node.id!==focus)!.node.id);
  const { shared, left, right } = useMemo(() => compareNodes(nodes, leftId, rightId), [nodes, leftId, rightId]);
  const who = nameOf(session).first, lang = htmlLang(session.language), mine = htmlLang(resolveLanguages(session).input), scenario = SCENARIOS[session.scenarioId];
  const same = !left.length || !right.length;
  const diff = same ? null : diffWords(left[0]!.user!.text, right[0]!.user!.text);
  const ends = [left.at(-1), right.at(-1)];
  const rows = same ? [] : [
    ...(session.scenarioId === "offer" ? [["Offer", ...ends.map((n) => lakh(n!.state.offer!.currentLpa))]] : [["Topics covered", ...ends.map((n) => `${n!.state.topicsCovered.length} of ${TOPICS[session.scenarioId].length}`)]]),
    ["Turns", ...ends.map((n) => String(n!.state.turn))],
    [`${who}'s patience`, ...ends.map((n) => `${n!.state.patience} of 10`)],
    [`${who}'s trust`, ...ends.map((n) => `${n!.state.trust} of 10`)],
    ...scenario.questions.map((q) => [q.label, ...[left[0]!, right[0]!].map((n) => { const j = n.judgements.find((x) => x.questionId === q.id); return j ? verdict(j) : "Not yet"; })]),
  ];

  const pick = (label: string, value: string, set: (v: string) => void) => (
    <label className={s.pick}><span className="sr">{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>{tips.map((t) => <option key={t.node.id} value={t.node.id}>Branch {branchName(nodes, t.node.id)}, to {t.name}</option>)}</select>
    </label>
  );
  const flagship=session.scenarioId==="scope";
  const side = (path: ConversationNode[], parts: DiffPart[]) => (
    <ol className={s.path}>
      {(flagship?path.slice(0,1):path).map((n, i) => (
        <li key={n.id}>
          <p id={"words-"+n.id} tabIndex={-1} className={s.said} lang={mine}>{i === 0 ? <Diff parts={parts} /> : n.user!.text}</p>
          {!flagship&&<blockquote lang={lang}>{n.character.text}</blockquote>}
        </li>
      ))}
    </ol>
  );

  return (
    <section className={s.compare} aria-labelledby="compare">
      <h2 id="compare" tabIndex={-1} style={{scrollMarginTop:80}}>Same moment, two answers</h2>
      <div className={s.picks}>{pick("First path", leftId, setLeft)}{pick("Second path", rightId, setRight)}</div>
      {same ? <p className={s.pickTwo}>Pick two different paths to compare them.</p> : (
        <>
          <blockquote className={s.fork} lang={lang}>{shared.at(-1)!.character.text}</blockquote>
          <div className={s.sides}>
            <div data-side="a"><h3>{turnName(nodes, left[0]!.id)}</h3>{side(left, diff!.left)}{!flagship&&<p className={s.end}>{outcomeSentence(session.scenarioId, ends[0]!.state)}</p>}</div>
            <div data-side="b"><h3>{turnName(nodes, right[0]!.id)}</h3>{side(right, diff!.right)}{!flagship&&<p className={s.end}>{outcomeSentence(session.scenarioId, ends[1]!.state)}</p>}</div>
          </div>
          <Implications key={leftId+"-"+rightId} session={session} english={resolveLanguages(session).input==="en-IN"}
            prompt={shared.at(-1)!.character.text}
            left={{name:turnName(nodes,left[0]!.id),node:left[0]!}} right={{name:turnName(nodes,right[0]!.id),node:right[0]!}}/>
          {flagship&&<details className={s.further}><summary>What happened next in each simulation</summary>
            <div className={s.sides}>{[left,right].map(path=><div key={path[0]!.id}>
              <h3>{turnName(nodes,path[0]!.id)}</h3>
              <ol className={s.path}>{path.map((n,i)=><li key={n.id}>{i>0&&<p lang={mine}>{n.user!.text}</p>}<blockquote lang={lang}>{n.character.text}</blockquote></li>)}</ol>
              <p className={s.end}>{outcomeSentence(session.scenarioId,path.at(-1)!.state)}</p>
            </div>)}</div>
          </details>}
          <table className={s.table}>
            <caption className="sr">Where each path ended</caption>
            <thead><tr><td /><th scope="col">Branch {branchName(nodes, leftId)}</th><th scope="col">Branch {branchName(nodes, rightId)}</th></tr></thead>
            <tbody>{rows.map(([k, a, b]) => <tr key={k} data-differs={a !== b || undefined}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
          </table>
          <p className={s.caveat}>Each branch is one simulated possibility. The same reply could lead somewhere else, and real people will differ.</p>
        </>
      )}
    </section>
  );
}
