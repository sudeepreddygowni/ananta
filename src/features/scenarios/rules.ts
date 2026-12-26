import type { ScenarioId } from "@/schemas";

/** The ready-made scenarios that end once everything has been covered. */
export type TalkId = Exclude<ScenarioId, "interview" | "offer" | "own">;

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

/** A conversation that ends when everything has been covered, with nothing bargained for. */
const talk = (...topics: string[]): ScenarioRules => ({ topics, completesWhenCovered: true, maxTurns: 10, start: { patience: 7, trust: 5 }, bargain: null });

export const RULES: Record<ScenarioId, ScenarioRules> = {
  interview: { topics: ["ownership", "action", "result", "reflection"], completesWhenCovered: true, maxTurns: 10, start: { patience: 7, trust: 5 }, bargain: null },
  offer: { topics: ["salary", "reason", "terms", "timeline"], completesWhenCovered: false, maxTurns: 10, start: { patience: 7, trust: 5 }, bargain: { openingLpa: 9, maxMoves: 3, maxStep: 0.05, ceiling: [0.08, 0.15] } },
  technical: talk("design", "choice", "failure", "scale"),
  scope: talk("need", "impact", "boundary", "option"),
  viva: talk("question", "method", "finding", "limits"),
  admission: talk("why", "done", "here", "next"),
  pitch: talk("problem", "answer", "proof", "ask"),
  discovery: talk("today", "cost", "decision", "step"),
  introduction: { ...talk("who", "detail", "back"), maxTurns: 8, start: { patience: 9, trust: 6 } },
  misunderstanding: { ...talk("hear", "happened", "own", "repair"), start: { patience: 6, trust: 4 } },
  audience: talk("answer", "support", "unknown", "point"),
  own: talk("ask", "reason", "pushback", "next"),
};
