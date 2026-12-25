"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayIcon } from "@/components/marks";
import { player, useClip } from "@/lib/player";
import { parseWav, peaks } from "@/lib/wav";
import type { Speaker } from "@/schemas";
import { MotionSwitch } from "./MotionSwitch";
import { SAMPLE_PAIR as LINE } from "./pair";
import s from "./Sections.module.css";

function Voice({ voice, name, label, bytes, onNeed, onTrouble }: { voice: Speaker; name: string; label: string; bytes: ArrayBuffer | null; onNeed: () => Promise<ArrayBuffer>; onTrouble: (yes: boolean) => void }) {
  const key = `landing:${voice}`, clip = useClip(key), on = clip?.status === "playing";
  const bars = useMemo(() => { const wav = bytes && parseWav(bytes); return wav ? peaks(wav.samples, 96) : null; }, [bytes]);
  const at = clip?.duration ? clip.time / clip.duration : 0, top = bars ? Math.max(...bars, 0.01) : 1;
  return (
    <button type="button" className={s.voice} onClick={() => (on ? player.pause() : void player.play(key, onNeed).then(() => onTrouble(false), () => onTrouble(true)))}>
      <span className={s.name}><PlayIcon on={on} /><span className="sr">{on ? "Pause" : "Play"} voice</span>{name}</span>
      <svg viewBox="0 0 384 60" preserveAspectRatio="none" aria-hidden="true">{(bars ?? Array.from({ length: 96 }, () => 0)).map((v, i) => { const h = Math.max(1.4, (v / top) * 58); return <rect key={i} x={i * 4 + 0.6} width={2.8} y={30 - h / 2} height={h} opacity={!clip || i / 96 <= at ? 1 : 0.45} />; })}</svg>
      <span className={s.label}>{label}</span>
    </button>
  );
}

export function LabBand() {
  const box = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);
  const [clips, setClips] = useState<Partial<Record<Speaker, ArrayBuffer>>>({});
  const waiting = useRef<Partial<Record<Speaker, Promise<ArrayBuffer>>>>({});
  const need = useCallback((speaker: Speaker) => (waiting.current[speaker] ??= import("@/lib/api").then((api) => api.askSpeech({ text: LINE, language: "en-IN", voice: "stable", speaker, delivery: "neutral", settings: {} }, api.FIXTURE)).then((r) => { setClips((c) => ({ ...c, [speaker]: r.bytes })); return r.bytes; }).catch((e) => { delete waiting.current[speaker]; throw e; })), []);
  useEffect(() => {
    if (!box.current) return;
    const seen = new IntersectionObserver(([e]) => { if (!e!.isIntersecting) return; seen.disconnect(); for (const v of ["one", "two"] as const) need(v).catch(() => {}); }, { rootMargin: "300px" });
    seen.observe(box.current);
    return () => { seen.disconnect(); if (player.get().key?.startsWith("landing:")) player.stop(); };
  }, [need]);
  return (
    <section ref={box} className={s.lab} aria-labelledby="lab">
      <div className={s.labHead}>
        <h2 id="lab">Which voice would you believe?</h2>
        <div><p>A practice partner has to sound like someone. In the Voice Lab, two voices say the same words and you choose without knowing which is which.</p><Link href="/lab">Open the Voice Lab</Link></div>
      </div>
      <p className={s.line}>“{LINE}”</p>
      <Voice voice="one" name="A" label="Bulbul, first speaker" bytes={clips.one ?? null} onNeed={() => need("one")} onTrouble={setFailed} />
      <Voice voice="two" name="B" label="Bulbul, second speaker" bytes={clips.two ?? null} onNeed={() => need("two")} onTrouble={setFailed} />
      {failed && <p className={s.labNote} role="alert">The recording didn&apos;t load. Press play to try again.</p>}
      <p className={s.labNote}>Prerecorded with Sarvam&apos;s Bulbul: one model, two speakers. The latest checkpoint of Sarvam&apos;s TTS model isn&apos;t open here yet, so it isn&apos;t played.</p>
    </section>
  );
}

export function Close() {
  return (
    <>
      <section className={s.honest} aria-labelledby="honest">
        <h2 id="honest">Practice, not prediction.</h2>
        <div>
          <p>The people here are invented, and so are their limits. Ananta won&apos;t score your personality, tell you whether you&apos;ll be hired, or claim to know what your manager will say.</p>
          <p>Here, fixed rules choose the words, and the voices were recorded earlier with Sarvam&apos;s Bulbul. The live version, where Sarvam&apos;s models listen and answer, isn&apos;t open to everyone yet.</p>
          <p>Conversations are kept in your browser. Delete one and it is gone.</p>
        </div>
      </section>
      <section className={s.close} aria-label="Start a conversation">
        <Link href="/scenarios/interview">Job interview</Link>
        <Link href="/scenarios/offer">Salary offer</Link>
      </section>
      <footer className={s.foot}>
        <p>Built for the Sarvam AI Year-End Hackathon 2026. An independent entry, not a Sarvam product.</p>
        <nav aria-label="Footer"><Link href="/research">Research</Link><a href="https://github.com/sudeepreddygowni/ananta">Source on GitHub</a><MotionSwitch className={s.still} /></nav>
      </footer>
    </>
  );
}
