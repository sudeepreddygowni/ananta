import { nounOf } from "@/features/scenarios/data";
import { OPENING_LPA, TOPICS } from "@/features/simulation/engine/reducer";
import type { ScenarioId, ScenarioState } from "@/schemas";

export const lakh = (n: number) => `₹${Number(n.toFixed(2))} lakh`;
const turns = (n: number) => `${n} turn${n === 1 ? "" : "s"}`;

/** One factual sentence. No score, no praise. */
export function outcomeSentence(scenarioId: ScenarioId, s: ScenarioState): string {
  if (scenarioId === "offer" && s.offer) {
    const now = lakh(s.offer.currentLpa);
    const moved = s.offer.currentLpa === OPENING_LPA ? `The offer did not move in ${turns(s.turn)}.` : `The offer moved from ${lakh(OPENING_LPA)} in ${turns(s.turn)}.`;
    const what = { accepted: `You accepted ${now}.`, declined: `You declined ${now}.`, "ended-early": `They ended the call at ${now}.`, "turn-limit": `Time ran out at ${now}.`, completed: `You finished at ${now}.`, open: `Not finished. The offer is ${now}.` }[s.outcome];
    return `${what} ${moved}`;
  }
  const all = TOPICS[scenarioId].length, n = s.topicsCovered.length;
  if (s.outcome === "completed") return `You covered all ${all} topics in ${turns(s.turn)}.`;
  if (s.outcome === "ended-early") return `They ended the ${nounOf(scenarioId)} after ${turns(s.turn)}. You covered ${n} of ${all} topics.`;
  if (s.outcome === "turn-limit") return `Time ran out after ${turns(s.turn)}. You covered ${n} of ${all} topics.`;
  return `Not finished. You covered ${n} of ${all} topics in ${turns(s.turn)}.`;
}
