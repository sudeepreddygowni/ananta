import type { Metadata } from "next";
import Link from "next/link";
import p from "@/components/page.module.css";

export const metadata: Metadata = { title: "Help and accessibility" };

const HOW = [
  ["Choose a conversation", <>Pick one under <Link href="/scenarios">Discover</Link>, then who you talk to and in which language.</>],
  ["Practise with your own work", "In a job interview, choose About your own work. Add your CV, say it aloud or type it, and paste the job. You check every detail before a question is written, and you can delete them at any time."],
  ["Answer in your own words", "Type, or press the microphone and speak for up to 28 seconds. You can correct the text before you send it."],
  ["Go back and answer differently", "Choose any earlier turn on the map. Your first answer stays, and the new one starts a branch beside it."],
  ["Read a line in another language", "Press Translate under it. Only that line is translated, and the original stays where it is."],
  ["Review it", "Every remark quotes the words it is about. If nothing can be quoted, nothing is said."],
] as const;
const KEYS = [
  ["Send a reply", "Enter", "Shift and Enter starts a new line."],
  ["Move around the conversation map", "Arrow keys", "Up goes back a turn, down goes on, left and right change branch."],
  ["Open or close the sidebar", "Tab to its button, then Enter", ""],
  ["Close a menu or a question", "Escape", ""],
] as const;
const ACCESS = [
  ["Without sound", "Every spoken line is also written, and typing works wherever speaking does."],
  ["Without sight", "The map has a list with the same turns in words, and waveforms have labelled controls."],
  ["Without a pointer", "Everything can be reached and used with a keyboard."],
  ["With less motion", <>Ananta follows your system setting. You can also turn motion off in <Link href="/settings">Settings</Link>.</>],
] as const;
const LIMITS = [
  ["Sample conversations", "They follow fixed rules. They notice some words and miss others, so treat their questions as practice, not as judgement."],
  ["Other languages", "Lines outside English are drafts. No fluent speaker has checked them yet."],
  ["Translations", "A model writes them and no person checks them. If a translation and the original disagree, trust the original."],
  ["What this is not", "Ananta is not an assessment, a hiring decision or professional advice. It says nothing about personality, and judges nothing from your voice."],
  ["What has been tested", "Automatic checks run in Chromium and in an iPhone-sized WebKit. No screen reader or real phone has been tried yet."],
] as const;

const Rows = ({ rows }: { rows: readonly (readonly [string, React.ReactNode])[] }) => <div className={p.rows}>{rows.map(([a, b]) => <div key={a}><h3>{a}</h3><p>{b}</p></div>)}</div>;
export default function Page() {
  return (
    <main id="main" tabIndex={-1} className={`${p.page} ${p.narrow}`}>
      <h1 className={p.title}>Help and accessibility</h1>
      <section className={p.section}><h2>How it works</h2><Rows rows={HOW} /></section>
      <section className={p.section}><h2>Keyboard</h2><Rows rows={KEYS.map(([a, k, more]) => [a, <span key={a}><b style={{ color: "var(--ink)", fontWeight: 540 }}>{k}</b>{more && `. ${more}`}</span>] as const)} /></section>
      <section className={p.section}><h2>Using it your way</h2><Rows rows={ACCESS} /></section>
      <section className={p.section}><h2>What to expect</h2><Rows rows={LIMITS} /></section>
    </main>
  );
}
