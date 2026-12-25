import type { Metadata } from "next";
import Link from "next/link";
import { htmlLang, LANGUAGE_CODES, languageName, languageStatus, nativeName } from "@/features/languages/registry";
import s from "./research.module.css";

export const metadata: Metadata = { title: "Research" };

const STUDIES = [
  { id: "S1", ask: "Which voice do listeners prefer for the same line?", how: "Blind pairs. Same words, matched loudness, shuffled order. Prefer the first, the second, or neither.", material: "12 lines in English, Hindi and both mixed", clips: "48" },
  { id: "S2", ask: "Do listeners hear the delivery we intended?", how: "The same words spoken neutral, warm and firm. Listeners name what they heard, or say they can't tell.", material: "4 lines that give nothing away", clips: "12" },
  { id: "S3", ask: "Does a voice make practice feel more real, or more useful?", how: "Text only, a neutral voice, and a voice that fits the moment. Realism and usefulness rated from 1 to 7.", material: "3 dialogue excerpts of 6 turns", clips: "6" },
];
const CRITERIA = [
  ["Preference", "Share of blind trials where a voice was chosen. Ties are reported, not dropped."],
  ["Clarity", "How clear each clip was, from 1 to 5."],
  ["Delivery match", "How often the delivery heard was the one intended, set against guessing."],
  ["Pronunciation", "Names, rupee figures and acronyms, marked by a fluent speaker."],
  ["Speed and cost", "Wait for the full clip, speech rate within one language, failures, and characters used."],
  ["Realism and usefulness", "Rated apart. A voice can be convincing and still not help anyone practise."],
];
const LIMITS = [
  "The two systems may not share a speaker. A result compares a system with its voice, never a model alone.",
  "A small group of volunteers can show a direction. It can't speak for everyone.",
  "Whoever sets up the voices is not counted as a listener.",
  "No clip is rejected for sounding bad. Failures are results.",
  "The Hindi, Telugu and mixed lines are drafts until a fluent speaker has checked them.",
];
const STATUS = [
  ["Protocol", "Written, before any clip was made"], ["Blind test tool", "Working, with prerecorded Bulbul voices"], ["Study clips made", "0 of 66"], ["Listeners", "0"], ["Findings", "None yet"], ["Credits used on the study", "0"],
];

export default function Research() {
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <h1>Does it matter how a practice partner sounds?</h1>
      <section className={s.status} aria-labelledby="status">
        <h2 id="status">Nothing has been measured yet.</h2>
        <dl>{STATUS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p>Status on 25 December 2026. Findings will appear here with their data, including the ones that go against us.</p>
      </section>
      <section aria-labelledby="studies" className={s.studies}>
        <h2 id="studies">Three questions</h2>
        <ol>
          {STUDIES.map((x) => (
            <li key={x.id}>
              <span className="data">{x.id}</span>
              <h3>{x.ask}</h3>
              <div><p>{x.how}</p><p className="quiet">{x.material}. {x.clips} clips.</p></div>
              <p className={s.pending}>Pending</p>
            </li>
          ))}
        </ol>
      </section>
      <section className={s.split} aria-labelledby="expect">
        <h2 id="expect">What we expect, written first</h2>
        <div className={s.big}><p>Listeners will more often choose Sarvam&apos;s latest TTS model over Bulbul for fit. Firm and neutral will be mixed up more than warm. A voice that fits the moment will feel more real than text, and only a little more useful.</p><p className="quiet">Being wrong about any of these is a finding.</p></div>
      </section>
      <section className={s.split} aria-labelledby="criteria">
        <h2 id="criteria">What counts</h2>
        <dl className={s.list}>{CRITERIA.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      <section className={s.split} aria-labelledby="languages">
        <h2 id="languages">Languages, and how far each one has got</h2>
        <div className={s.table} tabIndex={0} role="region" aria-labelledby="languages">
          <table>
            <thead><tr><th scope="col">Language</th><th scope="col">Documented by Sarvam</th><th scope="col">Built here</th><th scope="col">Tried with a real model</th><th scope="col">Judged by a fluent person</th></tr></thead>
            <tbody>{LANGUAGE_CODES.map((code) => { const x = languageStatus(code); return (
              <tr key={code}><th scope="row"><span lang={htmlLang(code)}>{nativeName(code)}</span> <span className="quiet">{languageName(code)}</span></th>
                <td>{x.documented ? "Yes" : "No"}</td><td>{x.implemented === "without a model" ? "Yes, with fixtures too" : "For live models only"}</td><td>{x.smokeTested.length ? x.smokeTested.join(", ") : "Not yet"}</td><td>{x.humanEvaluated ?? "Not yet"}</td></tr>); })}</tbody>
          </table>
        </div>
      </section>
      <section className={s.split} aria-labelledby="limits">
        <h2 id="limits">What could mislead us</h2>
        <ul className={s.list}>{LIMITS.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <section className={s.try}>
        <h2>Try the method on yourself.</h2>
        <p>The blind test runs today with two prerecorded speakers of Sarvam&apos;s Bulbul. Your answers stay in your browser and are not part of the study.</p>
        <Link href="/lab?tab=listen">Take the blind test</Link>
      </section>
    </main>
  );
}
