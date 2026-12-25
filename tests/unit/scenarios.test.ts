import { describe, expect, it } from "vitest";
import { inventsFigures, placeholders } from "@/features/assist/placeholders";
import { stageOf } from "@/features/assist/stage";
import { EXPLAINED_IN, PLAYABLE } from "@/features/languages/registry";
import { BRIEFS } from "@/features/scenarios/briefs";
import { DIMENSIONS, MODES, modeOf, openingLine, SCENARIOS } from "@/features/scenarios/data";
import { explainQuestion } from "@/features/scenarios/explanations";
import { RULES, type ScenarioRules } from "@/features/scenarios/rules";
import { applyRules, initialState, startOf } from "@/features/simulation/engine/reducer";
import { newSession } from "@/features/simulation/session";
import { mockProviders } from "@/providers/mock";
import { ScenarioId, Session } from "@/schemas";
import { state, turn } from "../helpers";

const ids = ScenarioId.options;
describe("every scenario is complete", () => {
  it.each(ids)("%s has rules, a brief, characters, openings and all five kinds of feedback", (id) => {
    const s = SCENARIOS[id];
    expect(RULES[id].topics.length).toBeGreaterThan(2); expect(BRIEFS[id].knows.length && BRIEFS[id].never.length).toBeGreaterThan(0);
    for (const c of s.characters) for (const language of PLAYABLE) expect(openingLine({ characterId: c.id, language }).length).toBeGreaterThan(20);
    expect(new Set(s.questions.map((q) => q.dimension))).toEqual(new Set(Object.keys(DIMENSIONS)));
    expect(s.questions.every((q) => q.test.endsWith("?") && q.tip)).toBe(true);
  });
  it("never asks about feelings, personality or the voice", () => {
    expect(JSON.stringify(ids.map((id) => SCENARIOS[id].questions))).not.toMatch(/confiden|nervous|emotion|personality|accent|tone of voice|honest/i);
  });
  it("explains each question in every language we offer", () => {
    for (const language of EXPLAINED_IN) for (const id of ids) for (const q of SCENARIOS[id].questions) {
      const { label, tip } = explainQuestion(q, language); expect(label && tip).toBeTruthy();
      if (language !== "en-IN") expect(label, `${language} ${q.id}`).not.toBe(q.label);
    }
  });
});

describe("the engine runs a scenario it has never seen", () => {
  const complaint: ScenarioRules = { topics: ["what", "when", "ask"], completesWhenCovered: true, maxTurns: 4, start: { patience: 3, trust: 5 }, bargain: null };
  const step = (s: ReturnType<typeof startOf>, topics: string[], patienceDelta = 0) => { const r = applyRules(complaint, s, turn({}, { topicsCovered: topics, patienceDelta }), { seed: 1, nodeId: "n", userText: "x" }); if (!r.ok) throw new Error(r.violation); return r.state; };
  it("completes, ignores topics it does not have, and stops at its own limit", () => {
    expect(step(step(startOf(complaint), ["what", "ownership"]), ["when", "ask"])).toMatchObject({ outcome: "completed", topicsCovered: ["what", "when", "ask"], offer: null });
    expect(step(startOf(complaint), [], -2).patience).toBe(1); let s = startOf(complaint); for (let i = 0; i < 4; i++) s = step(s, []); expect(s.outcome).toBe("turn-limit");
  });
});

describe("modes", () => {
  it("get harder in order, and older conversations count as practice", () => { expect(MODES.map((m) => m.difficulty)).toEqual(["steady", "firm", "tough"]); expect(modeOf({})).toBe("practice"); });
  it("ask a different, harder question in Challenge", async () => {
    const base = { scenarioId: "interview", language: "en-IN", characterId: "meera", difficulty: "tough", seed: 3 } as const, reply = "I rewrote the part that collected the data myself.";
    const ask = (mode: "practice" | "challenge") => mockProviders.character.respond({ settings: { ...base, mode }, history: [{ user: null, character: "x" }], state: initialState("interview"), reply });
    const [practice, challenge] = [await ask("practice"), await ask("challenge")];
    expect(challenge.dialogue).not.toBe(practice.dialogue); expect(challenge.dialogue).toMatch(/reject/); expect(challenge.proposal).toEqual(practice.proposal);
  });
});

describe("saved conversations", () => {
  it("keep the four languages and the mode, and older ones still open", () => {
    const { session } = newSession({ scenarioId: "offer", language: "en-IN", characterId: "kavya", difficulty: "firm", voice: "stable", mode: "guided", explanationLanguage: "te-IN" }, 1);
    expect(Session.parse(session)).toMatchObject({ mode: "guided", explanationLanguage: "te-IN", language: "en-IN" });
    const { mode: _, explanationLanguage: __, ...old } = session; expect(Session.safeParse(old).success).toBe(true);
  });
  it("cannot be started in a language without lines", () => expect(() => newSession({ scenarioId: "offer", language: "te-IN", characterId: "kavya", difficulty: "firm", voice: "stable" }, 1)).toThrow());
});

describe("suggestions", () => {
  it("find the gaps, once each, in any script", () => expect(placeholders("I [did it] by [మీ పని] and [did it].")).toEqual(["did it", "మీ పని"]));
  it("spot a figure nobody gave, in any digits", () => {
    expect(inventsFigures("I saved 40%", "cut it by 40%")).toBe(false); expect(inventsFigures("₹10,50,000", "1050000")).toBe(false);
    expect(inventsFigures("saved 41 hours", "cut it by 40%")).toBe(true); expect(inventsFigures("४१ घंटे", "40")).toBe(true);
  });
  it("contain no invented figures in any fixture", async () => {
    for (const scenarioId of ids) for (const language of PLAYABLE) for (const topics of [[], ["ownership"], ["reason"], ["reason", "terms"]]) {
      const h = await mockProviders.assistant.suggest({ settings: { scenarioId, language, characterId: "x", difficulty: "firm", seed: 1 }, state: { ...initialState(scenarioId), topicsCovered: topics }, previousLine: "x", draft: "", explainIn: "en-IN" });
      for (const s of h.suggestions) { expect(inventsFigures(s.text, "")).toBe(false); expect(s.needs.length).toBeGreaterThan(0); }
    }
  });
  it("follow the state of this branch only", () => {
    expect(stageOf("interview", state({ topicsCovered: ["ownership", "action"] }))).toBe("result");
    expect(stageOf("offer", state({ topicsCovered: ["reason"], offer: { currentLpa: 9.4, movesUsed: 1 } }))).toBe("another");
  });
});
