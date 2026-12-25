"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayIcon, SourceLabel } from "@/components/ui";
import { ConversationGraph } from "@/features/graph/ConversationGraph";
import { lakh } from "@/features/review/outcome";
import { turnName } from "@/features/simulation/engine/tree";
import { askSpeech } from "@/lib/api";
import { player, useClip } from "@/lib/player";
import { parseWav, peaks } from "@/lib/wav";
import type { VoiceKey } from "@/schemas";
import { SAMPLE, sampleNode } from "./sample";
import s from "./Sections.module.css";

/** The real map component, holding the sample conversation. */
export function MapDemo() {
  const [id, setId] = useState("b2");
  const node = sampleNode(id);
  return (
    <section className={s.map} aria-labelledby="map">
      <ConversationGraph nodes={SAMPLE} focusId={id} onSelect={setId} label="Sample conversation map" className={s.graph} />
      <div className={s.beside}>
        <h2 id="map">Nothing you say is lost.</h2>
        <p className={s.lead}>Go back to any turn and answer it another way. The first answer stays, and so does everything after it.</p>
        <div className={s.turn} aria-live="polite">
          <p className="data">{turnName(SAMPLE, id)}{node.state.offer && `, offer ${lakh(node.state.offer.currentLpa)}`}</p>
          {node.user && <p className={s.you}>{node.user.text}</p>}
          <blockquote>{node.character.text}</blockquote>
        </div>
        <p className={s.small}><SourceLabel>Fixture</SourceLabel> A sample made by the app&apos;s own rules. Choose any turn.</p>
      </div>
    </section>
  );
}

const LINE = "Tell me what happened after that.";
function Voice({ voice, name, label, bytes, onNeed }: { voice: VoiceKey; name: string; label: string; bytes: ArrayBuffer | null; onNeed: () => Promise<ArrayBuffer> }) {
  const key = `landing:${voice}`, clip = useClip(key), on = clip?.status === "playing";
  const bars = useMemo(() => { const wav = bytes && parseWav(bytes); return wav ? peaks(wav.samples, 96) : null; }, [bytes]);
  const at = clip?.duration ? clip.time / clip.duration : 0, top = bars ? Math.max(...bars, 0.01) : 1;
  return (
    <button type="button" className={s.voice} aria-label={`${on ? "Pause" : "Play"} ${name}, ${label}`} onClick={() => (on ? player.pause() : void player.play(key, onNeed).catch(() => {}))}>
      <span className={s.name}><PlayIcon on={on} />{name}</span>
      <svg viewBox="0 0 384 60" preserveAspectRatio="none" aria-hidden="true">{(bars ?? Array.from({ length: 96 }, () => 0)).map((v, i) => { const h = Math.max(1.4, (v / top) * 58); return <rect key={i} x={i * 4 + 0.6} width={2.8} y={30 - h / 2} height={h} opacity={!clip || i / 96 <= at ? 1 : 0.45} />; })}</svg>
      <span className={s.label}>{label}</span>
    </button>
  );
}

export function LabBand() {
  const box = useRef<HTMLElement>(null);
  const [clips, setClips] = useState<Partial<Record<VoiceKey, ArrayBuffer>>>({});
  const waiting = useRef<Partial<Record<VoiceKey, Promise<ArrayBuffer>>>>({});
  const need = useCallback((voice: VoiceKey) => (waiting.current[voice] ??= askSpeech({ text: LINE, language: "en-IN", voice, delivery: "firm", settings: {} }).then((r) => { setClips((c) => ({ ...c, [voice]: r.bytes })); return r.bytes; }).catch((e) => { delete waiting.current[voice]; throw e; })), []);
  useEffect(() => {
    if (!box.current) return;
    const seen = new IntersectionObserver(([e]) => { if (!e!.isIntersecting) return; seen.disconnect(); for (const v of ["stable", "latest"] as const) need(v).catch(() => {}); }, { rootMargin: "300px" });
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
      <Voice voice="stable" name="A" label="Bulbul" bytes={clips.stable ?? null} onNeed={() => need("stable")} />
      <Voice voice="latest" name="B" label="Sarvam's latest TTS model" bytes={clips.latest ?? null} onNeed={() => need("latest")} />
      <p className={s.labNote}>Fixture: today both are generated tones, not Sarvam&apos;s voices. No voice has been compared yet.</p>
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
          <p>This first version runs on fixed rules, with tones for voices. Sarvam&apos;s speech and language models come next.</p>
          <p>Conversations are kept in your browser. Delete one and it is gone.</p>
        </div>
      </section>
      <section className={s.close} aria-label="Start a conversation">
        <Link href="/scenarios?scenario=interview">Job interview</Link>
        <Link href="/scenarios?scenario=offer">Salary offer</Link>
      </section>
      <footer className={s.foot}>
        <p>Built for the Sarvam AI Year-End Hackathon 2026. An independent entry, not a Sarvam product.</p>
        <nav aria-label="Footer"><Link href="/research">Research</Link><a href="https://github.com/sudeepreddygowni/ananta">Source on GitHub</a></nav>
      </footer>
    </>
  );
}
