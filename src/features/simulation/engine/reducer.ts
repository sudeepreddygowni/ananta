import { RULES, type ScenarioRules } from "@/features/scenarios/rules";
import { rng } from "@/lib/rng";
import type { ModelTurn, ScenarioId, ScenarioState } from "@/schemas";

export const TOPICS = Object.fromEntries(Object.entries(RULES).map(([id, r]) => [id, r.topics])) as Record<ScenarioId, readonly string[]>;
export const MAX_TURNS = RULES.interview.maxTurns;
export const maxTurnsOf = (id: ScenarioId) => RULES[id].maxTurns;
export const { openingLpa: OPENING_LPA, maxMoves: MAX_MOVES, maxStep: MAX_STEP } = RULES.offer.bargain!;

export type Violation = "ended" | "no-reason" | "step" | "lowered" | "moves" | "ceiling";
export type TurnContext = { scenarioId: ScenarioId; seed: number; nodeId: string; userText: string };
export type TurnResult = { ok: true; state: ScenarioState } | { ok: false; violation: Violation };

const EPS = 1e-9;
const clamp = (n: number) => Math.min(10, Math.max(0, n));
const plain = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

/** Values the person never sees during a session. Fixed by the seed, so every branch shares them. */
export function limitsOf(rules: ScenarioRules, seed: number): { ceilingLpa: number } | null {
  if (!rules.bargain) return null;
  const { openingLpa, ceiling: [low, high] } = rules.bargain;
  const raise = low + rng(seed)() * (high - low);
  const cents = Math.ceil(openingLpa * 100 * (1 + low) - EPS); // never rounds below the lowest ceiling
  return { ceilingLpa: Math.max(cents, Math.floor(openingLpa * (1 + raise) * 100)) / 100 };
}
export const hiddenLimits = (scenarioId: ScenarioId, seed: number) => limitsOf(RULES[scenarioId], seed);

export const startOf = (rules: ScenarioRules): ScenarioState => ({
  turn: 0, phase: "opening", ...rules.start, topicsCovered: [], facts: [],
  offer: rules.bargain ? { currentLpa: rules.bargain.openingLpa, movesUsed: 0 } : null, outcome: "open",
});
export const initialState = (scenarioId: ScenarioId) => startOf(RULES[scenarioId]);

/** The model proposes, the engine decides. Pure: no clock, no randomness, no mutation. */
export const applyTurn = (prev: ScenarioState, turn: ModelTurn, { scenarioId, ...ctx }: TurnContext) => applyRules(RULES[scenarioId], prev, turn, ctx);

export function applyRules(rules: ScenarioRules, prev: ScenarioState, turn: ModelTurn, ctx: Omit<TurnContext, "scenarioId">): TurnResult {
  if (prev.outcome !== "open") return { ok: false, violation: "ended" };
  const p = turn.proposal;

  let offer = prev.offer;
  if (offer && p.offerLpa !== null && p.offerLpa !== offer.currentLpa) {
    const violation = checkOffer(rules, offer, p.offerLpa, p.reasonGiven, ctx.seed);
    if (violation) return { ok: false, violation };
    offer = { currentLpa: p.offerLpa, movesUsed: offer.movesUsed + 1 };
  }

  const topicsCovered = rules.topics.filter((t) => prev.topicsCovered.includes(t) || p.topicsCovered.includes(t));
  const said = plain(ctx.userText);
  const facts = [...prev.facts];
  for (const f of p.newFacts) if (plain(f.quote) && said.includes(plain(f.quote)) && !facts.some((x) => plain(x.quote) === plain(f.quote))) facts.push({ ...f, nodeId: ctx.nodeId });
  const next = { turn: prev.turn + 1, patience: clamp(prev.patience + p.patienceDelta), trust: clamp(prev.trust + p.trustDelta), topicsCovered, facts, offer };
  const outcome = decideOutcome(rules, next, p);
  return { ok: true, state: { ...next, outcome, phase: decidePhase(rules, next, outcome) } };
}

function checkOffer(rules: ScenarioRules, offer: NonNullable<ScenarioState["offer"]>, to: number, reason: ModelTurn["proposal"]["reasonGiven"], seed: number): Violation | null {
  const { maxMoves, maxStep } = rules.bargain!;
  if (to < offer.currentLpa) return "lowered";
  if (!reason || reason === "none") return "no-reason";
  if (offer.movesUsed >= maxMoves) return "moves";
  if (to > offer.currentLpa * (1 + maxStep) + EPS) return "step";
  if (to > limitsOf(rules, seed)!.ceilingLpa + EPS) return "ceiling";
  return null;
}

type Next = Omit<ScenarioState, "outcome" | "phase">;

function decideOutcome(rules: ScenarioRules, s: Next, p: ModelTurn["proposal"]): ScenarioState["outcome"] {
  if (rules.bargain && p.userDecision !== "none") return p.userDecision;
  if (rules.completesWhenCovered && s.topicsCovered.length === rules.topics.length) return "completed";
  if (s.patience === 0) return "ended-early";
  return s.turn >= rules.maxTurns ? "turn-limit" : "open";
}

function decidePhase(rules: ScenarioRules, s: Next, outcome: ScenarioState["outcome"]): ScenarioState["phase"] {
  if (outcome !== "open") return "ended";
  if (s.turn >= rules.maxTurns - 2 || s.topicsCovered.length === rules.topics.length - 1) return "close";
  return s.patience <= 4 ? "challenge" : "probe";
}
