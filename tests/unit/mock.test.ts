import { describe, expect, it } from "vitest";
import { ModelTurn, type Language, type ScenarioId, type ScenarioState } from "@/schemas";
import { SCENARIOS, openingLine } from "@/features/scenarios/data";
import { applyTurn, initialState } from "@/features/simulation/engine/reducer";
import { analyse } from "@/providers/mock/analyse";
import { mockCharacter } from "@/providers/mock/character";
import { mockJudge } from "@/providers/mock/judge";
import { sampleReply } from "@/features/scenarios/samples";
import { locateQuote } from "@/features/review/evidence";

const LANGS: Language[] = ["en-IN", "hi-IN", "hi-en", "te-IN"];
const settings = (scenarioId: ScenarioId, language: Language = "en-IN", difficulty: "steady" | "firm" | "tough" = "firm", seed = 11) =>
  ({ scenarioId, language, characterId: SCENARIOS[scenarioId].characters[0]!.id, difficulty, seed });

async function play(s: ReturnType<typeof settings>, reply: (st: ScenarioState, i: number) => string) {
  let state = initialState(s.scenarioId);
  const history = [{ user: null as string | null, character: openingLine(s) }];
  while (state.outcome === "open") {
    const text = reply(state, state.turn);
    const t = ModelTurn.parse(await mockCharacter.respond({ settings: s, history, state, reply: text }));
    const r = applyTurn(state, t, { scenarioId: s.scenarioId, seed: s.seed, nodeId: `n${state.turn + 1}`, userText: text });
    if (!r.ok) throw new Error(`mock broke a rule: ${r.violation}`);
    state = r.state;
    history.push({ user: text, character: t.dialogue });
  }
  return { state, history };
}

describe("reply analysis", () => {
  it("separates what I did from what the team did", () => {
    expect(analyse("We improved the process as a team").owns).toBe(false);
    expect(analyse("I rewrote the import job").owns).toBe(true);
    expect(analyse("मैंने import job दोबारा लिखा").owns).toBe(true);
  });
  it.each([
    ["Market data for this role is higher", "market"], ["I have another offer from a company", "competing-offer"],
    ["The role includes leading two people", "scope"], ["I cut costs by 30% last year", "evidence"],
    ["I just want more money", "none"], ["बाज़ार में इस role के लिए ज़्यादा मिलता है", "market"],
  ])("reads the reason in %j", (text, reason) => expect(analyse(text).reason).toBe(reason));
  it("does not read a refusal as acceptance", () => {
    expect(analyse("I can't accept that figure").decision).toBe("none");
    expect(analyse("I accept the offer, thank you").decision).toBe("accepted");
    expect(analyse("I'll have to decline the offer").decision).toBe("declined");
  });
});

describe("mock character", () => {
  it("is deterministic", async () => {
    const input = { settings: settings("interview"), history: [{ user: null, character: "Hi" }], state: initialState("interview"), reply: "I built the export tool." };
    expect(await mockCharacter.respond(input)).toEqual(await mockCharacter.respond(input));
  });
  it("answers differently to a vague reply and a specific one", async () => {
    const at = (reply: string) => mockCharacter.respond({ settings: settings("interview"), history: [{ user: null, character: "Hi" }], state: initialState("interview"), reply });
    const vague = await at("It went well.");
    const specific = await at("I wrote the importer myself and cut the weekly report from 6 hours to 20 minutes.");
    expect(vague.dialogue).not.toBe(specific.dialogue);
    expect(vague.proposal.topicsCovered).toEqual([]);
    expect(specific.proposal.topicsCovered).toContain("ownership");
    expect(specific.dialogue).toContain("Good, that part was yours.");
  });
  it.each(LANGS)("can complete the interview from sample replies in %s", async (language) => {
    const s = settings("interview", language);
    const { state, history } = await play(s, (st) => sampleReply(s, st));
    expect(state.outcome).toBe("completed");
    expect(new Set(history.map((h) => h.character)).size).toBe(history.length);
    if (language === "hi-IN") history.forEach((h) => expect(h.character).toMatch(/[\u0900-\u097F]/));
  });
  it("runs out of patience with answers that say nothing", async () => {
    const { state, history } = await play(settings("interview", "en-IN", "tough"), () => "Not sure.");
    expect(state.outcome).toBe("ended-early");
    expect(new Set(history.map((h) => h.character)).size).toBe(history.length);
  });
  it("raises the offer only for a reason, and says the figure it reached", async () => {
    const at = (reply: string) => mockCharacter.respond({ settings: settings("offer"), history: [{ user: null, character: "Hi" }], state: initialState("offer"), reply });
    expect((await at("I want more money please, much more")).proposal.offerLpa).toBeNull();
    const raised = await at("Market data for this role in Pune is closer to 11 lakh.");
    expect(raised.proposal.offerLpa).toBeGreaterThan(9);
    expect(raised.dialogue).toContain(`₹${raised.proposal.offerLpa} lakh`);
  });
  it("does not pay twice for the same reason", async () => {
    const first = "Market data for this role is higher.";
    const again = await mockCharacter.respond({ settings: settings("offer"), history: [{ user: null, character: "Hi" }, { user: first, character: "ok" }], state: { ...initialState("offer"), turn: 1, offer: { currentLpa: 9.3, movesUsed: 1 } }, reply: first });
    expect(again.proposal.offerLpa).toBeNull();
  });
  it("never breaks an engine rule, for every language, difficulty and 40 seeds", async () => {
    const lines = ["Market data says 11 lakh.", "I have another offer at 10.5 lakh.", "I will be leading two people.", "I cut costs by 30% last year.", "Can we talk about joining date?", "Hmm.", "I need a day to think."];
    for (const language of LANGS) for (const d of ["steady", "firm", "tough"] as const) for (let seed = 0; seed < 40; seed++) {
      const { state } = await play(settings("offer", language, d, seed), (_, i) => lines[(i + seed) % lines.length]!);
      expect(state.outcome).not.toBe("open");
    }
  });
});

