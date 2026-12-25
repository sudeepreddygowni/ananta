"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { LANGUAGES } from "@/features/scenarios/data";
import { getStore } from "@/lib/storage";
import type { Condition, Language, ListeningTest, Source } from "@/schemas";
import { describe } from "./Bench";
import { newTest } from "./blind";
import { planRun } from "./plan";
import { SCRIPTS } from "./scripts";
import type { Voices } from "./Lab";
import s from "./Lab.module.css";

export function TestSetup({ source, voices, a, b }: { source: Source; voices: Voices; a: Condition; b: Condition }) {
  const router = useRouter();
  const [langs, setLangs] = useState<Language[]>(["en-IN"]);
  const [open, setOpen] = useState<ListeningTest[]>([]);
  const [error, setError] = useState(false);
  const chosen = SCRIPTS.filter((x) => langs.includes(x.language)), same = JSON.stringify(a) === JSON.stringify(b);
  useEffect(() => { let live = true; getStore().then((st) => st.listTests()).then((t) => { if (live) setOpen(t.filter((x) => !x.completedAt && x.source !== "fixture")); }).catch(() => { if (live) setError(true); }); return () => { live = false; }; }, []);
  /** Speakers differ from language to language, so names fit only when there is one. */
  const only = langs.length === 1 ? langs[0] : undefined;
  const run = planRun(chosen, a, b, null, voices.find((v) => v.key === "latest")?.languages);
  const closed = [a, b].some((c) => voices.find((v) => v.key === c.voice)?.closed);
  const start = async () => {
    try { const t = newTest(chosen.map((x) => x.id), a, b, undefined, source === "live" ? "live" : "recorded"); await (await getStore()).saveTest(t); router.push(`/lab/listen?test=${t.id}`); }
    catch { setError(true); }
  };
  return (
    <div className={s.test}>
      <div>
        <h2>You won&apos;t know which voice is which</h2>
        <p>Each line plays twice, once per voice, in a shuffled order. Pick the one you prefer. The answer key appears only after the last line.</p>
        <p>Both clips are set to the same loudness, because people tend to prefer the louder one.</p>
        <p>This is a quick test for yourself. To take part in the research, open the <Link href="/lab/study">listening study</Link>, where everyone hears the same clips and answers the same questions.</p>
      </div>
      <div className={s.testForm}>
        <dl><div><dt>A</dt><dd>{describe(a, voices, only)}</dd></div><div><dt>B</dt><dd>{describe(b, voices, only)}</dd></div></dl>
        <Link href="/lab">Change the voices in Compare</Link>
        <fieldset className={s.checks}><legend>Lines to include</legend>
          {LANGUAGES.map((l) => <label key={l.id}><input type="checkbox" checked={langs.includes(l.id)} onChange={(e) => setLangs((x) => (e.target.checked ? [...x, l.id] : x.filter((y) => y !== l.id)))} /><span>{l.label}, {SCRIPTS.filter((x) => x.language === l.id).length} lines</span></label>)}
        </fieldset>
        <Button onClick={start} disabled={!chosen.length || same || closed || (source === "live" && run.unconfirmed.length > 0)}>Start with {chosen.length} {chosen.length === 1 ? "line" : "lines"}</Button>
        {source === "live" && chosen.length > 0 && !same && <p className="quiet">This makes {run.clips} live clips. {run.credits === null ? "The cost can't be worked out, because the latest model's price is not published." : `About ${run.credits.toFixed(2)} credits.`}{run.unconfirmed.length > 0 && ` Not every voice can speak ${run.unconfirmed.join(", ")}.`}</p>}
        {closed && <p className="quiet">One of these voices is not open yet. Choose another in Compare.</p>}
        {run.problems.filter((x) => x.startsWith("More than")).map((x) => <p key={x} className="quiet">{x}</p>)}
        {same && <p className="quiet">A and B are the same. Change one of them in Compare first.</p>}
        {error && <Notice tone="error">This browser won&apos;t store answers, so a test can&apos;t start. Leave private browsing and try again.</Notice>}
        {open.map((t) => <p key={t.id} className={s.small}>Unfinished test, {t.answers.length} of {t.scriptIds.length} answered. <Link href={`/lab/listen?test=${t.id}`}>Continue it</Link></p>)}
      </div>
    </div>
  );
}
