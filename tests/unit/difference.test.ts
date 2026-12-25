import { describe, expect, it } from "vitest";
import { difference } from "@/features/lab/difference";
import type { Condition } from "@/schemas";

const c = (x: Partial<Condition> = {}): Condition => ({ voice: "stable", speaker: "one", delivery: "neutral", settings: {}, ...x });

describe("what a comparison compares, in words", () => {
  it("says when there is nothing to compare", () => {
    expect(difference(c(), c())).toEqual({ fair: false, text: "A and B are the same. Change one of them to compare." });
  });
  it("calls two speakers of one model two speakers, never two models", () => {
    const d = difference(c(), c({ speaker: "two" }));
    expect(d.fair).toBe(true); expect(d.text).toContain("Only the speaker is different"); expect(d.text).toContain("not two models");
  });
  it("calls two models with the same person's voice a comparison of models", () => {
    const d = difference(c(), c({ voice: "latest" }), true);
    expect(d.fair).toBe(true); expect(d.text).toContain("same person's voice");
  });
  it("never calls two models a fair comparison when the speakers are different people", () => {
    for (const b of [c({ voice: "latest" }), c({ voice: "latest", speaker: "two" })]) {
      const d = difference(c(), b); expect(d.fair).toBe(false); expect(d.text).toContain("two different speakers");
    }
  });
  it("names every change when more than one thing changes, even with the same person's voice", () => {
    const d = difference(c(), c({ speaker: "two", settings: { pace: 1.5 } }));
    expect(d.fair).toBe(false); expect(d.text).toContain("the speaker and the pace");
    expect(difference(c(), c({ voice: "latest", delivery: "warm" }), true).fair).toBe(false);
  });
  it("names the one setting that changes", () => {
    expect(difference(c(), c({ settings: { pace: 0.8 } }))).toEqual({ fair: true, text: "Only the pace is different." });
    expect(difference(c({ voice: "latest" }), c({ voice: "latest", delivery: "firm" }))).toEqual({ fair: true, text: "Only the delivery is different." });
  });
});
