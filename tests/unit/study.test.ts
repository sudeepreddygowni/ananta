import { describe, expect, it } from "vitest";
import { answerTrial, newTest, testExport, trialsOf, type Reply } from "@/features/lab/blind";
import { combine, report } from "@/features/lab/study";
import type { Condition, ListeningTest } from "@/schemas";

const one: Condition = { voice: "stable", speaker: "one", delivery: "neutral", settings: {} }, two: Condition = { ...one, speaker: "two" };
const marks = { clarityFirst: 4, claritySecond: 4, naturalFirst: 3, naturalSecond: 3, wordsFirst: 5, wordsSecond: 5, expressiveFirst: 2, expressiveSecond: 2, replays: 0 };
/** Answers every line, always choosing the same side whatever the order was. */
const finish = (t: ListeningTest, side: "a" | "b" | "none", upTo = t.scriptIds.length) => trialsOf(t).slice(0, upTo).reduce((x, k) => answerTrial(x, k.trial, { ...marks, preferred: side === "none" ? "none" : side === k.firstIs ? "first" : "second" } as Reply), t);
const make = (side: "a" | "b" | "none", seed: number, ids = ["EN-1", "EN-2", "HI-1"], b = two) => finish(newTest(ids, one, b, seed), side);
const file = (t: ListeningTest) => testExport(t);

describe("putting several listeners together", () => {
  it("counts choices by side, not by the order they were played", () => {
    const s = combine([file(make("a", 1)), file(make("a", 2)), file(make("b", 3))]);
    expect(s.problems).toEqual([]);
    expect(s.listeners).toHaveLength(3);
    expect(s.all).toEqual({ a: 6, b: 3, none: 0 });
    expect(s.languages.map((x) => [x.language, x.a, x.b])).toEqual([["en-IN", 4, 2], ["hi-IN", 2, 1]]);
    expect(s.scripts.find((x) => x.scriptId === "EN-2")).toMatchObject({ a: 2, b: 1, none: 0 });
  });
  it("leaves out an unfinished test and says so", () => {
    const s = combine([file(make("a", 1)), file(finish(newTest(["EN-1", "EN-2"], one, two, 5), "b", 1))]);
    expect(s.listeners).toHaveLength(1);
    expect(s.problems.join()).toMatch(/not finished/);
  });
  it("counts a file given twice once", () => {
    const t = file(make("a", 1)), s = combine([t, t]);
    expect(s.all).toEqual({ a: 3, b: 0, none: 0 });
    expect(s.problems.join()).toMatch(/twice/);
  });
  it("never mixes tests that compared different voices", () => {
    const s = combine([file(make("a", 1)), file(make("b", 2, undefined, { ...two, settings: { pace: 1.2 } }))]);
    expect(s.listeners).toHaveLength(1);
    expect(s.problems.join()).toMatch(/different voices/);
  });
  it("refuses placeholder sounds and files that are not a test", () => {
    const s = combine([file({ ...make("a", 1), source: "fixture" }), { hello: 1 }]);
    expect(s.listeners).toHaveLength(0);
    expect(s.problems).toHaveLength(2);
  });
  it("reports counts with the limits beside them, and never a percentage", () => {
    const text = report(combine([file(make("a", 1)), file(make("none", 2))]));
    expect(text).toMatch(/2 listeners/); expect(text).toMatch(/fewer than five/i); expect(text).toMatch(/not independent/i);
    expect(text).not.toMatch(/%|significan/i);
  });
  it("says there is nothing to report without listeners", () => { expect(report(combine([]))).toMatch(/No finished tests/); });
});
