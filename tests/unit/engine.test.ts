import { describe, expect, it } from "vitest";
import { applyTurn, hiddenLimits, initialState, MAX_TURNS } from "@/features/simulation/engine/reducer";
import { state, turn } from "../helpers";

const interview = { scenarioId: "interview", seed: 7, nodeId: "n1", userText: "I led the migration and cut costs by 40%." } as const;
const offer = { ...interview, scenarioId: "offer" } as const;
const ok = (r: ReturnType<typeof applyTurn>) => { if (!r.ok) throw new Error(r.violation); return r.state; };

describe("reducer (U1)", () => {
  it("starts each scenario open, at turn 0, with an offer only in The Offer", () => {
    expect(initialState("interview")).toMatchObject({ turn: 0, phase: "opening", outcome: "open", offer: null });
    expect(initialState("offer").offer).toEqual({ currentLpa: 9, movesUsed: 0 });
  });
  it("clamps patience and trust to 0..10", () => {
    const s = ok(applyTurn(state({ patience: 10, trust: 1 }), turn({}, { patienceDelta: 2, trustDelta: -2 }), interview));
    expect([s.patience, s.trust]).toEqual([10, 0]);
  });
  it("keeps a fact once, however often it is said", () => {
    const fact = { claim: "Cut costs", quote: "cut costs by 40%" }, once = ok(applyTurn(state(), turn({}, { newFacts: [fact, { ...fact, claim: "Saved money" }] }), interview));
    expect(once.facts).toHaveLength(1); expect(ok(applyTurn(once, turn({}, { newFacts: [fact] }), { ...interview, nodeId: "n2" })).facts).toEqual(once.facts);
  });
  it("ignores topics the scenario does not define and never lists one twice", () => {
    const s = ok(applyTurn(state({ topicsCovered: ["action"] }), turn({}, { topicsCovered: ["action", "result", "astrology"] }), interview));
    expect(s.topicsCovered).toEqual(["action", "result"]);
  });
  it("keeps a fact only when its quote is in the reply", () => {
    const s = ok(applyTurn(state(), turn({}, { newFacts: [{ claim: "Cut costs", quote: "cut costs by 40%" }, { claim: "Won an award", quote: "won an award" }] }), interview));
    expect(s.facts).toEqual([{ claim: "Cut costs", quote: "cut costs by 40%", nodeId: "n1" }]);
  });
  it("completes the interview when all four topics are covered", () => {
    const s = ok(applyTurn(state({ topicsCovered: ["ownership", "action", "result"] }), turn({}, { topicsCovered: ["reflection"] }), interview));
    expect(s).toMatchObject({ outcome: "completed", phase: "ended" });
  });
  it("ends early when patience runs out", () => {
    expect(ok(applyTurn(state({ patience: 1 }), turn({}, { patienceDelta: -2 }), interview)).outcome).toBe("ended-early");
  });
  it("ends at the turn limit", () => {
    expect(ok(applyTurn(state({ turn: MAX_TURNS - 1 }), turn(), interview)).outcome).toBe("turn-limit");
  });
  it("records acceptance and refusal in The Offer", () => {
    const from = state({ offer: { currentLpa: 9, movesUsed: 0 } });
    expect(ok(applyTurn(from, turn({}, { userDecision: "accepted" }), offer)).outcome).toBe("accepted");
    expect(ok(applyTurn(from, turn({}, { userDecision: "declined" }), offer)).outcome).toBe("declined");
  });
  it("refuses any turn after the conversation has ended", () => {
    expect(applyTurn(state({ outcome: "completed" }), turn(), interview)).toEqual({ ok: false, violation: "ended" });
  });
  it("does not change the state it was given", () => {
    const before = Object.freeze(state({ topicsCovered: Object.freeze(["action"]) as unknown as string[] }));
    applyTurn(before, turn({}, { topicsCovered: ["result"], patienceDelta: -1 }), interview);
    expect(before).toEqual(state({ topicsCovered: ["action"] }));
  });
});

describe("offer limits (U2)", () => {
  const from = state({ offer: { currentLpa: 9, movesUsed: 0 } });
  it("rejects a raise without a reason", () => expect(applyTurn(from, turn({}, { offerLpa: 9.2, reasonGiven: "none" }), offer)).toEqual({ ok: false, violation: "no-reason" }));
  it("rejects a raise above 5%", () => expect(applyTurn(from, turn({}, { offerLpa: 9.5, reasonGiven: "market" }), offer)).toEqual({ ok: false, violation: "step" }));
  it("rejects lowering the offer", () => expect(applyTurn(from, turn({}, { offerLpa: 8.5, reasonGiven: "market" }), offer)).toEqual({ ok: false, violation: "lowered" }));
  it("rejects a fourth move", () => expect(applyTurn(state({ offer: { currentLpa: 9.1, movesUsed: 3 } }), turn({}, { offerLpa: 9.2, reasonGiven: "scope" }), offer)).toEqual({ ok: false, violation: "moves" }));
  it("accepts a reasoned raise within limits", () => expect(ok(applyTurn(from, turn({}, { offerLpa: 9.4, reasonGiven: "market" }), offer)).offer).toEqual({ currentLpa: 9.4, movesUsed: 1 }));
  it("draws a ceiling 8 to 15% above the opening figure, the same for every branch", () => {
    for (let seed = 0; seed < 300; seed++) {
      const { ceilingLpa } = hiddenLimits("offer", seed)!;
      expect(ceilingLpa).toBeGreaterThanOrEqual(9 * 1.08 - 1e-9);
      expect(ceilingLpa).toBeLessThanOrEqual(9 * 1.15 + 1e-9);
      expect(hiddenLimits("offer", seed)).toEqual(hiddenLimits("offer", seed));
    }
  });
  it("never passes the ceiling, step or move limit over 1,000 generated sequences", () => {
    let accepted = 0;
    for (let seed = 0; seed < 1000; seed++) {
      let s = initialState("offer"); let x = seed * 9301 + 49297;
      const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
      while (s.outcome === "open") {
        const prev = s.offer!;
        const r = applyTurn(s, turn({}, { offerLpa: Math.round(prev.currentLpa * (0.95 + rnd() * 0.15) * 100) / 100, reasonGiven: rnd() > 0.2 ? "market" : "none" }), { ...offer, seed });
        s = r.ok ? r.state : ok(applyTurn(s, turn(), { ...offer, seed }));
        const now = s.offer!;
        if (now.currentLpa !== prev.currentLpa) accepted++;
        expect(now.currentLpa).toBeLessThanOrEqual(hiddenLimits("offer", seed)!.ceilingLpa);
        expect(now.currentLpa / prev.currentLpa).toBeLessThanOrEqual(1.05 + 1e-9);
        expect(now.movesUsed).toBeLessThanOrEqual(3);
      }
    }
    expect(accepted).toBeGreaterThan(500); // the property is not passing vacuously
  });
});
