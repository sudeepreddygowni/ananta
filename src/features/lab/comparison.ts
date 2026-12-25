import { speakerOf } from "@/features/languages/voices";
import type { Condition, Experiment, Language } from "@/schemas";
import { csv } from "./blind";

/** The four things a listener can rate. Each describes the clip, never the person listening or a feeling the voice has. */
export const RATINGS = [
  { id: "natural", label: "Naturalness", low: "Like a machine", high: "Like a person" },
  { id: "clarity", label: "Clarity", low: "Unclear", high: "Clear" },
  { id: "words", label: "Pronunciation", low: "Many wrong", high: "All correct" },
  { id: "expressive", label: "Expressiveness", low: "Flat", high: "Expressive" },
] as const;

const modelOf = (c: Condition) => (c.voice === "stable" ? "Bulbul" : "The latest checkpoint of Sarvam's TTS model");
/** Sarvam publishes the names of Bulbul's speakers. The latest model's are private, so they are only counted. */
export const nameOf = (c: Condition, language: Language) => (c.voice === "stable" ? speakerOf(language, c.speaker).name : c.speaker === "two" ? "second" : "first");

export const isRated = (x: Experiment) => { const e = x.evaluation; return !!e && !!(e.preferred || e.note || [e.a, e.b].some((r) => Object.values(r).some((v) => v !== undefined))); };

const HEAD = ["experiment", "script", "language", "side", "model", "speaker", "delivery", "settings", "chars", "audio_sec", "latency_ms", "bytes", "credits", ...RATINGS.map((r) => r.id), "preferred", "blind", "note", "created_at", "source"];
export const comparisonCsv = (list: Experiment[]) => csv([HEAD, ...list.flatMap((x) => (["a", "b"] as const).map((k) => {
  const c = x[k], e = x.evaluation, live = c.source === "live";
  return [x.id, x.scriptId, x.language, k, modelOf(c.condition), nameOf(c.condition, x.language), c.condition.delivery, JSON.stringify(c.condition.settings), c.chars, c.audioSec, live ? Math.round(c.latencyMs) : "", c.bytes, live ? c.creditsEstimated : "",
    ...RATINGS.map((r) => e?.[k][r.id] ?? ""), e?.preferred ? (e.preferred === "none" ? "no difference" : e.preferred === k ? "yes" : "no") : "", e ? "no" : "", e?.note ?? "", x.createdAt, c.source];
}))]);

export const comparisonExport = (list: Experiment[]) => ({
  format: "ananta.comparison", version: 2, exportedAt: new Date().toISOString(),
  notice: [
    list.some((x) => x.a.source === "live") && "Live clips are AI voices made by Sarvam models. Timings include this browser's network. Credits are worked out from length, not read from the provider.",
    list.some((x) => x.a.source !== "live") && "Recorded clips were made earlier with Sarvam's Bulbul. Nothing was generated for them. Their times and sizes describe this browser loading a file, not a model.",
    list.some((x) => x.evaluation) && "Ratings are one listener's opinion and not blind: the listener could see which voice was which. They are not a finding.",
  ].filter(Boolean).join(" "),
  experiments: list,
});
