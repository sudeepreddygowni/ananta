import { describe, expect, it } from "vitest";
import { assemble, clipsOf, experimental, itemsOf, pilot, sameClips } from "@/features/lab/corpus";
import { fakeLatest } from "@/providers/mock/latestFake";
import { encodeWav } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import { Refused } from "@/server/usage/metered";
import { BATCHES, buildCorpus, outsideBatch, planBuild, setupOf, type Entry } from "@/server/corpusBuild";

const latest = LatestTtsConfig.schema.parse({
  url: "https://tts.example/v0", model: "secret-name", fields: { text: "t", language: "l", voice: "v", model: "m" }, audioPath: "out.0", requestIdPath: "id", warningsPath: "notes",
  voices: { "en-IN": ["one"], "hi-IN": ["one"], "hi-en": ["one"], "te-IN": ["one"] }, controls: [], maxChars: 400, creditsPer1000Chars: 5, delivery: { neutral: {}, warm: { before: "~w~ " }, firm: { before: "~f~ " }, curious: {}, hesitant: {} },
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
    let bad = true; const t = run({}, (b) => (bad && b.includes("~w~") && b.includes("what happened after that") ? 500 : null)), r = await t.go();
    expect(r).toMatchObject({ outcome: "incomplete", failed: 1, sent: all }); expect(t.journal.filter((e) => e.outcome === "failed")).toHaveLength(1);
    bad = false; expect(await t.go()).toMatchObject({ outcome: "incomplete", sent: 0 }); expect(await t.go({ again: true })).toMatchObject({ outcome: "complete", sent: 1 });
  });
  it("stops when the shared counter refuses, and does not note a request that never left", async () => {
    let left = 3; const t = run({ spend: async (_, work) => { if (!left--) throw new Refused("pool_limit"); return work({ sending() {}, report() {} }); } });
    expect(await t.go()).toMatchObject({ outcome: "stopped", sent: 3, failed: 0, reason: expect.stringMatching(/research/) }); expect(t.journal.filter((e) => e.outcome === "sent")).toHaveLength(3);
  });
  it("can make a small pilot first: one line in each of four languages, in both voices", async () => {
    const four = clipsOf(pilot("pilot-1")); expect(four).toHaveLength(8); expect(new Set(four.map((w) => w.scriptId))).toEqual(new Set(["EN-2", "HI-2", "TE-2", "MX-4"])); expect(four.every((w) => w.condition.delivery === "neutral" && w.condition.speaker === "one")).toBe(true);
    const t = run({ spec: pilot("pilot-1") }), r = await t.go(); expect(r).toMatchObject({ outcome: "complete", sent: 8 });
    const { blind } = await assemble(pilot("pilot-1"), r.made, "2026-12-25T10:00:00.000Z"); expect(blind.pairs).toHaveLength(4); expect(itemsOf(blind, ["en-IN"], 1).length).toBe(3);
  });
  it("takes the pilot's clips into the whole set instead of paying for them again", async () => {
    const made = await run({ spec: pilot("pilot-1") }).go(), { blind } = await assemble(pilot("pilot-1"), made.made, "2026-12-25T10:00:00.000Z"), shared = sameClips(spec, pilot("pilot-1"), blind); expect(shared).toHaveLength(6); expect(new Set(shared.map((c) => c.scriptId))).toEqual(new Set(["EN-2", "HI-2", "MX-4"]));
    const own = new Map(clipsOf(spec).map((w) => [w.id, w])), first = new Map(clipsOf(pilot("pilot-1")).map((w) => [w.id, w]));
    for (const c of shared) { expect(own.get(c.id)).toMatchObject({ scriptId: c.scriptId, condition: first.get(c.from)!.condition }); expect(first.get(c.from)!.scriptId).toBe(c.scriptId); }
    const t = run(); expect(await t.go({ have: new Set(shared.map((c) => c.id)) })).toMatchObject({ outcome: "complete", sent: all - 6 });
  });
  it("never goes past the batch the owner approved, counting every request ever sent for it", () => {
    const batch = { requests: 30, milli: 7036 }, sent = (n: number, milli = 100): Entry[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, at: "2026-12-26T10:00:00.000Z", outcome: "sent", milli }));
    expect(BATCHES["exp-1"]).toEqual(batch); expect(BATCHES["exp-2"]).toBeUndefined();
    expect(outsideBatch({ requests: 30, credits: 7.036 }, [], batch)).toBeNull(); expect(outsideBatch({ requests: 30, credits: 7.037 }, [], batch)).toMatch(/credits/);
    expect(outsideBatch({ requests: 31, credits: 1 }, [], batch)).toMatch(/requests/); expect(outsideBatch({ requests: 2, credits: 0.4 }, sent(29), batch)).toMatch(/requests/); expect(outsideBatch({ requests: 1, credits: 0.2 }, sent(29), batch)).toBeNull();
    expect(outsideBatch({ requests: 1, credits: 1 }, sent(10, 610), batch)).toMatch(/credits/); expect(outsideBatch({ requests: 1, credits: null }, [], batch)).toMatch(/price/); expect(outsideBatch({ requests: 1, credits: 0.1 }, [], undefined)).toMatch(/approved/);
  });
  it("knows when the private settings have changed since a clip was made, but not when only its price has", async () => {
    const before = await setupOf(latest); expect(before).toMatch(/^[0-9a-f]{64}$/); expect(await setupOf({ ...latest, creditsPer1000Chars: 9, priceConfirmed: true })).toBe(before);
    expect(await setupOf({ ...latest, voices: { ...latest.voices, "en-IN": ["two"] } })).not.toBe(before);
  });
  it("stops at once when the account can't use the model, and when more than one in five fail", async () => {
    const off = run({}, (b) => (b.includes("secret-name") ? 422 : null)); expect(await off.go()).toMatchObject({ outcome: "stopped", reason: "voice_off", sent: 2 });
    const shaky = run({}, () => 500); expect(await shaky.go()).toMatchObject({ outcome: "stopped", reason: expect.stringMatching(/one in five/), sent: 2 });
  });
});
