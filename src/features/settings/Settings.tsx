"use client";
import { useEffect, useState } from "react";
import p from "@/components/page.module.css";
import { Button, Confirm, Notice } from "@/components/ui";
import { motion, usePaused } from "@/features/art/motion";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { LANGUAGE_CODES } from "@/features/languages/registry";
import { LiveAccess } from "@/features/live/LiveAccess";
import { useAccess } from "@/features/live/useAccess";
import { MicCheck } from "@/features/simulation/MicCheck";
import { readSound, readVolume, saveSound, saveVolume } from "@/features/simulation/sound";
import { savePref, usePref } from "@/lib/prefs";
import { getStore } from "@/lib/storage";
import { Language } from "@/schemas";

export function Settings() {
  const access = useAccess(), paused = usePaused(), explain = Language.safeParse(usePref("ananta.explain"));
  const [sound, setSound] = useState(true), [volume, setVolume] = useState(1), [asking, setAsking] = useState(false), [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- these live in the browser only, so the first render can't know them
  useEffect(() => { setSound(readSound()); setVolume(readVolume()); }, []);
  const erase = async () => {
    setAsking(false);
    try { await (await getStore()).deleteEverything(); setNote({ text: "Everything was deleted from this browser." }); } catch { setNote({ bad: true, text: "That didn't work. Your browser may be blocking storage." }); }
  };
  return (
    <main id="main" tabIndex={-1} className={`${p.page} ${p.narrow}`}>
      <h1 className={p.title}>Settings</h1>
      <p className={p.lead}>These stay in this browser. There is no account.</p>
      <section className={p.section}>
        <h2>Sound</h2>
        <div className={p.rows}>
          <div><h3>Speak each reply aloud</h3><label className={p.switch}><input type="checkbox" role="switch" checked={sound} onChange={(e) => { setSound(e.target.checked); saveSound(e.target.checked); }} /><span>{sound ? "On" : "Off"}</span></label></div>
          <div><h3 id="vol">Volume</h3><input type="range" min={0} max={1} step={0.05} value={volume} aria-labelledby="vol" aria-valuetext={`${Math.round(volume * 100)} percent`} onChange={(e) => { const v = Number(e.target.value); setVolume(v); saveVolume(v); }} style={{ width: "min(260px, 100%)", height: 44, accentColor: "var(--cobalt)" }} /></div>
          <div><h3>Microphone</h3><MicCheck /></div>
        </div>
      </section>
      <section className={p.section}>
        <h2>Reading and motion</h2>
        <div className={p.rows}>
          <div><h3>Usual language for hints and feedback</h3><div><ExplainIn value={explain.success ? explain.data : "en-IN"} onChange={(l) => savePref("ananta.explain", l)} choices={LANGUAGE_CODES} label="Start with" /><p>Samples have feedback in English, Hindi and Telugu. The rest need a live model.</p></div></div>
          <div><h3>Moving artwork and transitions</h3><label className={p.switch}><input type="checkbox" role="switch" checked={!paused} onChange={motion.toggle} /><span>{paused ? "Off" : "On"}</span></label></div>
        </div>
      </section>
      <section className={p.section}>
        <h2>Live models</h2>
        <div className={p.rows}><div><h3>{access.active ? "Live access is open" : "Sample version"}</h3>{access.available ? <LiveAccess access={access} /> : <p>Live conversations are closed on this site. Everything here runs on samples, and no request reaches an AI provider.</p>}</div></div>
      </section>
      <section className={p.section}>
        <h2>Your data</h2>
        <div className={p.rows}><div><div><h3>Delete everything</h3><p>Instructions you checked together, preparations and their cards, conversations, translations, recordings, the details you gave for an interview, Voice Lab comparisons and listening tests.</p></div><Button kind="danger" onClick={() => setAsking(true)} style={{ justifySelf: "start" }}>Delete everything</Button></div></div>
        {note && <Notice tone={note.bad ? "error" : "info"}>{note.text}</Notice>}
      </section>
      <Confirm open={asking} title="Delete everything in this browser?" confirm="Delete it all" onConfirm={() => void erase()} onClose={() => setAsking(false)}><p>Every preparation, conversation, branch, recording, detail about you, comparison and listening test will be removed. There is no other copy.</p></Confirm>
    </main>
  );
}
