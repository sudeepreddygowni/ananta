import { describe, expect, it } from "vitest";
import { encodeWav } from "@/lib/wav";
import { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import { fakeLatest } from "@/providers/mock/latestFake";
import { Refused } from "@/server/usage/metered";
import { sanitised, smoke } from "@/server/smoke";

const latest = LatestTtsConfig.schema.parse({
  url: "https://tts.example/v0", model: "secret-name", fields: { text: "t", language: "l", voice: "v", model: "m" }, audioPath: "out", requestIdPath: "id", warningsPath: "notes", voices: { "en-IN": ["one"] },
  controls: [], maxChars: 200, creditsPer1000Chars: 5, delivery: { neutral: {}, warm: { before: "~w~ " }, firm: {}, curious: {}, hesitant: {} },
});
const good = { out: Buffer.from(encodeWav(new Float32Array(16000), 16000)).toString("base64"), id: "req-1", notes: ["secret-name said something"] };
function run(over: Partial<Parameters<typeof smoke>[0]> = {}, answer: () => Promise<Response> = async () => Response.json(good)) {
  const sent: string[] = [];
  const fetch = (async (_: string, init: RequestInit) => { sent.push(init.body as string); return answer(); }) as unknown as typeof globalThis.fetch;
  return { sent, result: smoke({ apiKey: "test-only", latest, fetch, maxCredits: 1, send: true, approved: "Yes, send one.", ...over }) };
}

describe("one-request smoke test", () => {
  it("sends nothing unless told to", async () => {
    const t = run({ send: false }), r = await t.result;
    expect(r).toMatchObject({ outcome: "dry-run", requests: 1, estimatedCredits: expect.any(Number), chars: expect.any(Number) }); expect(t.sent).toHaveLength(0);
  });
  it.each([["a key", { apiKey: "" }], ["the private settings", { latest: null }], ["a price", { latest: { ...latest, creditsPer1000Chars: null } }], ["a limit", { maxCredits: 0 }], ["the owner's approval", { approved: " " }]])("refuses without %s", async (_, over) => {
    const t = run(over); expect((await t.result).outcome).toBe("refused"); expect(t.sent).toHaveLength(0);
  });
  it("refuses when the estimate is above the limit", async () => { const t = run({ maxCredits: 0.001 }); expect(await t.result).toMatchObject({ outcome: "refused", reason: expect.stringMatching(/limit/) }); expect(t.sent).toHaveLength(0); });
  it("sends one neutral line from the study, with nothing added to it", async () => {
    const t = run(); await t.result; expect(t.sent).toHaveLength(1);
    expect(JSON.parse(t.sent[0]!)).toEqual({ t: "Tell me what happened after that.", l: "en-IN", v: "one", m: "secret-name" });
  });
  it("records what the sound is, and whether the answer says anything about billing", async () => {
    const t = run({}, async () => Response.json({ ...good, credits_used: 1 }, { headers: { "x-usage-note": "1" } })), r = await t.result;
    expect(r.sound).toEqual({ format: "WAV, 16-bit mono", sampleRate: 16000, peak: 0, clipped: 0 }); expect(r.seen).toEqual({ fields: ["credits_used", "id", "notes", "out"], headers: expect.arrayContaining(["x-usage-note"]) });
    expect(sanitised(r)).toMatchObject({ billingFacts: true, silent: true }); expect(JSON.stringify(sanitised(r))).not.toMatch(/credits_used|x-usage/);
  });
  it("asks the shared counter first, and sends nothing when it refuses", async () => {
    const t = run({ spend: async () => { throw new Refused("pool_limit"); } }); expect(await t.result).toMatchObject({ outcome: "refused", reason: expect.stringMatching(/research/) }); expect(t.sent).toHaveLength(0);
  });
  it("records the request", async () => {
    const t = run(), r = await t.result;
    expect(r).toMatchObject({ outcome: "ok", status: 200, providerRequestId: "req-1", warnings: ["secret-name said something"], audioSec: 1, actualCredits: null });
    expect(r.latencyMs).toBeGreaterThanOrEqual(0); expect(r.audio!.byteLength).toBeGreaterThan(44);
  });
  it("records a failure, and does not try again", async () => {
    const t = run({}, async () => Response.json({ error: "x" }, { status: 429 })), r = await t.result;
    expect(r).toMatchObject({ outcome: "failed", status: 429, reason: "rate_limited" }); expect(t.sent).toHaveLength(1);
  });
  it("keeps an answer it could not read, because it was paid for", async () => {
    const t = run({}, async () => Response.json({ odd: 1 })), r = await t.result;
    expect(r).toMatchObject({ outcome: "failed", status: 200, reason: "model_invalid", raw: '{"odd":1}' }); expect(t.sent).toHaveLength(1);
  });
  it("shares nothing private about a request", async () => {
    const r = await run().result, shown = JSON.stringify(sanitised(r)); expect(shown).not.toMatch(/secret-name|req-1|tts\.example|~w~/); expect(sanitised(r)).toMatchObject({ outcome: "ok", requests: 1, warnings: 1 });
  });
  it("runs from end to end against the stand-in, with nothing sent", async () => {
    const r = await smoke({ apiKey: "test-only", latest, fetch: fakeLatest(latest), maxCredits: 1, send: true, approved: "rehearsal" }); expect(r).toMatchObject({ outcome: "ok", status: 200, warnings: [] }); expect(r.audioSec).toBeGreaterThan(0.3);
    expect(await smoke({ apiKey: "test-only", latest, fetch: fakeLatest(latest, { status: 422 }), maxCredits: 1, send: true, approved: "rehearsal" })).toMatchObject({ outcome: "failed", reason: "voice_off", status: 422 });
  });
  it("records a dropped connection as having no status", async () => { const t = run({}, async () => { throw new TypeError("x"); }); expect(await t.result).toMatchObject({ outcome: "failed", status: null }); });
});
