import { describe, expect, it } from "vitest";
import { encodeWav } from "@/lib/wav";
import { CASES, runCase, type MatrixInput } from "@/server/matrix";

const wav = encodeWav(Float32Array.from({ length: 32000 }, (_, i) => Math.sin(i / 9) * 0.3), 16000);
const answers: [RegExp, object][] = [
  [/text-to-speech$/, { audios: [Buffer.from(wav).toString("base64")] }],
  [/speech-to-text$/, { transcript: "Tell me what you did yourself.", language_code: "en-IN" }],
  [/chat\/completions$/, { choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ dialogue: "What did you do yourself?", delivery: "curious", followUpIntent: "probe", proposal: { patienceDelta: 0, trustDelta: 0, topicsCovered: [], newFacts: [], offerLpa: null, reasonGiven: null, userDecision: "none", wantsToEnd: false } }) } }], usage: { prompt_tokens: 100, completion_tokens: 40 } }],
];
function run(id: string, over: Partial<MatrixInput> = {}, status = 200) {
  const sent: string[] = [];
  const fetch = (async (url: string) => { sent.push(url); return Response.json(status === 200 ? answers.find(([r]) => r.test(url))![1] : {}, { status }); }) as unknown as typeof globalThis.fetch;
  return { sent, result: runCase(CASES.find((c) => c.id === id)!, { apiKey: "test-only", latest: null, fetch, send: true, maxMilli: 500, audio: () => wav, ...over }) };
}

describe("request matrix", () => {
  it("covers hearing, thinking and speaking in English, Hindi and Telugu, cheaply", async () => {
    for (const service of ["tts", "stt", "chat"]) for (const l of ["en-IN", "hi-IN", "te-IN"]) expect(CASES.some((c) => c.service === service && c.language === l), `${service} ${l}`).toBe(true);
    let total = 0;
    for (const c of CASES) total += (await run(c.id, { send: false }).result).estimateMilli;
    expect(total).toBeLessThan(2_000);
  });
  it("sends nothing in a dry run", async () => { const t = run("speak-en", { send: false }); expect(await t.result).toMatchObject({ outcome: "dry-run", estimateMilli: expect.any(Number) }); expect(t.sent).toHaveLength(0); });
  it("refuses above the limit", async () => { const t = run("speak-en", { maxMilli: 1 }); expect(await t.result).toMatchObject({ outcome: "refused" }); expect(t.sent).toHaveLength(0); });
  it("cannot test hearing before there is something to hear", async () => { const t = run("hear-en", { audio: () => null }); expect(await t.result).toMatchObject({ outcome: "refused" }); expect(t.sent).toHaveLength(0); });
  it.each(["speak-te", "hear-en", "reply-hi"])("records one validated request for %s", async (id) => {
    const t = run(id), r = await t.result;
    expect(r).toMatchObject({ outcome: "ok", status: 200, valid: true, reportedMilli: expect.any(Number), latencyMs: expect.any(Number) }); expect(t.sent).toHaveLength(1);
  });
  it("records a refusal and does not try again", async () => { const t = run("reply-en", {}, 429); expect(await t.result).toMatchObject({ outcome: "failed", status: 429, reason: "rate_limited", valid: false }); expect(t.sent).toHaveLength(1); });
  it("never lists the latest model here, because it has its own approval", () => expect(JSON.stringify(CASES)).not.toMatch(/latest/));
});
