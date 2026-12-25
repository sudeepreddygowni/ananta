"use client";
import Link from "next/link";
import { useState } from "react";
import { Button, Notice } from "@/components/ui";
import type { Evaluation, Experiment } from "@/schemas";
import { RATINGS } from "./comparison";
import s from "./Evaluate.module.css";

type Draft = Omit<Evaluation, "at">;

/** Notes on the pair that is loaded now. The listener can see the voices here, so the saved record says it was not blind. */
export function Evaluate({ experiment, onSave }: { experiment: Experiment; onSave: (e: Evaluation) => Promise<void> }) {
  const old = experiment.evaluation, [draft, setDraft] = useState<Draft>(old ?? { a: {}, b: {} }), [state, setState] = useState<"clean" | "changed" | "saving" | "failed">("clean");
  const change = (d: Draft) => { setDraft(d); setState("changed"); };
  const something = !!(draft.preferred || draft.note?.trim() || Object.keys(draft.a).length || Object.keys(draft.b).length);
  const [rated] = useState(() => !!(old && (old.note || Object.keys(old.a).length || Object.keys(old.b).length)));
  const save = async () => { setState("saving"); const note = draft.note?.trim(); try { await onSave({ a: draft.a, b: draft.b, preferred: draft.preferred, ...(note && { note }), at: new Date().toISOString() }); setState("clean"); } catch { setState("failed"); } };
  return (
    <section className={s.evaluate} aria-label="What you hear">
      <fieldset className={s.prefer}><legend>Which do you prefer?</legend>
        <div>{([["a", "A"], ["none", "No difference"], ["b", "B"]] as const).map(([v, label]) => <label key={v}><input type="radio" name="preferred" checked={draft.preferred === v} onChange={() => change({ ...draft, preferred: v })} /><span>{label}</span></label>)}</div>
      </fieldset>
      <details className={s.more} open={rated || undefined}><summary>Rate each voice</summary>
        <table>
          <thead><tr><td /><th scope="col">A</th><th scope="col">B</th></tr></thead>
          <tbody>{RATINGS.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.label}<small>1 {r.low.toLowerCase()}, 5 {r.high.toLowerCase()}</small></th>
              {(["a", "b"] as const).map((k) => (
                <td key={k} data-side={k}>
                  <div role="radiogroup" aria-label={`${r.label}, voice ${k.toUpperCase()}`} className={s.scale}>
                    {[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={`${r.id}-${k}`} checked={draft[k][r.id] === n} onChange={() => change({ ...draft, [k]: { ...draft[k], [r.id]: n } })} aria-label={`${n} of 5`} /><span>{n}</span></label>)}
                  </div>
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
        <label className={s.note}><span>Anything you noticed? Optional</span><textarea rows={2} maxLength={500} value={draft.note ?? ""} onChange={(e) => change({ ...draft, note: e.target.value })} /></label>
      </details>
      {state === "failed" && <Notice tone="error">That couldn&apos;t be saved in this browser. Free some space and try again.</Notice>}
      <div className={s.save}><Button kind="secondary" onClick={() => void save()} disabled={!something || state === "saving" || (state === "clean" && !!old)}>{old && state === "clean" ? "Saved" : "Save what you heard"}</Button>
        <p role="status">{old && state === "clean" ? "Kept in this browser, and listed in Results." : <>You can see which voice is which, so this is saved as not blind. For a fair answer, try <Link href="/lab?tab=listen">blind listening</Link>.</>}</p></div>
    </section>
  );
}
