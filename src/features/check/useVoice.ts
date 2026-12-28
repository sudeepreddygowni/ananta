"use client";
import { useCallback, useState } from "react";
import { useRecorder } from "@/features/simulation/useRecorder";
import { askHear, type Via } from "@/lib/api";
import { MAX_SECONDS, PROBLEMS } from "@/lib/recorder";
import { MAX_TEXT, type CheckLanguage } from "@/schemas/check";
import { problemOf } from "./steps";
import { say, type Word } from "./words";

const OURS = new Set<string>(Object.values(PROBLEMS));
/** One spoken answer, turned into words by the live service. The sound is sent once and kept nowhere. */
export function useVoice(language: CheckLanguage, u: CheckLanguage, via: Via | null, onWords: (text: string) => void) {
  const [word, setWord] = useState<Word | null>(null);
  const read = useCallback(async (wav: ArrayBuffer) => {
    setWord(null); if (via?.source !== "live") { setWord("err_closed"); return null; }
    try { const { text, durationSec } = await askHear(wav, language, via); if (durationSec >= MAX_SECONDS || text.trim().length > MAX_TEXT) { onWords(""); setWord("long"); } else if (text.trim()) onWords(text.trim()); else setWord("nothing"); } catch (e) { setWord(problemOf(e)); }
    return null;
  }, [language, via, onWords]);
  const rec = useRecorder(read);
  // What a browser says about its microphone is in English, so a sentence in their language comes first.
  const problem = word ? say(word, u) : rec.problem && OURS.has(rec.problem) ? say("micproblem", u) : null;
  return { rec: { ...rec, start: () => { setWord(null); return rec.start(); } }, problem, detail: !word && rec.problem && OURS.has(rec.problem) ? rec.problem : null };
}
