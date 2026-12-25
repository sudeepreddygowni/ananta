import { describe, expect, it } from "vitest";
import { lakh } from "@/lib/format";
import { outcomeSentence } from "@/features/review/outcome";
import { state } from "../helpers";

describe("outcome sentence", () => {
  it("states what happened to the offer", () => {
    expect(outcomeSentence("offer", state({ turn: 4, outcome: "accepted", offer: { currentLpa: 9.31, movesUsed: 1 } }))).toBe("You accepted ₹9.31 lakh. The offer moved from ₹9 lakh in 4 turns.");
    expect(outcomeSentence("offer", state({ turn: 1, outcome: "declined", offer: { currentLpa: 9, movesUsed: 0 } }))).toBe("You declined ₹9 lakh. The offer did not move in 1 turn.");
  });
  it("counts interview topics", () => {
    expect(outcomeSentence("interview", state({ turn: 5, outcome: "completed", topicsCovered: ["ownership", "action", "result", "reflection"] }))).toBe("You covered all 4 topics in 5 turns.");
    expect(outcomeSentence("interview", state({ turn: 3, outcome: "ended-early", topicsCovered: ["ownership"] }))).toBe("They ended the interview after 3 turns. You covered 1 of 4 topics.");
  });
  it("says when a conversation is unfinished", () => expect(outcomeSentence("interview", state({ turn: 2 }))).toBe("Not finished. You covered 0 of 4 topics in 2 turns."));
  it("prints lakh without trailing zeros", () => expect([lakh(9), lakh(9.4), lakh(9.31)]).toEqual(["₹9 lakh", "₹9.4 lakh", "₹9.31 lakh"]));
});
