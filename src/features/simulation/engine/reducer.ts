import { rng } from "@/lib/rng";
import type { ModelTurn, ScenarioId, ScenarioState } from "@/schemas";

export const MAX_TURNS = 10;
export const MAX_MOVES = 3;
export const MAX_STEP = 0.05;
export const OPENING_LPA = 9;
export const TOPICS: Record<ScenarioId, readonly string[]> = {
  interview: ["ownership", "action", "result", "reflection"],
  offer: ["salary", "reason", "terms", "timeline"],
};

export type Violation = "ended" | "no-reason" | "step" | "lowered" | "moves" | "ceiling";
export type TurnContext = { scenarioId: ScenarioId; seed: number; nodeId: string; userText: string };
export type TurnResult = { ok: true; state: ScenarioState } | { ok: false; violation: Violation };

const EPS = 1e-9;
const clamp = (n: number) => Math.min(10, Math.max(0, n));
const plain = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

/** Values the person never sees during a session. Fixed by the seed, so every branch shares them. */
export function hiddenLimits(scenarioId: ScenarioId, seed: number): { ceilingLpa: number } | null {
  if (scenarioId !== "offer") return null;
  const raise = 0.08 + rng(seed)() * 0.07;
  const cents = Math.ceil(OPENING_LPA * 108 - EPS); // never rounds below 8%
  return { ceilingLpa: Math.max(cents, Math.floor(OPENING_LPA * (1 + raise) * 100)) / 100 };
}

export function initialState(scenarioId: ScenarioId): ScenarioState {
  return {
    turn: 0, phase: "opening", patience: 7, trust: 5, topicsCovered: [], facts: [],
    offer: scenarioId === "offer" ? { currentLpa: OPENING_LPA, movesUsed: 0 } : null, outcome: "open",
  };
}

/** The model proposes, the engine decides. Pure: no clock, no randomness, no mutation. */
export function applyTurn(prev: ScenarioState, turn: ModelTurn, ctx: TurnContext): TurnResult {
  if (prev.outcome !== "open") return { ok: false, violation: "ended" };
  const p = turn.proposal;

  let offer = prev.offer;
  if (offer && p.offerLpa !== null && p.offerLpa !== offer.currentLpa) {
    const violation = checkOffer(offer, p.offerLpa, p.reasonGiven, ctx);
    if (violation) return { ok: false, violation };
    offer = { currentLpa: p.offerLpa, movesUsed: offer.movesUsed + 1 };
  }

  const known = TOPICS[ctx.scenarioId];
  const topicsCovered = known.filter((t) => prev.topicsCovered.includes(t) || p.topicsCovered.includes(t));
  const said = plain(ctx.userText);
  const facts = [
    ...prev.facts,
    ...p.newFacts.filter((f) => plain(f.quote) && said.includes(plain(f.quote))).map((f) => ({ ...f, nodeId: ctx.nodeId })),
  ];
  const next = { turn: prev.turn + 1, patience: clamp(prev.patience + p.patienceDelta), trust: clamp(prev.trust + p.trustDelta), topicsCovered, facts, offer };
  const outcome = decideOutcome(ctx.scenarioId, next, p);
  return { ok: true, state: { ...next, outcome, phase: decidePhase(next, outcome) } };
}

function checkOffer(offer: NonNullable<ScenarioState["offer"]>, to: number, reason: ModelTurn["proposal"]["reasonGiven"], ctx: TurnContext): Violation | null {
  if (to < offer.currentLpa) return "lowered";
  if (!reason || reason === "none") return "no-reason";
  if (offer.movesUsed >= MAX_MOVES) return "moves";
  if (to > offer.currentLpa * (1 + MAX_STEP) + EPS) return "step";
  if (to > hiddenLimits("offer", ctx.seed)!.ceilingLpa + EPS) return "ceiling";
  return null;
}

type Next = Omit<ScenarioState, "outcome" | "phase">;

function decideOutcome(scenarioId: ScenarioId, s: Next, p: ModelTurn["proposal"]): ScenarioState["outcome"] {
  if (scenarioId === "offer" && p.userDecision !== "none") return p.userDecision;
  if (scenarioId === "interview" && s.topicsCovered.length === TOPICS.interview.length) return "completed";
  if (s.patience === 0) return "ended-early";
  return s.turn >= MAX_TURNS ? "turn-limit" : "open";
}

function decidePhase(s: Next, outcome: ScenarioState["outcome"]): ScenarioState["phase"] {
  if (outcome !== "open") return "ended";
  if (s.turn >= MAX_TURNS - 2 || s.topicsCovered.length === 3) return "close";
  return s.patience <= 4 ? "challenge" : "probe";
}
