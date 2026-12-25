import { describe, expect, it } from "vitest";
import { parseModelTurn, rescueTurn } from "@/providers/parse";
import { locateQuote, toJudgement } from "@/features/review/evidence";
import { turn } from "../helpers";

describe("model output parsing (U6)", () => {
  const good = turn();
  it("drops stage directions a model adds, so they are neither shown nor spoken", () => {
    const said = (dialogue: string) => { const r = parseModelTurn(JSON.stringify({ ...good, dialogue })); return r.ok ? r.turn.dialogue : null; };
    expect(said("[laughs] Go on. <pause> What changed?")).toBe("Go on. What changed?");
    expect(said("Go on ] then")).toBe("Go on then");
    expect(said("[sighs]")).toBeNull();
  });
  it("accepts a valid turn", () => expect(parseModelTurn(JSON.stringify(good))).toEqual({ ok: true, turn: good }));
  it("accepts JSON wrapped in prose or fences", () => {
    expect(parseModelTurn("Here you go:\n```json\n" + JSON.stringify(good) + "\n```").ok).toBe(true);
  });
  it.each([
    ["not JSON", "hello"],
    ["missing field", JSON.stringify({ ...good, delivery: undefined })],
    ["extra field", JSON.stringify({ ...good, thoughts: "secret" })],
    ["wrong type", JSON.stringify({ ...good, dialogue: 4 })],
    ["empty dialogue", JSON.stringify({ ...good, dialogue: "  " })],
    ["out of range", JSON.stringify(turn({}, { trustDelta: 9 }))],
  ])("rejects %s", (_, raw) => expect(parseModelTurn(raw).ok).toBe(false));
  it("cuts an over-long line at a sentence end, and rejects it when there is none", () => {
    const long = parseModelTurn(JSON.stringify({ ...good, dialogue: "A full sentence. " + "word ".repeat(100) }));
    expect(long.ok && long.turn.dialogue).toBe("A full sentence.");
    expect(parseModelTurn(JSON.stringify({ ...good, dialogue: "word ".repeat(100) })).ok).toBe(false);
  });
});

describe("saving a good line from a broken answer", () => {
  const good = turn({}, { trustDelta: 1 }), quiet = { patienceDelta: 0, trustDelta: 0, topicsCovered: [], newFacts: [], offerLpa: null, reasonGiven: null, userDecision: "none", wantsToEnd: false };
  it("keeps the spoken line of an answer that was cut off, and changes nothing else", () => {
    const cut = `{"dialogue": "So \\"twenty\\" minutes. What changed?", "delivery": "warm", "proposal": {"patienceDelta": 0,\n\n\n`;
    expect(rescueTurn(cut)).toMatchObject({ dialogue: 'So "twenty" minutes. What changed?', delivery: "neutral", proposal: quiet });
  });
  it("keeps every part that is right and replaces only the parts that are wrong", () => {
    const r = rescueTurn(JSON.stringify({ ...good, delivery: "sarcastic", thoughts: "secret", proposal: { ...good.proposal, patienceDelta: 9 } }))!;
    expect(r).toMatchObject({ dialogue: good.dialogue, delivery: "neutral", proposal: { trustDelta: 1, patienceDelta: 0 } }); expect(JSON.stringify(r)).not.toContain("secret");
  });
  it.each([["empty", "{}"], ["blank", ""], ["plain text", "hello"], ["half a line", '{"dialogue": "So you'], ["no words", '{"dialogue": "  "}']])("has nothing to save when the answer is %s", (_, raw) => expect(rescueTurn(raw)).toBeNull());
});

describe("evidence (U7)", () => {
  const text = "मैंने फ़ैसला लिया and cut  costs by 40%.";
  it("finds an exact quote and its position", () => {
    const e = locateQuote(text, "40%")!;
    expect(text.normalize("NFC").replace(/\s+/g, " ").slice(e.start, e.end)).toBe("40%");
  });
  it("tolerates spacing", () => expect(locateQuote(text, "cut costs")).not.toBeNull());
  it("tolerates different Unicode forms of the same Devanagari", () => {
    expect(locateQuote("फ\u093Cैसला", "\u095Eैसला")).not.toBeNull();
  });
  it("drops an invented quote", () => expect(locateQuote(text, "saved the company")).toBeNull());
  it("drops an empty quote", () => expect(locateQuote(text, " ")).toBeNull());
});

describe("judgements (U8)", () => {
  const make = (pYes: number) => toJudgement({ questionId: "q", pYes, nodeId: "n", reply: "I did it", quote: "I did it" })!;
  it("is unclear at 0.79 and clear at 0.80", () => expect([make(0.79).status, make(0.8).status]).toEqual(["unclear", "clear"]));
  it("reports the likelier side when P(yes) is below half", () => expect(make(0.1)).toMatchObject({ answer: "no", probability: 0.9, status: "clear" }));
  it("produces nothing without evidence in the reply", () => expect(toJudgement({ questionId: "q", pYes: 0.9, nodeId: "n", reply: "I did it", quote: "nope" })).toBeNull());
});