describe("sample feedback", () => {
  it("always quotes the reply", async () => {
    for (const id of ["interview", "offer"] as const) for (const language of LANGS) {
      const s = settings(id, language);
      const reply = sampleReply(s, initialState(id));
      const js = await mockJudge.assess({ settings: s, nodeId: "n1", previousLine: "x", reply });
      expect(js.length).toBeGreaterThan(0);
      js.forEach((j) => expect(locateQuote(reply, j.evidence[0]!.quote)).not.toBeNull());
    }
  });
  it("can say no, yes and unclear", async () => {
    const ask = async (reply: string) => Object.fromEntries((await mockJudge.assess({ settings: settings("interview"), nodeId: "n", previousLine: "What did you do?", reply })).map((j) => [j.questionId, j]));
    expect((await ask("I rewrote the importer and cut errors by 40%.")).own).toMatchObject({ answer: "yes", status: "clear" });
    expect((await ask("We all worked on it together as a team.")).own).toMatchObject({ answer: "no", status: "clear" });
    expect((await ask("It was good.")).own).toMatchObject({ status: "unclear" });
  });
});

describe("asking for the question again", () => {
  const asked = async (scenarioId: "interview" | "offer", language: Language, reply: string) => mockCharacter.respond({
    settings: { scenarioId, language, characterId: scenarioId === "interview" ? "meera" : "kavya", difficulty: "tough", seed: 3 }, state: initialState(scenarioId), history: [{ user: null, character: "x" }], reply,
  });
  it.each([["en-IN", "Sorry, what do you mean?"], ["hi-IN", "माफ़ कीजिए, सवाल समझ नहीं आया।"], ["hi-en", "Sorry, question समझ नहीं आया।"], ["te-IN", "క్షమించండి, అర్థం కాలేదు."]] as [Language, string][])("costs no patience in %s", async (language, reply) => {
    for (const s of ["interview", "offer"] as const) expect(await asked(s, language, reply)).toMatchObject({ followUpIntent: "clarify", proposal: { patienceDelta: 0, topicsCovered: [] } });
  });
  it("still counts a real answer that includes a question", async () => expect((await asked("interview", "en-IN", "I rewrote the import step myself in three weeks. What do you mean by outcome?")).proposal.topicsCovered).toEqual(["ownership"]));
});

describe("Telugu fixtures", () => {
  it("reads a first-person answer, a figure and a reason", () => {
    expect(analyse("డేటా సేకరించే భాగాన్ని నేను మళ్లీ రాశాను.")).toMatchObject({ owns: true, vague: true });
    expect(analyse("వారపు రిపోర్ట్‌కు 6 గంటలు పట్టేది, ఇప్పుడు 20 నిమిషాలే పడుతుంది.")).toMatchObject({ number: "6 గంట", result: true });
    expect(analyse("మార్కెట్‌లో 10.5 లక్షలు ఇస్తున్నారు.")).toMatchObject({ reason: "market", money: "10.5 లక్షల" });
    expect(analyse("ధన్యవాదాలు. నాకు సమ్మతమే.").decision).toBe("accepted");
  });
});
