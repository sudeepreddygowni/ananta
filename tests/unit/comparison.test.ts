import { describe, expect, it } from "vitest";
import { comparisonCsv, comparisonExport, isRated } from "@/features/lab/comparison";
import { answersCsv, answerTrial, newTest, ratingsOf, summarise } from "@/features/lab/blind";
import { SPEAKERS } from "@/features/languages/voices";
import { VOICES } from "@/providers/sarvam/speech";
import { Experiment } from "@/schemas";

const clip = (speaker: "one" | "two", source: "live" | "recorded") => ({ id: speaker, condition: { voice: "stable" as const, speaker, delivery: "neutral" as const, settings: {} }, audioKey: speaker, chars: 100, latencyMs: 812.4, audioSec: 8, bytes: 384_000, creditsEstimated: source === "live" ? 0.2 : 0, source });
const pair = (source: "live" | "recorded", evaluation?: Experiment["evaluation"]): Experiment => ({ id: "x", createdAt: "2026-12-25T10:00:00.000Z", scriptId: "EN-1", text: "A line.", language: "en-IN", a: clip("one", source), b: clip("two", source), ...(evaluation && { evaluation }) });
const rating = { a: { natural: 4, clarity: 5 }, b: { natural: 2, words: 3, expressive: 1 }, preferred: "a" as const, note: "=B is flat", at: "2026-12-25T10:05:00.000Z" };
const rows = (text: string) => { const [head, ...rest] = text.trim().split("\r\n").map((r) => r.split(",")); return rest.map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i]]))); };

describe("a comparison and what the listener thought of it", () => {
  it("still opens comparisons saved before ratings existed, and refuses a rating off the scale", () => {
    expect(Experiment.parse(pair("live")).evaluation).toBeUndefined(); expect(Experiment.parse(pair("live", rating)).evaluation).toEqual(rating);
    expect(Experiment.safeParse(pair("live", { ...rating, a: { natural: 6 } })).success).toBe(false);
  });
  it("counts as rated only when something was said", () => {
    expect(isRated(pair("live"))).toBe(false); expect(isRated(pair("live", { a: {}, b: {}, at: rating.at }))).toBe(false); expect(isRated(pair("live", rating))).toBe(true); expect(isRated(pair("live", { a: {}, b: {}, note: "Slow", at: rating.at }))).toBe(true);
  });
  it("writes one row for each side, with the published speaker's name and the ratings", () => {
    const [a, b] = rows(comparisonCsv([pair("live", rating)]));
    expect(a).toMatchObject({ side: "a", model: "Bulbul", speaker: "Roopa", audio_sec: "8", latency_ms: "812", natural: "4", clarity: "5", words: "", preferred: "yes", blind: "no", source: "live", note: "'=B is flat" });
    expect(b).toMatchObject({ side: "b", speaker: "Shubh", natural: "2", words: "3", expressive: "1", preferred: "no" });
  });
  it("gives no waiting time or cost for a recording, because no model was asked", () => { for (const r of rows(comparisonCsv([pair("recorded")]))) expect(r).toMatchObject({ latency_ms: "", credits: "", source: "recorded" }); });
  it("never names the latest model or its speaker", () => {
    const x = pair("live"); x.b = { ...x.b, condition: { ...x.b.condition, voice: "latest" } };
    expect(rows(comparisonCsv([x]))[1]).toMatchObject({ model: "The latest checkpoint of Sarvam's TTS model", speaker: "second" });
  });
  it("says in the file what it is and is not", () => {
    expect(comparisonExport([pair("live", rating)])).toMatchObject({ format: "ananta.comparison", version: 2, notice: expect.stringContaining("not blind") });
    expect(comparisonExport([pair("recorded")]).notice).toContain("Nothing was generated");
  });
});

describe("expressiveness in the blind test", () => {
  const t = newTest(["EN-1"], { voice: "stable", delivery: "neutral", settings: {} }, { voice: "stable", speaker: "two", delivery: "neutral", settings: {} }, 7);
  it("follows the voice, whichever was played first", () => {
    const done = answerTrial(t, 0, { preferred: "none", clarityFirst: 3, claritySecond: 3, expressiveFirst: 5, expressiveSecond: 1, replays: 0 }), firstIs = done.answers[0]!.firstIs, r = ratingsOf(done.answers[0]!);
    expect([r[firstIs].expressive, r[firstIs === "a" ? "b" : "a"].expressive]).toEqual([5, 1]); const sum = summarise(done); expect((firstIs === "a" ? sum.expressiveA : sum.expressiveB)[4]).toBe(1);
    expect(answersCsv(done).split("\r\n")[0]).toContain("expressive_a,expressive_b");
  });
});

it("the names people see are the speakers the server asks for", () => {
  for (const [language, pair] of Object.entries(SPEAKERS)) expect((VOICES as Record<string, readonly string[]>)[language]!.map((v) => v.split("_")[0]), language).toEqual(pair.map((v) => v.name.toLowerCase()));
});
