"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FineIcon } from "@/components/icons";
import { Notice } from "@/components/ui";
import { LANGUAGES } from "@/features/scenarios/data";
import { getStore } from "@/lib/storage";
import type { Condition, Language, ListeningTest, Source } from "@/schemas";
import { newTest } from "./blind";
import { chipClass, chipsClass, pillClass } from "./Controls";
import { describe, type Voices } from "./describe";
import { planRun } from "./plan";
import { SCRIPTS } from "./scripts";
import s from "./BlindSetup.module.css";
import t from "./Studio.module.css";

export function BlindSetup({ source, voices, a, b }: { source: Source; voices: Voices; a: Condition; b: Condition }) {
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
    try { const test = newTest(chosen.map((x) => x.id), a, b, undefined, source === "live" ? "live" : "recorded"); await (await getStore()).saveTest(test); router.push(`/lab/listen?test=${test.id}`); }
    catch { setError(true); }
  };
  return (
    <div className={s.setup}>
      {open.length > 0 && <div className={s.open}>{open.map((x) => <Notice key={x.id}>Unfinished test, {x.answers.length} of {x.scriptIds.length} answered. <Link href={`/lab/listen?test=${x.id}`}>Continue it</Link></Notice>)}</div>}
      <ol className={s.steps}>
        <li><h2>Listen</h2><p>Each line plays twice, once in each voice, in a shuffled order and at the same loudness, because people tend to prefer the louder one.</p></li>
        <li><h2>Rate</h2><p>Say which you prefer, then rate each one.</p></li>
        <li><h2>Find out</h2><p>After the last line, you see which voice was which.</p></li>
      </ol>
      <section className={s.block}>
        <h2>The two voices</h2>
        <div className={s.voices}><span className={pillClass}>{describe(a, voices, only)}</span><span className={pillClass}>{describe(b, voices, only)}</span><Link href="/lab?tab=compare" className={pillClass}><FineIcon name="compare" />Change in Compare Voices</Link></div>
      </section>
      <fieldset className={s.block}><legend>Lines to include</legend>
        <div className={`${chipsClass} ${s.chips}`}>{LANGUAGES.map((l) => <label key={l.id} className={chipClass}><input type="checkbox" checked={langs.includes(l.id)} onChange={(e) => setLangs((x) => (e.target.checked ? [...x, l.id] : x.filter((y) => y !== l.id)))} /><FineIcon name="check" size={13} /><span>{l.label}, {SCRIPTS.filter((x) => x.language === l.id).length} lines</span></label>)}</div>
      </fieldset>
      <section className={t.card} aria-label="Start">
        <div className={t.said}><div>
          {!chosen.length ? <p>Choose at least one language.</p> : closed ? <p>One of these voices is not open yet. Choose another in Compare Voices.</p> : same ? <p>Both voices are the same. Change one of them in Compare Voices first.</p>
            : source === "live" ? <p>This makes {run.clips} live clips. {run.credits === null ? "The cost can't be worked out, because the price of Sarvam's latest TTS model is not published." : `About ${run.credits.toFixed(2)} credits.`}{run.unconfirmed.length > 0 && ` Not every voice can speak ${run.unconfirmed.join(", ")}.`}</p>
            : <p>Prerecorded voices. Use headphones if you can, and stop whenever you like: your answers are kept in this browser.</p>}
          {run.problems.filter((x) => x.startsWith("More than")).map((x) => <p key={x}>{x}</p>)}
        </div></div>
        <hr className={t.rule} />
        <button type="button" className={t.primary} onClick={start} disabled={!chosen.length || same || closed || (source === "live" && run.unconfirmed.length > 0)}>Start with {chosen.length} {chosen.length === 1 ? "line" : "lines"}</button>
      </section>
      {error && <Notice tone="error">This browser won&apos;t store answers, so a test can&apos;t start. Leave private browsing and try again.</Notice>}
      <p className={s.study}>This is a quick test for yourself. To take part in the research, open the <Link href="/lab/study">listening study</Link>, where everyone hears the same clips and answers the same questions.</p>
    </div>
  );
}
