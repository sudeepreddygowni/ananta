import { describe, expect, it } from "vitest";
import { SCENARIOS } from "@/features/scenarios/data";
import { counted, summarisePath } from "@/features/review/summary";
import type { ConversationNode, Judgement } from "@/schemas";

const questions = SCENARIOS.interview.questions;
const judged = (id: string, answers: Record<string, "yes" | "no" | "unclear">): ConversationNode => ({
  id, user: { text: `reply ${id}`, input: "text" },
  judgements: Object.entries(answers).map(([questionId, a]): Judgement => ({ questionId, kind: "yes-no", answer: a === "unclear" ? "yes" : a, probability: 0.9, status: a === "unclear" ? "unclear" : "clear", evidence: [{ nodeId: id, quote: `reply ${id}`, start: 0, end: 5 }] })),
}) as unknown as ConversationNode;

describe("the summary of a path", () => {
  it("says what worked and what to work on, each tied to a real turn and its words", () => {
    const s = summarisePath([judged("n1", { own: "yes", specific: "no", direct: "no" }), judged("n2", { own: "yes", specific: "no", direct: "yes" })], questions, "firm");
    expect(s.strengths[0]).toMatchObject({ question: { id: "own" }, yes: 2, of: 2, nodeId: "n2", quote: "reply n2" });
    expect(s.improve.map((x) => x.question.id)).toEqual(["specific", "direct"]);
    expect(s.improve[0]).toMatchObject({ yes: 0, of: 2, nodeId: "n1" });
    expect(s.next).toEqual({ kind: "retry", nodeId: "n1", questionId: "specific" });
  });
  it("quotes the reply where something was missing, and counts every reply that was judged", () => {
    const s = summarisePath([judged("n1", { specific: "yes" }), judged("n2", { specific: "no" }), judged("n3", { specific: "unclear" })], questions, "firm");
    expect(s.improve[0]).toMatchObject({ yes: 1, no: 1, of: 3, unclear: 1, nodeId: "n2", quote: "reply n2" });
  });
  it("does not count an unclear answer either way", () => {
    const s = summarisePath([judged("n1", { own: "unclear" })], questions, "firm"); expect(s).toMatchObject({ strengths: [], improve: [], unclear: 1 });
  });
  it("offers a harder conversation when nothing is missing, and never at the hardest", () => {
    const good = [judged("n1", { own: "yes", specific: "yes" })];
    expect(summarisePath(good, questions, "steady").next).toEqual({ kind: "harder" }); expect(summarisePath(good, questions, "tough").next).toEqual({ kind: "other" });
  });
  it("sends an unfinished conversation on to what is still open, and never calls it complete", () => {
    const good = [judged("n1", { own: "yes" })];
    expect(summarisePath(good, questions, "firm", 2).next).toEqual({ kind: "carry-on" }); expect(summarisePath(good, questions, "firm", 0).next).toEqual({ kind: "harder" });
    expect(summarisePath([judged("n1", { own: "no" })], questions, "firm", 2).next).toMatchObject({ kind: "retry" });
  });
  it("suggests nothing before there is feedback", () => {
    expect(summarisePath([judged("n1", {})], questions, "firm")).toEqual({ strengths: [], improve: [], unclear: 0, waiting: 1, next: null });
  });
  it("gives no score", () => expect(JSON.stringify(summarisePath([judged("n1", { own: "yes" })], questions, "firm"))).not.toMatch(/score|confiden|personality/i));
});

describe("how a count is put into words", () => {
  const p = (yes: number, no: number, unclear = 0) => ({ yes, no, unclear, of: yes + no + unclear });
  it.each([
    [p(2, 0), "Yes, in both replies."], [p(4, 0), "Yes, in all 4 replies."], [p(1, 0), "Yes, in your only reply so far."], [p(2, 0, 1), "Yes, in 2 of 3 replies. 1 was unclear."], [p(1, 0, 2), "Yes, in 1 of 3 replies. 2 were unclear."],
    [p(0, 2), "Not in either reply."], [p(0, 3), "Not in any of 3 replies."], [p(0, 1), "Not in your only reply so far."], [p(1, 1), "Not in 1 of 2 replies."], [p(0, 1, 1), "Not in 1 of 2 replies. 1 was unclear."],
  ])("%o reads “%s”", (point, words) => expect(counted(point)).toBe(words));
  it("never answers yes to something that was missing", () => { for (let yes = 0; yes < 5; yes++) for (let no = 1; no < 5; no++) for (const u of [0, 2]) expect(counted(p(yes, no, u))).not.toMatch(/yes/i); });
});
