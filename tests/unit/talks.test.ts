import { describe, expect, it } from "vitest";
import { inventsFigures } from "@/features/assist/placeholders";
import { explainedInSample, plan, sampledIn } from "@/features/languages/registry";
import { CATALOGUE, SCENARIOS } from "@/features/scenarios/data";
import { openingLine } from "@/features/scenarios/openings";
import { RULES } from "@/features/scenarios/rules";
import { sampleReply } from "@/features/scenarios/samples";
import { applyTurn, initialState } from "@/features/simulation/engine/reducer";
import { recordingOf } from "@/lib/recordings";
import { clientText } from "@/providers/mock/client";
import { mockProviders } from "@/providers/mock";
import { characterPrompt } from "@/providers/sarvam/chat";
import { ScenarioId, type ScenarioState, type SessionSettings } from "@/schemas";

const talks = ScenarioId.options.filter((id) => id !== "interview" && id !== "offer" && id !== "own");
const settingsOf = (scenarioId: ScenarioId, more: Partial<SessionSettings> = {}): SessionSettings => ({ scenarioId, language: "en-IN", characterId: SCENARIOS[scenarioId].characters[0]!.id, difficulty: "firm", seed: 7, ...more });

/** Plays a conversation through the real engine and returns every line the character says. */
async function play(settings: SessionSettings, reply: (s: ScenarioState) => string) {
  let state = initialState(settings.scenarioId); const history: { user: string | null; character: string }[] = [{ user: null, character: openingLine(settings) }], lines: string[] = [];
  while (state.outcome === "open") {
    const said = reply(state), turn = await mockProviders.character.respond({ settings, history, state, reply: said });
    const next = applyTurn(state, turn, { scenarioId: settings.scenarioId, seed: settings.seed, nodeId: "n", userText: said });
    if (!next.ok) throw new Error(next.violation);
    history.push({ user: said, character: turn.dialogue }); lines.push(turn.dialogue); state = next.state;
  }
  return { state, lines };
}

describe("the catalogue", () => {
  it("has six categories, each with a scenario, and every scenario once", () => {
    expect(CATALOGUE).toHaveLength(6); expect(CATALOGUE.every((c) => c.scenarios.length > 0)).toBe(true);
    expect(CATALOGUE.flatMap((c) => c.scenarios.map((s) => s.id)).sort()).toEqual(ScenarioId.options.filter((id) => id !== "own").sort()); // a conversation of your own opens from a preparation
  });
  it("names every topic, and gives a choice of two voices", () => {
    for (const id of ScenarioId.options) { expect(SCENARIOS[id].topics).toHaveLength(RULES[id].topics.length); expect(new Set(SCENARIOS[id].characters.map((c) => c.speaker)).size).toBe(2); }
  });
});

