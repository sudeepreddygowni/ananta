import type { ConversationNode, ModelTurn, ScenarioState } from "@/schemas";

export const turn = (over: Partial<ModelTurn> = {}, proposal: Partial<ModelTurn["proposal"]> = {}): ModelTurn => ({
  dialogue: "Go on.", delivery: "neutral", followUpIntent: "probe", ...over,
  proposal: { patienceDelta: 0, trustDelta: 0, topicsCovered: [], newFacts: [], offerLpa: null, reasonGiven: null, userDecision: "none", wantsToEnd: false, ...proposal },
});

export const state = (over: Partial<ScenarioState> = {}): ScenarioState => ({
  turn: 0, phase: "opening", patience: 7, trust: 5, topicsCovered: [], facts: [], offer: null, outcome: "open", ...over,
});

let clock = 0;
export const node = (id: string, parentId: string | null, over: Partial<ConversationNode> = {}): ConversationNode => ({
  id, sessionId: "s1", parentId, createdAt: new Date(Date.UTC(2026, 11, 25, 0, 0, clock++)).toISOString(),
  branch: { kind: "main", forkedFrom: null },
  user: parentId ? { text: `reply ${id}`, input: "text" } : null,
  character: { text: `line ${id}`, delivery: "neutral" },
  state: state(), speech: [], judgements: [], source: "fixture", ...over,
});
