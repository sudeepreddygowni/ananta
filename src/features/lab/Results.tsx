"use client";
import { ScrollRegion } from "@/components/ScrollRegion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink, Confirm, Notice, SourceLabel, TextButton } from "@/components/ui";
import { download } from "@/lib/download";
import { getStore } from "@/lib/storage";
import type { ListeningTest } from "@/schemas";
import { chipClass } from "./Controls";
import { describe, type Voices } from "./describe";
import { Rated } from "./Rated";
import { answersCsv, preferredOf, ratingsOf, summarise, testExport } from "./blind";
import s from "./Results.module.css";

export function Results({ voices }: { voices: Voices | null }) {
  const wanted = useSearchParams().get("test");
  const [tests, setTests] = useState<ListeningTest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState(false);
  useEffect(() => { let live = true; getStore().then((st) => st.listTests()).then((t) => { if (live) setTests(t); }).catch(() => { if (live) { setTests([]); setFailed(true); } }); return () => { live = false; }; }, []);

  if (!tests) return <p className="quiet" aria-busy="true">Looking in this browser</p>;
  const done = tests.filter((t) => t.completedAt), test = done.find((t) => t.id === wanted) ?? done[0];
  if (!test) return (
    <><div className={s.empty}><h2>No finished tests yet</h2>{failed ? <Notice tone="error">This browser won&apos;t let the page read stored tests.</Notice> : <p>Finish a blind test and its answer key appears here.</p>}<ButtonLink href="/lab?tab=listen">Set up a blind test</ButtonLink></div><Rated voices={voices} /></>
  );
  const r = summarise(test), n = test.answers.length, A = describe(test.a, voices), B = describe(test.b, voices);
  const top = Math.max(r.a, r.b, r.none), lead = r.a === r.b ? `You split evenly between A and B.` : `You preferred ${r.a > r.b ? "A" : "B"} on ${Math.max(r.a, r.b)} of ${n} lines.`;
  const remove = async () => { await (await getStore()).deleteTest(test.id); setTests((t) => t?.filter((x) => x.id !== test.id) ?? null); setRemoving(false); };

  return (
    <div className={s.results}>
      {done.length > 1 && <nav className={s.runs} aria-label="Finished tests">{done.map((t) => <Link key={t.id} className={chipClass} scroll={false} href={`/lab?tab=results&test=${t.id}`} aria-current={t.id === test.id ? "true" : undefined}>{new Date(t.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</Link>)}</nav>}
      <h2 className={s.lead}>{lead}</h2>
      <p className={s.warn}><SourceLabel source={test.source}>{test.source === "live" ? "AI voices" : test.source === "recorded" ? "Prerecorded AI voices" : "Placeholder sounds"}</SourceLabel> One listener, {n} {n === 1 ? "line" : "lines"}{test.source === "fixture" ? ", from an older version that had no voices yet. These answers say nothing about speech." : ". This is one person's opinion. It is not a finding."}</p>

      <figure className={s.figure}>
        <figcaption>Preferred version, one block per line</figcaption>
        <div className={s.tally} style={{ "--rows": Math.max(top, 3) } as React.CSSProperties}>
          {([["a", "A", A], ["none", "No difference", ""], ["b", "B", B]] as const).map(([k, name, what]) => (
            <div key={k} className={s.column} data-k={k}>
              <div className={s.squares}>{test.answers.filter((x) => preferredOf(x) === k).map((x) => <i key={x.trial} title={x.scriptId} />)}</div>
              <b>{r[k]}</b><span>{name}</span><small>{what}</small>
            </div>
          ))}
        </div>
      </figure>

      <div className={s.pairs}>{([["Clarity, from 1 (unclear) to 5 (clear)", r.clarityA, r.clarityB], ["Naturalness, from 1 (like a machine) to 5 (like a person)", r.naturalA, r.naturalB], ["Words said correctly, from 1 (many wrong) to 5 (all correct)", r.wordsA, r.wordsB], ["Expressiveness, from 1 (flat) to 5 (expressive)", r.expressiveA, r.expressiveB]] as const).filter(([, x]) => x.some(Boolean)).map(([title, forA, forB]) => (
        <figure key={title} className={s.figure}>
          <figcaption>{title}, one block per line</figcaption>
          <div className={s.clarity}>
            {([["A", forA], ["B", forB]] as const).map(([name, counts]) => (
              <div key={name}><b>{name}</b>
                <ol>{counts.map((c, i) => <li key={i}><div className={s.squares}>{Array.from({ length: c }, (_, j) => <i key={j} />)}</div><span className="data" aria-label={`Rated ${i + 1}: ${c} ${c === 1 ? "line" : "lines"}`}>{i + 1}</span></li>)}</ol>
              </div>
            ))}
          </div>
        </figure>
      ))}</div>

      <details className={s.table}><summary>Every answer</summary>
        <ScrollRegion aria-label="Every answer"><table>
          <thead><tr><th scope="col">Line</th><th scope="col">Script</th><th scope="col">Played first</th><th scope="col">Preferred</th>{["Clarity", "Natural", "Words", "Expressive", "Heard as"].flatMap((x) => ["A", "B"].map((k) => <th key={x + k} scope="col">{x} {k}</th>))}<th scope="col">Comment</th><th scope="col">Replays</th></tr></thead>
          <tbody>{test.answers.map((x) => { const c = ratingsOf(x), p = preferredOf(x); return <tr key={x.trial}><th scope="row">{x.trial + 1}</th><td>{x.scriptId}</td><td>{x.firstIs.toUpperCase()}</td><td>{p === "none" ? "No difference" : p.toUpperCase()}</td>{(["clarity", "natural", "words", "expressive", "heard"] as const).flatMap((m) => (["a", "b"] as const).map((k) => <td key={m + k}>{c[k][m] ?? "Not given"}</td>))}<td>{x.comment ?? ""}</td><td>{x.replays}</td></tr>; })}</tbody>
        </table></ScrollRegion>
      </details>
      <div className={s.actions}>
        <TextButton onClick={() => download(`ananta-listening-${test.listenerId}.json`, JSON.stringify(testExport(test), null, 2))}>Export JSON</TextButton>
        <TextButton onClick={() => download(`ananta-listening-${test.listenerId}.csv`, answersCsv(test), "text/csv")}>Export CSV</TextButton>
        <TextButton onClick={() => setRemoving(true)}>Delete</TextButton>
      </div>
      <Rated voices={voices} />
      <Confirm open={removing} title="Delete this test?" confirm="Delete test" onConfirm={remove} onClose={() => setRemoving(false)}><p>{n} answers and their clips will be removed from this browser.</p></Confirm>
    </div>
  );
}
