import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clipsOf, experimental, pilot, sameClips } from "@/features/lab/corpus";
import { FIGURES } from "@/features/research/figures";
import { BlindCorpus } from "@/schemas/study";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
describe("the figures on the Research page", () => {
  it("follow from the study's own plan", () => {
    const whole = clipsOf(experimental("exp-1")), small = clipsOf(pilot("pilot-1")), had = new Set(small.map((c) => c.id));
    expect(FIGURES.study.planned).toBe(whole.length); expect(FIGURES.pilot.made).toBe(small.length); expect(had.size).toBe(small.length);
    expect(FIGURES.study.made + FIGURES.study.waiting).toBe(FIGURES.study.planned);
    expect(FIGURES.latest.made).toBe(small.filter((c) => c.condition.voice === "latest").length + 1); // and the one test request
  });
  it("claim no listener and no finding while there is no file to show for it", () => {
    const files = existsSync("experiments/runs") ? readdirSync("experiments/runs").filter((f) => f.endsWith(".json")) : [];
    if (!files.length) expect(FIGURES).toMatchObject({ listeners: 0, findings: 0 });
  });
  it("never exceed what was approved", () => { expect(FIGURES.credits.counted).toBeLessThanOrEqual(FIGURES.credits.approved); });
  it.skipIf(!existsSync("private/corpora/pilot-1/blind.json"))("match the real list of pilot clips on the machine that holds them", () => {
    const real = BlindCorpus.parse(read("private/corpora/pilot-1/blind.json"));
    expect(real.stimuli).toHaveLength(FIGURES.pilot.made); expect(sameClips(experimental("exp-1"), pilot("pilot-1"), real)).toHaveLength(FIGURES.study.made);
  });
});
