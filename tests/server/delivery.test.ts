import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as speechRoute } from "@/app/api/speech/route";
import { encodeWav } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import { compose } from "@/providers/sarvam/delivery";
import { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import type { CallContext } from "@/providers/types";
import { DeliveryIntent, SpeechRequest, type SpeechRequest as Ask } from "@/schemas";
import { speechEstimate, speechTimeout } from "@/server/speechLimits";
import { config } from "./fakes";

/** Every value here is invented. The real tags, names and limits exist only in the private configuration. */
const RAW = {
  url: "https://tts.example/v0", model: "secret-name", fields: { text: "t", language: "l", voice: "v", model: "m" }, audioPath: "out.0", requestIdPath: "meta.id", warningsPath: "meta.notes",
  voices: { "en-IN": ["one", "two"], "hi-IN": ["kavya_hi_conversational"] }, maxChars: 60, creditsPer1000Chars: 5, reserved: "~", fixed: { format: "wav", t: "must not win" },
  controls: [{ id: "a", label: "Control A", field: "hidden_a", min: 0, max: 2, step: 0.1, default: 1 }],
  delivery: { neutral: {}, warm: { before: "~w~ ", controls: { a: 0.9 } }, firm: { before: "~f~ ", after: " ~end~" }, curious: { before: "~c~ " }, hesitant: { before: "~h~ " } },
};
const latest = LatestTtsConfig.schema.parse(RAW);
const ask = (over: Partial<Ask> = {}): Ask => ({ text: "Tell me more.", language: "en-IN", voice: "latest", delivery: "warm", settings: {}, ...over });
const audio = Buffer.from(encodeWav(new Float32Array(1600), 16000)).toString("base64");

function provider(reply: unknown = { out: [audio], meta: { id: "req-1", notes: ["secret-name ignored a field"] } }) {
  const sent: Record<string, unknown>[] = [], notes: unknown[] = [];
  const fetch = (async (_: string, init: RequestInit) => { sent.push(JSON.parse(init.body as string)); return Response.json(reply); }) as unknown as typeof globalThis.fetch;
  const ctx: CallContext = { signal: new AbortController().signal, sending() {}, report() {}, note: (n) => notes.push(n) };
  return { synth: createSarvamProviders({ apiKey: "test-only", fetch, latest }).synth, sent, notes, ctx };
}

describe("delivery mapping", () => {
  it("turns a delivery into private markup and controls", () => {
    expect(compose(ask(), latest)).toEqual({ text: "~w~ Tell me more.", controls: { a: 0.9 } });
    expect(compose(ask({ delivery: "firm" }), latest).text).toBe("~f~ Tell me more. ~end~");
    expect(compose(ask({ delivery: "neutral" }), latest)).toEqual({ text: "Tell me more.", controls: {} });
  });
  it("lets a control the person set win over the mapping", () => expect(compose(ask({ settings: { a: 1.4 } }), latest).controls).toEqual({ a: 1.4 }));
  it("counts markup towards the length limit", () => {
    expect(() => compose(ask({ delivery: "neutral", text: "x".repeat(60) }), latest)).not.toThrow();
    expect(() => compose(ask({ text: "x".repeat(60) }), latest)).toThrow(expect.objectContaining({ code: "too_large" }));
  });
  it("refuses text that uses the private markup characters", () => expect(() => compose(ask({ text: "~f~ hi" }), latest)).toThrow(expect.objectContaining({ code: "bad_input" })));
});

describe("private configuration", () => {
  const fits = (over: object) => LatestTtsConfig.schema.safeParse({ ...RAW, ...over }).success;
  it("needs a decision for every delivery", () => {
    for (const d of DeliveryIntent.options) expect(fits({ delivery: { ...RAW.delivery, [d]: undefined } }), d).toBe(false);
  });
  it("refuses a delivery that uses an unknown control or a value out of range", () => {
    expect(fits({ delivery: { ...RAW.delivery, warm: { controls: { zzz: 1 } } } })).toBe(false);
    expect(fits({ delivery: { ...RAW.delivery, warm: { controls: { a: 9 } } } })).toBe(false);
  });
  it("needs a named voice for each language it lists", () => expect(fits({ voices: { "en-IN": [] } })).toBe(false));
});

describe("text that may be spoken", () => {
  const ok = (text: string) => SpeechRequest.safeParse(ask({ text })).success;
  it.each(["[aside] hi", "<break/> hi", "{x} hi", "［x］ hi", "﹤b﹥ hi", "&lt;b&gt; hi", "&#60;b hi", "【x】 hi"])("refuses markup: %s", (t) => expect(ok(t)).toBe(false));
  it.each(["R&D (last year), 40% & ₹12 lakh.", "मैंने 3 महीने काम किया।", "It's 9:30 - ready?"])("accepts plain speech: %s", (t) => expect(ok(t)).toBe(true));
});

describe("speaking with the latest model", () => {
  it("sends markup, keeps it out of the answer, and passes on the identifier and warnings", async () => {
    const t = provider(), wav = await t.synth.synthesize(ask(), t.ctx);
    expect(t.sent).toEqual([{ t: "~w~ Tell me more.", l: "en-IN", v: "one", m: "secret-name", hidden_a: 0.9, format: "wav" }]);
    expect(wav.byteLength).toBeGreaterThan(44);
    expect(t.notes).toEqual([{ providerRequestId: "req-1", warnings: ["secret-name ignored a field"] }]);
  });
  it("uses the second speaker when asked, and refuses one that is not configured", async () => {
    const t = provider();
    await t.synth.synthesize(ask({ speaker: "two" }), t.ctx); expect(t.sent[0]!.v).toBe("two");
    await expect(t.synth.synthesize(ask({ language: "hi-IN", speaker: "two" }), t.ctx)).rejects.toMatchObject({ code: "unsupported_language" });
    expect(t.sent).toHaveLength(1);
  });
  it("says when the account does not have the model, and does not count it as spent", async () => {
    const fetch = (async () => Response.json({ error: { message: "secret-name" } }, { status: 422 })) as unknown as typeof globalThis.fetch;
    const { synth } = createSarvamProviders({ apiKey: "test-only", fetch, latest });
    await expect(synth.synthesize(ask())).rejects.toMatchObject({ code: "voice_off", billed: "no" });
    await expect(synth.synthesize(ask({ voice: "stable" }))).rejects.toMatchObject({ code: "bad_input" });
  });
  it("never falls back to the other voice", async () => {
    const t = provider();
    await expect(t.synth.synthesize(ask({ language: "te-IN" }), t.ctx)).rejects.toMatchObject({ code: "unsupported_language" });
    expect(t.sent).toHaveLength(0);
  });
  it("ignores an identifier that is not one", async () => {
    const t = provider({ out: [audio], meta: { id: "has spaces and words", notes: "x" } });
    await t.synth.synthesize(ask(), t.ctx); expect(t.notes).toEqual([{ warnings: [] }]);
  });
  it("tells the page which languages are configured", () => {
    const v = provider().synth.capabilities();
    expect(v.find((x) => x.key === "latest")!.languages).toEqual(["en-IN", "hi-IN"]); expect(v.find((x) => x.key === "stable")!.languages).toContain("te-IN");
    expect(JSON.stringify(v)).not.toMatch(/~|hidden_a|secret-name/);
    // Only where both models read with the same person's voice is a comparison about the model alone.
    expect(v.find((x) => x.key === "latest")!.sameSpeaker).toEqual([{ language: "hi-IN", speaker: "one" }]);
  });
});

describe("speech limits", () => {
  it("prices the text with its markup", () => {
    const c = config({ latestTts: latest });
    expect(speechEstimate(ask(), c)).toEqual({ milli: 85, units: 17 }); // 4 + 13 characters at 5 credits per 1,000
    expect(speechEstimate(ask({ voice: "stable" }), c)).toEqual({ milli: 26, units: 13 });
    expect(speechEstimate(ask(), config())).toBeNull();
    expect(speechEstimate(ask(), config({ latestTts: { ...latest, creditsPer1000Chars: null } }))).toBeNull();
    expect(speechEstimate(ask(), config({ latestTts: { ...latest, creditsPer1000Chars: 0 } }))).toMatchObject({ milli: 0 }); // confirmed free, still counted as a call
  });
  it("waits longer for the expressive voice", () => expect([speechTimeout(ask({ voice: "stable" })), speechTimeout(ask())]).toEqual([30_000, 90_000]));
});

describe("speech route", () => {
  afterEach(() => vi.restoreAllMocks());
  const send = (body: object) => speechRoute(new Request("https://ananta.test/api/speech", { method: "POST", body: JSON.stringify(body) }));
  it("has no sound to give without a live model, for either voice", async () => {
    for (const voice of ["stable", "latest"] as const) { const res = await send(ask({ voice })); expect([res.status, res.headers.get("x-ananta-voice"), (await res.json()).error.code]).toEqual([422, null, "not_recorded"]); }
  });
  it("refuses markup before any provider is chosen", async () => expect((await send(ask({ text: "[aside] hi" }))).status).toBe(400));
});
