"use client";
import { useEffect, useRef, useState } from "react";
import { FineIcon } from "@/components/icons";
import { languageName, supports } from "@/features/languages/registry";
import { speakerOf } from "@/features/languages/voices";
import { CallError, FIXTURE } from "@/lib/api";
import { estimateSpeechCredits } from "@/lib/estimate";
import { hasMarkup } from "@/lib/markup";
import { player, useRate } from "@/lib/player";
import { audioKey, canHear, speak } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { Condition, Source } from "@/schemas";
import { AudioPlayer, PlayLine } from "./AudioPlayer";
import { labVia, speakerLabel, type Voices } from "./describe";
import { metaClass } from "./Controls";
import { SpeakerPick } from "./Panel";
import { DRAFT, isDraft, recordedLine, ScriptEditor, type Line } from "./ScriptEditor";
import s from "./Studio.module.css";

/** Live clips made here are kept under one owner, so the same words in the same voice are never paid for twice. */
const OWNER = "studio";
/** A sound, and exactly the words, voice and settings it belongs to. It is never shown under any others. */
type Take = { want: string; bytes: ArrayBuffer; credits: number | null };

export function Studio({ source, voices, line, setLine, voice: c, setVoice, onSound }: { source: Source; voices: Voices; line: Line; setLine: (l: Line) => void; voice: Condition; setVoice: (c: Condition) => void; onSound: (x: (ArrayBuffer | null)[]) => void }) {
  const [take, setTake] = useState<Take | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<{ want: string; text: string } | null>(null), [attempt, setAttempt] = useState(0);
  const rate = useRate();
  const live = source === "live", text = line.text.trim(), language = line.language, said = { text, language, ...c }, want = JSON.stringify([source, said]);
  const ready = take?.want === want ? take : null, error = problem?.want === want ? problem.text : null;
  const model = voices.find((v) => v.key === c.voice)!, able = !live || supports(language, c.voice, voices.find((v) => v.key === "latest")?.languages ?? []);
  const recorded = canHear(said, FIXTURE), price = estimateSpeechCredits(text.length, c.voice);

  const bytes = ready?.bytes ?? null; useEffect(() => { onSound([bytes]); }, [bytes, onSound]);
  // The sound of the last choice must not go on under a new one.
  useEffect(() => { player.stop(); }, [want]);
  // Recordings are free, so they load by themselves. Live, this only looks for a clip already paid for in this browser.
  const now = useRef(said); useEffect(() => { now.current = said; });
  const canLoad = !ready && !!text && (live ? able : recorded);
  useEffect(() => {
    if (!canLoad) return;
    let on = true;
    const wait = setTimeout(async () => {
      try {
        const bytes = live ? await (await getStore()).getAudio(audioKey(OWNER, now.current)) : (await speak("lab", now.current, FIXTURE)).bytes;
        if (on && bytes) { setTake({ want, bytes, credits: null }); setProblem(null); }
      } catch { if (on && !live) setProblem({ want, text: "The recording didn't load. Check your connection and try again." }); }
    }, 120);
    return () => { on = false; clearTimeout(wait); };
  }, [canLoad, live, want, attempt]);

  /** Costs credits, so it runs only on a press, once, and never again by itself. */
  const generate = async () => {
    if (hasMarkup(text)) { setProblem({ want, text: "Brackets and tags can't be spoken. Take them out and choose a delivery instead." }); return; }
    setBusy(true); setProblem(null); player.stop();
    try { const v = await speak(OWNER, said, labVia("live")); setTake({ want, bytes: v.bytes, credits: v.costMilli / 1000 }); }
    catch (e) { setProblem({ want, text: e instanceof CallError ? e.message : "The clip couldn't be kept in this browser. Free some space before you try again." }); }
    setBusy(false);
  };

  const id = `studio:${want}`, name = c.voice === "stable" ? speakerOf(language, c.speaker).name : speakerLabel(c, language);
  // The unreleased model's sound stays private, so it can be heard but not saved.
  const file = c.voice === "stable" ? `ananta-${line.id}-${name.toLowerCase()}${live ? "" : "-prerecorded"}.wav` : undefined;
  const cost = price === null ? "The price of Sarvam's latest TTS model is not published, so the cost can't be shown." : `About ${price.toFixed(2)} credits.`;
  const message = busy ? "Making the clip. This can take a few seconds." : !text ? "Write something, or choose a line above."
    : live ? (able ? `Nothing made for these words yet. ${cost}` : `${model.label} can't speak ${languageName(language)}. No other language or voice will be used instead.`)
    : recorded ? "Loading the recording" : "These words haven't been recorded. This version plays the ready lines only.";
  return (
    <div className={s.studio}>
      <ScriptEditor line={line} onChange={setLine} live={live} label="Text to speak" tall>
        <div className={s.speaker}>
          <SpeakerPick label="Speaker" kind="speaker" language={language} value={c} set={setVoice} bytes={ready?.bytes ?? null} />
          <span className={metaClass}><FineIcon name="gauge" size={13} /><span className="sr">Listening speed </span>{rate}x</span>
          <span className={metaClass}><FineIcon name="wavebox" size={13} />{live ? "Live voice" : "Prerecorded"}</span>
          {isDraft(line) && <span className={`${metaClass} ${s.draft}`}>{DRAFT}</span>}
          {live && ready && <span className={metaClass}>{ready.credits === null ? "Made earlier. Playing it is free" : `${ready.credits.toFixed(3)} credits. Playing it again is free`}</span>}
        </div>
      </ScriptEditor>
      <section className={s.card} aria-label="Player">
        {error ? <p className={s.said} role="alert">{error}</p> : <AudioPlayer id={id} bytes={ready?.bytes ?? null} name="the line" waiting={message} file={file} />}
        <hr className={s.rule} />
        {ready ? <PlayLine id={id} bytes={ready.bytes} className={s.primary} />
          : live ? <button type="button" className={s.primary} onClick={() => void generate()} disabled={busy || !text || !able}>{busy ? "Generating" : "Generate speech"}</button>
          : error ? <button type="button" className={s.primary} onClick={() => { setProblem(null); setAttempt((n) => n + 1); }}>Try again</button>
          : text && recorded ? <PlayLine id={id} bytes={null} className={s.primary} />
          : <button type="button" className={s.primary} onClick={() => setLine(recordedLine(language))}>Use a recorded line</button>}
      </section>
    </div>
  );
}
