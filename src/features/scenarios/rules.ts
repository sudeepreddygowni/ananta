import type { ScenarioId } from "@/schemas";

/** The part of a scenario the engine enforces. A new scenario is a new entry here and in data.ts, not new engine code. */
export type ScenarioRules = {
  /** What the person can cover, in the order the character asks. */
  topics: readonly string[];
  /** Ends the conversation when every topic is covered. */
  completesWhenCovered: boolean;
  maxTurns: number;
  start: { patience: number; trust: number };
  /** Null when nothing is being bargained for. Raises are fractions of the opening figure. */
  bargain: { openingLpa: number; maxMoves: number; maxStep: number; ceiling: readonly [low: number, high: number] } | null;
};

export const RULES: Record<ScenarioId, ScenarioRules> = {
  interview: { topics: ["ownership", "action", "result", "reflection"], completesWhenCovered: true, maxTurns: 10, start: { patience: 7, trust: 5 }, bargain: null },
  offer: { topics: ["salary", "reason", "terms", "timeline"], completesWhenCovered: false, maxTurns: 10, start: { patience: 7, trust: 5 }, bargain: { openingLpa: 9, maxMoves: 3, maxStep: 0.05, ceiling: [0.08, 0.15] } },
};