describe.each(talks)("the sample version of %s", (id) => {
  const settings = settingsOf(id);
  it("can be completed with the example replies, and the talk follows them", async () => {
    const { state, lines } = await play(settings, (s) => sampleReply(settings, s));
    expect(state.outcome).toBe("completed"); expect(state.turn).toBeLessThanOrEqual(RULES[id].topics.length); expect(new Set(lines).size).toBe(lines.length);
  });
  it("presses on a vague answer, repeats the question when asked, and ends when patience runs out", async () => {
    const at = { settings, history: [{ user: null, character: openingLine(settings) }], state: initialState(id) };
    const vague = await mockProviders.character.respond({ ...at, reply: "Fine." }); expect(vague.proposal.topicsCovered).toEqual([]); expect(vague.proposal.patienceDelta).toBeLessThan(0);
    const unclear = await mockProviders.character.respond({ ...at, reply: "Sorry, what do you mean?" }); expect(unclear.followUpIntent).toBe("clarify"); expect(unclear.proposal.patienceDelta).toBe(0);
    expect((await play(settings, () => "Fine.")).state.outcome).toBe("ended-early");
  });
  it("never says the same line again while there is another way to press, and never twice running", async () => {
    for (const seed of [1, 7, 12]) for (const difficulty of ["steady", "firm", "tough"] as const) {
      const { lines } = await play({ ...settings, seed, difficulty }, () => "I think we can do it well.");
      for (const [n, line] of lines.entries()) expect(lines.slice(Math.max(0, n - 3), n), line).not.toContain(line);
    }
  });
  it("helps with the question that was just asked, even when an earlier topic is still open", async () => {
    const { lines } = await play({ ...settings, difficulty: "steady" }, () => "I think we can do it well."), hints = new Set<string>();
    for (const previousLine of lines.slice(0, 4)) hints.add((await mockProviders.assistant.suggest({ settings, state: initialState(id), previousLine, draft: "", explainIn: "en-IN" })).hint);
    expect(hints.size).toBeGreaterThan(1);
  });
  it("uses recordings in the first voice or an explicit text-only client line", async () => {
    const speaker = SCENARIOS[id].characters[0]!.speaker, replies = [(s: ScenarioState) => sampleReply(settings, s), () => "Fine.", () => "I think we can do it well.", () => "Sorry, what do you mean?", (s: ScenarioState) => (s.turn % 2 ? sampleReply(settings, s) : "Fine.")];
    for (const seed of [1, 2, 3]) for (const difficulty of ["steady", "firm", "tough"] as const) for (const r of replies) for (const text of [openingLine(settings), ...(await play({ ...settings, seed, difficulty }, r)).lines])
      if (id === "scope" && clientText.includes(text)) expect(recordingOf({ text, language: "en-IN", speaker })).toBeNull();
      else expect(recordingOf({ text, language: "en-IN", speaker }), text).not.toBeNull();
  });
  it("gives help that follows the topic, with gaps and no invented figures", async () => {
    const hints = new Set<string>(), { topics } = RULES[id];
    for (let n = 0; n < topics.length; n++) {
      const h = await mockProviders.assistant.suggest({ settings, state: { ...initialState(id), topicsCovered: topics.slice(0, n) }, previousLine: "x", draft: "", explainIn: "en-IN" });
      hints.add(h.hint); for (const s of h.suggestions) { expect(s.needs.length, s.text).toBeGreaterThan(0); expect(inventsFigures(s.text, "")).toBe(false); }
    }
    expect(hints.size).toBe(topics.length);
  });
  it("reviews each reply with this scenario's own questions, and quotes only what was said", async () => {
    const reply = sampleReply(settings, initialState(id)), found = await mockProviders.judge.assess({ settings, nodeId: "n", previousLine: openingLine(settings), reply });
    expect(found.map((j) => j.questionId).sort()).toEqual(SCENARIOS[id].questions.map((q) => q.id).sort()); expect(found.every((j) => j.evidence.every((e) => reply.includes(e.quote)))).toBe(true);
  });
  it("is in English only without a live model, and says so instead of switching", async () => {
    expect(sampledIn(id)).toEqual(["en-IN"]); expect(explainedInSample(id)).toEqual(["en-IN"]);
    expect(plan({ scenarioId: id, language: "te-IN" }, "fixture")).toMatchObject({ ok: false, reason: expect.stringMatching(/English/) });
    expect(plan({ scenarioId: id, language: "te-IN" }, "live").ok).toBe(true);
    await expect(mockProviders.character.respond({ settings: { ...settings, language: "hi-IN" }, history: [], state: initialState(id), reply: "x" })).rejects.toMatchObject({ code: "unsupported_language" });
  });
});

describe("the live prompt", () => {
  it("lets the person lead where they are the one who asks", () => {
    expect(characterPrompt({ settings: settingsOf("discovery"), state: initialState("discovery") })).toMatch(/they ask the questions/i);
    expect(characterPrompt({ settings: settingsOf("viva"), state: initialState("viva") })).toMatch(/with one question/);
  });
});
