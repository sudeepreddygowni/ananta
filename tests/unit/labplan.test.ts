import { describe, expect, it } from "vitest";
import { compare, MEASURES, planRun } from "@/features/lab/plan";
import { SCRIPTS } from "@/features/lab/scripts";

const stable = { voice: "stable", delivery: "neutral", settings: { pace: 1 } } as const, latest = { voice: "latest", delivery: "neutral", settings: {} } as const;
describe("a controlled comparison", () => {
  it("uses the same script on both sides and changes one thing", () => {
    expect(compare(stable, latest)).toEqual(["voice"]); expect(compare(stable, { ...stable, settings: { pace: 1.2 } })).toEqual(["pace"]);
    expect(planRun(SCRIPTS.slice(0, 2), stable, stable, null).problems).toContain("Both sides are the same, so there is nothing to compare.");
    expect(planRun(SCRIPTS.slice(0, 2), stable, { ...latest, delivery: "firm" }, 5).problems).toContain("More than one thing changes: voice, delivery. A difference could not be traced to either.");
  });
  it("adds up the cost, and refuses to guess an unknown price", () => {
    const text = SCRIPTS[0]!.text.length;
    expect(planRun([SCRIPTS[0]!], stable, { ...stable, settings: { pace: 1.2 } }, null)).toMatchObject({ clips: 2, credits: (text * 2 * 2) / 1000, problems: [] });
    const unknown = planRun([SCRIPTS[0]!], stable, latest, null);
    expect(unknown.credits).toBeNull(); expect(unknown.problems).toContain("The price of the latest checkpoint of Sarvam's TTS model is not known, so this run cannot be costed.");
  });
  it("names languages whose voice nobody has confirmed", () => {
    expect(planRun(SCRIPTS, stable, latest, 5, ["en-IN", "hi-IN"]).unconfirmed).toEqual(["Hindi and English", "Telugu"]);
    expect(planRun(SCRIPTS, stable, latest, 5).unconfirmed).toEqual(["English", "Hindi", "Hindi and English", "Telugu"]); expect(planRun(SCRIPTS, stable, { ...stable, settings: { pace: 1.2 } }, null).unconfirmed).toEqual([]);
  });
  it("covers what the study set out to measure, and says who or what measures it", () => {
    expect(MEASURES.map((m) => m.id)).toEqual(["pronunciation", "numbers", "switching", "naturalness", "delivery", "latency", "reliability", "cost"]);
    expect(MEASURES.filter((m) => m.by === "listener").every((m) => m.blind)).toBe(true);
    for (const m of MEASURES) expect(m.scripts.every((id) => SCRIPTS.some((s) => s.id === id)), m.id).toBe(true);
  });
});
