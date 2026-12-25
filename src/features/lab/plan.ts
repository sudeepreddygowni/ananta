import { languageName, supports } from "@/features/languages/registry";
import type { Condition, Language } from "@/schemas";
import type { Script } from "./scripts";

/** What the study measures, and how. A listener never knows which voice they hear. Nothing here has been measured yet. */
export type Measure = { id: string; label: string; by: "listener" | "clock" | "counter"; blind: boolean; how: string; scripts: string[] };
export const MEASURES: Measure[] = [
  { id: "pronunciation", label: "Pronunciation", by: "listener", blind: true, how: "Mark each word that sounds wrong. A fluent speaker decides.", scripts: ["EN-3", "HI-3"] },
  { id: "numbers", label: "Numbers, money and dates", by: "listener", blind: true, how: "Write down the figures you hear. Compare with the script.", scripts: ["EN-2", "EN-3", "HI-2"] },
  { id: "switching", label: "Switching between Hindi and English", by: "listener", blind: true, how: "Mark where the change of language sounds broken.", scripts: ["MX-1", "MX-2", "MX-3", "MX-4"] },
  { id: "naturalness", label: "Naturalness", by: "listener", blind: true, how: "Choose first, second or no difference.", scripts: ["EN-1", "HI-1", "MX-1"] },
  { id: "delivery", label: "Delivery you can hear", by: "listener", blind: true, how: "Say which clip sounds warmer, firmer or more hesitant. This describes the clip, not a feeling the voice has.", scripts: ["EN-4", "HI-4"] },
  { id: "latency", label: "Time until the clip arrives", by: "clock", blind: false, how: "Median and slowest of at least five requests, on the same network.", scripts: [] },
  { id: "reliability", label: "Failed or unusable clips", by: "counter", blind: false, how: "Failures out of attempts, with the reason. No retries.", scripts: [] },
  { id: "cost", label: "Estimated cost", by: "counter", blind: false, how: "Characters multiplied by the published price. Checked against the dashboard.", scripts: [] },
];

/** What differs between the two sides. Two voices need not share controls, so across voices only shared settings are compared. */
export function compare(a: Condition, b: Condition): string[] {
  const sameVoice = a.voice === b.voice;
  const keys = [...new Set([...Object.keys(a.settings), ...Object.keys(b.settings)])].filter((k) => sameVoice || (k in a.settings && k in b.settings));
  return [...(sameVoice ? [] : ["voice"]), ...((a.speaker ?? "one") === (b.speaker ?? "one") ? [] : ["speaker"]), ...(a.delivery === b.delivery ? [] : ["delivery"]), ...keys.filter((k) => a.settings[k] !== b.settings[k])];
}

const STABLE_PER_1000 = 2; // ₹2 per 1,000 characters, read 25 December 2026
export type RunPlan = { clips: number; credits: number | null; unconfirmed: string[]; problems: string[] };

/** Checks a run before anything is spent. Every script is spoken once by each side. */
export function planRun(scripts: Script[], a: Condition, b: Condition, latestPer1000: number | null, latestLanguages: readonly Language[] = []): RunPlan {
  const chars = scripts.reduce((n, s) => n + s.text.length, 0), differs = compare(a, b), sides = [a, b];
  const prices = sides.map((c) => (c.voice === "stable" ? STABLE_PER_1000 : latestPer1000));
  const known = prices.filter((p) => p !== null);
  const languages = [...new Set(scripts.map((s) => s.language))];
  return {
    clips: scripts.length * 2,
    credits: known.length === 2 ? (chars * (known[0]! + known[1]!)) / 1000 : null,
    unconfirmed: languages.filter((l) => sides.some((c) => !supports(l, c.voice, latestLanguages))).map(languageName),
    problems: [
      ...(differs.length === 0 ? ["Both sides are the same, so there is nothing to compare."] : []),
      ...(differs.length > 1 ? [`More than one thing changes: ${differs.join(", ")}. A difference could not be traced to either.`] : []),
      ...(known.length < 2 ? ["The price of the latest checkpoint of Sarvam's TTS model is not known, so this run cannot be costed."] : []),
    ],
  };
}
