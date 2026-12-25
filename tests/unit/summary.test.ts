import { describe, expect, it } from "vitest";
import { SCENARIOS } from "@/features/scenarios/data";
import { summarisePath } from "@/features/review/summary";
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
  it("does not count an unclear answer either way", () => {
    const s = summarisePath([judged("n1", { own: "unclear" })], questions, "firm"); expect(s).toMatchObject({ strengths: [], improve: [], unclear: 1 });
  });
  it("offers a harder conversation when nothing is missing, and never at the hardest", () => {
    const good = [judged("n1", { own: "yes", specific: "yes" })];
    expect(summarisePath(good, questions, "steady").next).toEqual({ kind: "harder" }); expect(summarisePath(good, questions, "tough").next).toEqual({ kind: "other" });
  });
  it("suggests nothing before there is feedback", () => {
    expect(summarisePath([judged("n1", {})], questions, "firm")).toEqual({ strengths: [], improve: [], unclear: 0, waiting: 1, next: null });
  });
  it("gives no score", () => expect(JSON.stringify(summarisePath([judged("n1", { own: "yes" })], questions, "firm"))).not.toMatch(/score|confiden|personality/i));
});
