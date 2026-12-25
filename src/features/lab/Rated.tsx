"use client";
import { ScrollRegion } from "@/components/ScrollRegion";
import { useEffect, useState } from "react";
import { SourceLabel, TextButton } from "@/components/ui";
import { languageName } from "@/features/languages/registry";
import { download } from "@/lib/download";
import { getStore } from "@/lib/storage";
import type { Experiment } from "@/schemas";
import { describe } from "./Bench";
import { comparisonCsv, comparisonExport, isRated, RATINGS } from "./comparison";
import type { Voices } from "./Lab";
import s from "./Results.module.css";

/** Pairs the listener rated in Compare, with the voices in view. Kept apart from the blind tests above. */
export function Rated({ voices }: { voices: Voices | null }) {
  const [list, setList] = useState<Experiment[]>([]);
  useEffect(() => { let live = true; getStore().then((st) => st.listExperiments()).then((x) => { if (live) setList(x.filter((e) => isRated(e) && e.a.source !== "fixture")); }).catch(() => {}); return () => { live = false; }; }, []);
  if (!list.length) return null;
  return (
    <section className={s.rated} aria-labelledby="rated">
      <h2 id="rated">Rated with the voices in view</h2>
      <p>These are not blind, so they are kept apart from the test results.</p>
      <ScrollRegion aria-labelledby="rated" className={s.scroll}>
        <table>
          <thead><tr><th scope="col">Script</th><th scope="col">Language</th><th scope="col">Side</th><th scope="col">Voice</th>{RATINGS.map((r) => <th key={r.id} scope="col">{r.label}</th>)}<th scope="col">Length</th><th scope="col">Wait</th><th scope="col">Source</th></tr></thead>
          <tbody>{list.flatMap((x) => (["a", "b"] as const).map((k) => (
            <tr key={x.id + k} data-first={k === "a" || undefined}>
              {k === "a" && <><th scope="rowgroup" rowSpan={2}>{x.scriptId === "own" ? "Own line" : x.scriptId}{x.evaluation!.note && <small>{x.evaluation!.note}</small>}</th><td rowSpan={2}>{languageName(x.language)}</td></>}
              <td>{k.toUpperCase()}{x.evaluation!.preferred === k && <small>Preferred</small>}</td><td>{describe(x[k].condition, voices, x.language)}</td>
              {RATINGS.map((r) => <td key={r.id}>{x.evaluation![k][r.id] ?? <span className="quiet">None</span>}</td>)}
              <td>{x[k].audioSec.toFixed(2)} s</td><td>{x[k].source === "live" ? `${(x[k].latencyMs / 1000).toFixed(2)} s` : <span className="quiet">Not live</span>}</td><td><SourceLabel source={x[k].source} /></td>
            </tr>)))}</tbody>
        </table>
      </ScrollRegion>
      <div className={s.actions}>
        <TextButton onClick={() => download("ananta-comparisons.json", JSON.stringify(comparisonExport(list), null, 2))}>Export rated pairs as JSON</TextButton>
        <TextButton onClick={() => download("ananta-comparisons.csv", comparisonCsv(list), "text/csv")}>Export rated pairs as CSV</TextButton>
      </div>
    </section>
  );
}
