import { describe, expect, it } from "vitest";
import { assemble, clipsOf, experimental } from "@/features/lab/corpus";
import { fakeLatest } from "@/providers/mock/latestFake";
import { encodeWav } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import { buildCorpus, planBuild, type Entry } from "@/server/corpusBuild";

const latest = LatestTtsConfig.schema.parse({
  url: "https://tts.example/v0", model: "secret-name", fields: { text: "t", language: "l", voice: "v", model: "m" }, audioPath: "out.0", requestIdPath: "id", warningsPath: "notes",
  voices: { "en-IN": ["one"], "hi-IN": ["one"], "hi-en": ["one"] }, controls: [], maxChars: 400, creditsPer1000Chars: 5, delivery: { neutral: {}, warm: { before: "~w~ " }, firm: { before: "~f~ " }, curious: {}, hesitant: {} },
});
const spec = experimental("exp-1"), all = clipsOf(spec).length;
function run(over: Partial<Parameters<typeof buildCorpus>[0]> = {}, broken: (body: string) => number | null = () => null) {
  const sent: string[] = [], journal: Entry[] = [], saved = new Set<string>(), tone = Buffer.from(encodeWav(Float32Array.from({ length: 9000 }, (_, n) => Math.sin(n / 9) / 4), 24000)).toString("base64");
  const fetch = (async (url: string, init: RequestInit) => { const body = String(init.body); sent.push(body); const status = broken(body); return status ? Response.json({}, { status }) : url === latest.url ? fakeLatest(latest)(url, init) : Response.json({ audios: [tone] }); }) as unknown as typeof globalThis.fetch;
  const go = (more: Partial<Parameters<typeof buildCorpus>[0]> = {}) => buildCorpus({ spec, synth: createSarvamProviders({ apiKey: "test-only", latest, fetch }).synth, latest, maxCredits: 50, approved: "Yes, up to 50.", have: saved, journal: [...journal], record: (e) => journal.push(e), save: (id) => { saved.add(id); return `/api/corpus/exp-1/${id}`; }, ...over, ...more });
  return { go, sent, journal, saved };
}

describe("making the study's clips", () => {
  it("shows the number of requests and the cost first, and has no cost while a price is unknown", () => {
    expect(planBuild(spec, new Set(), latest)).toMatchObject({ clips: all, requests: all, credits: expect.any(Number) });
    expect(planBuild(spec, new Set(), { ...latest, creditsPer1000Chars: null }).credits).toBeNull(); expect(planBuild(spec, new Set(), null).credits).toBeNull(); expect(planBuild(spec, new Set(), { ...latest, creditsPer1000Chars: 0 }).credits).toBeGreaterThan(0); // Bulbul still costs
  });
  it.each([["a price", { latest: { ...latest, creditsPer1000Chars: null } }, /price/], ["approval", { approved: " " }, /approval/], ["a limit", { maxCredits: 0 }, /limit/], ["enough of a limit", { maxCredits: 0.1 }, /above the limit/]])("sends nothing without %s", async (_, over, why) => {
    const t = run(over); expect(await t.go()).toMatchObject({ outcome: "refused", sent: 0, reason: expect.stringMatching(why) }); expect(t.sent).toHaveLength(0); expect(t.journal).toHaveLength(0);
  });
  it("makes every clip once, and a second run sends nothing", async () => {
    const t = run(), r = await t.go(); expect(r).toMatchObject({ outcome: "complete", sent: all, failed: 0 }); expect(t.sent).toHaveLength(all); expect(new Set(t.sent).size).toBe(all);
    expect(await t.go()).toMatchObject({ outcome: "complete", sent: 0, credits: 0 }); expect(t.sent).toHaveLength(all);
    const { blind, key } = await assemble(spec, r.made, "2026-12-25T10:00:00.000Z"); expect(blind.stimuli).toHaveLength(all); expect(JSON.stringify([blind, key])).not.toMatch(/secret-name|tts\.example|~w~/); expect(Object.values(key.clips).every((c) => c.generationMs !== null)).toBe(true);
  });
  it("records a failed request as spent, does not repeat it by itself, and repeats it only when told to", async () => {
    let bad = true; const t = run({}, (b) => (bad && b.includes("~w~") && b.includes("How") ? 500 : bad && b.includes("Which part") && b.includes("~w~") ? 500 : null)), r = await t.go();
    expect(r).toMatchObject({ outcome: "incomplete", failed: 1, sent: all }); expect(t.journal.filter((e) => e.outcome === "failed")).toHaveLength(1);
    bad = false; expect(await t.go()).toMatchObject({ outcome: "incomplete", sent: 0 }); expect(await t.go({ again: true })).toMatchObject({ outcome: "complete", sent: 1 });
  });
  it("stops at once when the account can't use the model, and when more than one in five fail", async () => {
    const off = run({}, (b) => (b.includes("secret-name") ? 422 : null)); expect(await off.go()).toMatchObject({ outcome: "stopped", reason: "voice_off", sent: 2 });
    const shaky = run({}, () => 500); expect(await shaky.go()).toMatchObject({ outcome: "stopped", reason: expect.stringMatching(/one in five/), sent: 2 });
  });
});
