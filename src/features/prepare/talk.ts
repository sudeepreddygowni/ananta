import { hash } from "@/lib/rng";
import type { ScenarioId, SessionSettings } from "@/schemas";
import type { Preparation, Topic } from "@/schemas/prepare";
import { ticked } from "./preparation";

const ENGLISH = /\b(?:the|and|we|you|my|our|this|that|for|of|can|what|when|have|with|would|because|it's|i'll|i'm)\b/gi;
/** Our own rules read English only. Hindi in Latin letters is not English, so it takes two plain English words to count. */
const readsEnglish = (text: string) => !/[\p{Script=Devanagari}\p{Script=Telugu}]/u.test(text) && new Set(text.toLowerCase().match(ENGLISH)).size >= 2;

/** What goes along with an answer when we ask for notes on it: what they told us, and the lines they ticked. */
export const settingsFor = (p: Preparation, answer: string): SessionSettings => ({
  scenarioId: "own", language: p.situation.language, inputLanguage: readsEnglish(answer) ? "en-IN" : p.situation.language, characterId: p.speaker === "two" ? "own-b" : "own-a", difficulty: "firm", seed: hash(p.id),
  own: { who: p.situation.who, want: p.situation.want, facts: p.situation.facts, lines: ticked(p).slice(0, 8).map((l) => l.text) },
});

/** A ready-made conversation on much the same subject. Null where none of ours is close. */
export const SIMILAR: Record<Topic, ScenarioId | null> = { raise: "offer", "more-work": "scope", late: "scope", leaving: null, other: null };
