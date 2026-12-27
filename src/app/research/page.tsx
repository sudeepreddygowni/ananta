import { ScrollRegion } from "@/components/ScrollRegion";
import type { Metadata } from "next";
import Link from "next/link";
import { htmlLang, LANGUAGE_CODES, languageName, languageStatus, nativeName } from "@/features/languages/registry";
import { FIGURES } from "@/features/research/figures";
import s from "./research.module.css";

export const metadata: Metadata = { title: "Research" };

const STUDIES = [
  { id: "S1", ask: "Which voice do listeners prefer for the same line?", how: "Blind pairs. Same words, matched loudness, shuffled order. Prefer the first, the second, or neither.", material: "12 lines in English, Hindi and both mixed. 24 clips", state: "Waiting for clips" },
  { id: "S2", ask: "Do listeners hear the delivery we intended?", how: "The same words made to sound neutral, warm and firm. Listeners name what they heard, or say they can't tell.", material: "4 lines whose words suit any tone, 3 ways. 12 clips", state: "Waiting for clips" },
  { id: "S3", ask: "Does a voice make practice feel more real, or more useful?", how: "Text only, a neutral voice, and a voice that fits the moment. Realism and usefulness rated from 1 to 7.", material: "3 dialogue excerpts of 6 turns", state: "Not built" },
];
const CRITERIA = [
  ["Preference", "How often each voice was chosen in blind pairs. “No difference” is reported, not dropped."],
  ["Naturalness, pronunciation, intelligibility", "Each clip of a pair, from 1 to 5, by people who speak the language."],
  ["Code-switching", "How smoothly a clip moves between Hindi and English, from 1 to 5. Mixed lines only."],
  ["Warmth and firmness", "Each clip on its own, from 1 to 5, with the words hidden."],
  ["Delivery match", "How often the delivery heard was the one intended, next to the one in five that guessing would give."],
  ["Attention", "Two checks with one right answer. Nobody is removed. Results are given with and without people who missed one."],
  ["Speed and cost", "Time to make each clip, failures, and characters used. Never mixed with the time a browser takes to load it."],
];
const LIMITS = [
  "Both systems used the same configured speaker name within each evaluated language. Underlying speaker identity and acoustic equivalence remain unverified.",
  "A delivery suggested only by the words says as much about the line as about the voice. It is reported apart from one the model was asked for.",
  "The names are hidden, but a listener who knows a voice may still recognise it. So may anyone who inspects the page's files.",
  "A small group of volunteers can show a direction. It can't speak for everyone.",
  "Whoever sets up the voices is not counted as a listener.",
  "No clip is rejected for sounding bad. Failures are results.",
  "The Hindi, Telugu and mixed lines are drafts until a fluent speaker has checked them.",
];
const { pilot, study, latest, credits } = FIGURES;
const STATUS = [
  ["Protocol and questions", "Written, before any clip was made"],
  ["Listening study", "Working, with 32 prerecorded Bulbul clips"],
  ["Clips for the study of the latest checkpoint of Sarvam's TTS model", `${study.made} of ${study.planned} made, ${study.waiting} waiting for a check of the words by a fluent reader and a private review`],
  ["Pilot clips", `${pilot.made}, four lines in each of two systems. ${study.made} of them count for the study`],
  ["Recordings made with the latest checkpoint", `${latest.made}: four pilot clips and one test line. All private`],
  ["Listeners", String(FIGURES.listeners)], ["Findings", "None yet"],
  ["Credits used on research", `${credits.counted.toFixed(2)} of ${credits.approved}, by our own count. The exact price isn't confirmed`],
];
const WORK = [
  ["The listening study", "Described above and below. Its questions, lines and rules were fixed before any clip existed, and don't change.", `${study.made} of ${study.planned} clips`],
  ["A capability check", "Eight short requests to find out whether the latest checkpoint can do what Prepare would need from it. It decides what we build. It is too small to prove anything about preference.", "Not run"],
  ["A study of work lines", "Do people hear the delivery we asked for, in lines somebody might really be told at work? It would have its own lines, clips and answers, and never share a count with the first study.", "Proposed"],
];

export default function Research() {
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <h1>Does it matter how a practice partner sounds?</h1>
      <p>In a separate proposed study, listeners would hear a reply once and describe what was offered, by when and under which conditions. We would compare recall with the original words and ask how the delivery came across. No listener findings are available.</p>
      <section className={s.status} aria-labelledby="status">
        <h2 id="status">Nothing has been measured yet.</h2>
        <dl>{STATUS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p>Status on {FIGURES.date}. Findings will appear here with their data, including the ones that go against us.</p>
      </section>
      <section aria-labelledby="studies" className={s.studies}>
        <h2 id="studies">Three questions</h2>
        <ol>
          {STUDIES.map((x) => (
            <li key={x.id}>
              <span className="data">{x.id}</span>
              <h3>{x.ask}</h3>
              <div><p>{x.how}</p><p className="quiet">{x.material}.</p></div>
              <p className={s.pending}>{x.state}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className={s.split} aria-labelledby="work">
        <h2 id="work">Three pieces of work, kept apart</h2>
        <dl className={s.list}>{WORK.map(([k, v, state]) => <div key={k}><dt>{k}<span className={s.pending}>{state}</span></dt><dd>{v}</dd></div>)}</dl>
      </section>
      <section className={s.split} aria-labelledby="expect">
        <h2 id="expect">What we expect, written first</h2>
        <div className={s.big}><p>Listeners will more often choose the latest checkpoint of Sarvam&apos;s TTS model over Bulbul. Firm and neutral will be mixed up more than warm. A voice that fits the moment will feel more real than text, and only a little more useful.</p><p className="quiet">Being wrong about any of these is a finding.</p></div>
      </section>
      <section className={s.split} aria-labelledby="criteria">
        <h2 id="criteria">What counts</h2>
        <dl className={s.list}>{CRITERIA.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      <section className={s.split} aria-labelledby="languages">
        <h2 id="languages">Languages, and how far each one has got</h2>
        <ScrollRegion className={s.table} aria-labelledby="languages">
          <table>
            <thead><tr><th scope="col">Language</th><th scope="col">Documented by Sarvam</th><th scope="col">Built here</th><th scope="col">Tried with a real model</th><th scope="col">Judged by a fluent person</th></tr></thead>
            <tbody>{LANGUAGE_CODES.map((code) => { const x = languageStatus(code); return (
              <tr key={code}><th scope="row"><span lang={htmlLang(code)}>{nativeName(code)}</span> <span className="quiet">{languageName(code)}</span></th>
                <td>{x.documented ? "Yes" : "No"}</td><td>{x.implemented === "without a model" ? "Yes, with fixtures too" : "For live models only"}</td><td>{x.smokeTested.length ? x.smokeTested.join(", ") : "Not yet"}</td><td>{x.humanEvaluated ?? "Not yet"}</td></tr>); })}</tbody>
          </table>
        </ScrollRegion>
      </section>
      <section className={s.split} aria-labelledby="limits">
        <h2 id="limits">What could mislead us</h2>
        <ul className={s.list}>{LIMITS.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <section className={s.try}>
        <h2>Try the method on yourself.</h2>
        <p>The listening study runs today with two prerecorded speakers of Sarvam&apos;s Bulbul. Choose “I&apos;m only trying it out” and your answers are never counted.</p>
        <Link href="/lab/study">Open the listening study</Link>
      </section>
    </main>
  );
}
