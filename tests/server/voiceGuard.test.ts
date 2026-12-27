import { expect, it, vi, afterEach, beforeEach } from "vitest";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { issueToken, COOKIE } from "@/server/access";
import { encodeWav } from "@/lib/wav";
import { maximumMilli, withVoiceGuard } from "../../scripts/voiceGuard";
import { config, durableFake } from "./fakes";

// The local-only scope is exercised with an injected fake transport, including on CI.
beforeEach(() => { vi.stubEnv("CI", undefined); });
afterEach(() => vi.unstubAllEnvs());
const origin = "http://127.0.0.1:3100", en = "en-IN", hi = "hi-IN";
const english = "Pack four shirts", hindi = "चार कमीज़ें पैक करें";
const audio = encodeWav(new Float32Array(16000), 16000);
async function setup() {
  const c = config({ limits: { requestMilli: 2000, accessMilli: 10000, conversationMilli: 10000, globalMilli: 50000, poolMilli: 20000, inFlight: 1 } });
  const store = durableFake(), now = Date.now(), access = issueToken(c, "demo", now);
  await store.openAccess({ id: access.id, kind: "demo", now, expiresAt: access.expiresAt });
  const journal = join(tmpdir(), "ananta-test-" + crypto.randomUUID());
  const controller = new AbortController();
  const halt = vi.spyOn(store, "halt");
  const transport = vi.fn(async (url: Parameters<typeof fetch>[0], options?: RequestInit) => {
    const ledger = await readFile(journal, "utf8");
    expect(ledger.trim().split("\n")).toHaveLength(transport.mock.calls.length);
    expect((await store.summary()).usedMilli).toBeGreaterThan(0);
    const path = new URL(String(url)).pathname;
    if (path === "/speech-to-text") return Response.json({ transcript: (options?.body as FormData).get("language_code") === en ? english : hindi });
    if (path === "/translate") return Response.json({ translated_text: hindi });
    if (path === "/text-to-speech") return Response.json({ audios: [Buffer.from(audio).toString("base64")] });
    if (path === "/v2/systemone") return Response.json({ answers: { f1: { type: "noul", noul: 0.9 } }, usage: { input_tokens: 34 } });
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"parts":[]}' } }], usage: { prompt_tokens: 40, completion_tokens: 10 } });
  });
  const opts = { config: c, store, origin, journal, accessId: access.id, conversation: "one", transport, signal: controller.signal };
  const request = (path: string, body: unknown, more = {}) => new Request(origin + "/api/" + path, {
    method: "POST", headers: { origin, "x-ananta-mode": "live", "idempotency-key": crypto.randomUUID(), "x-ananta-conversation": "one", cookie: COOKIE + "=" + access.token, ...more },
    body: body instanceof ArrayBuffer ? body : JSON.stringify(body),
  });
  const hear = (lang = en) => request("check/hear?language=" + lang, audio);
  const facts = (language = hi) => request("check/facts", { language, text: language === en ? english : hindi });
  const match = (lang = hi) => request("check/match", { pairs: [{ id: "f1", a: { text: "a", language: lang }, b: { text: "b", language: hi } }] });
  const speech = (text = hindi) => request("speech", { language: hi, text, settings: {}, voice: "stable", delivery: "neutral" });
  const initial = () => [hear(), facts(en), request("translate", { text: english, from: en, to: hi, style: "everyday", latin: false }), facts()];
  return { opts, halt, controller, request, hear, initial, facts, speech, match, transport };
}

it("reserves all 17 slots before sending, closes immediately and refuses restart", async () => {
  const s = await setup();
  const result = await withVoiceGuard(s.opts, async ({ dispatch, permitRound }) => {
    for (const r of [...s.initial(), s.match(en)]) await dispatch(r);
    for (const n of [1, 2, 3] as const) {
      await permitRound(n);
      for (const r of [s.speech(), s.hear(hi), s.facts(), s.match()]) await dispatch(r);
    }
    expect(s.halt).toHaveBeenCalledOnce();
    await expect(dispatch(s.hear())).rejects.toThrow();
  });
  expect(result).toEqual({ sends: 17, reserved: 9659 });
  expect(maximumMilli).toBe(9659);
  await expect(withVoiceGuard(s.opts, async () => {})).rejects.toThrow(/EEXIST/);
  expect(s.transport).toHaveBeenCalledTimes(17);
});
it("skips optional comparisons, closes early on completion and rejects out-of-scope use", async () => {
  const s = await setup();
  let later!: (r: Request) => Promise<Response>;
  const res = await withVoiceGuard(s.opts, async ({ dispatch, permitRound }) => {
    later = dispatch;
    for (const r of s.initial()) await dispatch(r);
    await permitRound(1);
    for (const r of [s.speech(), s.hear(hi), s.facts()]) await dispatch(r);
  });
  expect(res.sends).toBe(7);
  await expect(later(s.match())).rejects.toThrow();
  expect(s.halt).toHaveBeenCalledOnce();
});
it.each(["concurrency","duplicate","replay","budget","failed","interrupted","overlong","timeout","badUsage","storeLimit","switchedOff","unknown","wrongConversation","wrongCookie","longAudio","tooLongSpeech","unapprovedRound","method","repeatedTap"])("%s fails closed", async kind => {
  const s = await setup();
  if (kind === "failed") s.transport.mockRejectedValueOnce(Error("network uncertain"));
  if (kind === "budget") Object.assign(s.opts, { ceilingMilli: 236 });
  if (kind === "storeLimit") s.opts.config.limits.requestMilli = 236;
  if (kind === "switchedOff") await s.opts.store.halt();
  if (kind === "overlong") s.transport.mockResolvedValueOnce(Response.json({ transcript: "x".repeat(201) }));
  if (kind === "timeout") s.transport.mockImplementationOnce(async () => { s.controller.abort(); throw Error("aborted"); });
  const sent = await withVoiceGuard(s.opts, async ({ dispatch, permitRound }) => {
    const r = s.hear();
    if (kind === "concurrency") {
      const both = await Promise.allSettled([dispatch(r), dispatch(s.hear())]);
      expect(both.every(x => x.status === "rejected")).toBe(true);
      throw Error("checked");
    }
    if (kind === "unknown") return void await dispatch(s.request("chat", {}));
    if (kind === "wrongConversation") return void await dispatch(s.request("check/hear?language=en-IN", audio, { "x-ananta-conversation": "two" }));
    if (kind === "wrongCookie") return void await dispatch(s.request("check/hear?language=en-IN", audio, { cookie: "" }));
    if (kind === "longAudio") return void await dispatch(s.request("check/hear?language=en-IN", encodeWav(new Float32Array(28*16000),16000)));
    if (kind === "method") return void await dispatch(new Request(r.url));
    if (kind === "tooLongSpeech" || kind === "unapprovedRound") {
      for (const q of s.initial()) await dispatch(q);
      if (kind === "tooLongSpeech") await permitRound(1);
      return void await dispatch(s.speech(kind === "tooLongSpeech" ? "x".repeat(401) : hindi));
    }
    const copy = r.clone();
    await dispatch(r);
    if (kind === "duplicate") await dispatch(copy);
    if (kind === "repeatedTap") await dispatch(s.hear());
    if (kind === "replay") await dispatch(s.speech());
    if (kind === "interrupted") s.controller.abort();
    if (kind === "badUsage") s.transport.mockResolvedValueOnce(Response.json({ choices: [{finish_reason:"stop",message:{content:'{"parts":[]}'}}], usage: {prompt_tokens:1,completion_tokens:601} }));
    await dispatch(s.facts(en));
  }).then(() => true, () => false);
  expect(sent).toBe(false);
  expect(s.halt).toHaveBeenCalled();
  const expected = ["tooLongSpeech","unapprovedRound"].includes(kind) ? 4 : kind === "badUsage" ? 2 :
    ["duplicate","repeatedTap","replay","interrupted","timeout","failed","overlong"].includes(kind) ? 1 : 0;
  expect(s.transport).toHaveBeenCalledTimes(expected);
  if (["timeout","failed","overlong"].includes(kind)) expect(await s.opts.store.spent(s.opts.accessId)).toBe(237);
});

it("keeps the journal when the shared counter cannot settle", async () => {
  const s = await setup();
  vi.spyOn(s.opts.store, "settle").mockRejectedValue(Error("unavailable"));
  await expect(withVoiceGuard(s.opts, async g => { await g.dispatch(s.hear()); })).rejects.toThrow();
  expect(s.halt).toHaveBeenCalled();
  expect(await s.opts.store.spent(s.opts.accessId)).toBe(237);
});
it("rejects a changed transcript, even within the input bound", async () => {
  const s = await setup();
  await expect(withVoiceGuard(s.opts, async g => {
    await g.dispatch(s.hear());
    await g.dispatch(s.request("check/facts", { text: "Something else", language: en }));
  })).rejects.toThrow();
  expect(s.transport).toHaveBeenCalledOnce();
});
it("halts while waiting for the supervisor", async () => {
  const s = await setup();
  await expect(withVoiceGuard(s.opts, async () => {
    s.controller.abort();
    await new Promise(() => {});
  })).rejects.toThrow();
  expect(s.halt).toHaveBeenCalled();
});
it("blocks the second send at an aggregate ceiling below the next reservation", async () => {
  const s = await setup();
  await expect(withVoiceGuard({ ...s.opts, ceilingMilli: 579 }, async g => {
    await g.dispatch(s.hear()); await g.dispatch(s.facts(en));
  })).rejects.toThrow();
  expect(s.transport).toHaveBeenCalledOnce();
});
it("rejects missing usage before any result can be used", async () => {
  const s = await setup();
  await expect(withVoiceGuard(s.opts, async g => {
    await g.dispatch(s.hear());
    s.transport.mockResolvedValueOnce(Response.json({ choices: [{finish_reason:"stop",message:{content:'{"parts":[]}'}}] }));
    await g.dispatch(s.facts(en));
  })).rejects.toThrow();
  expect(await s.opts.store.spent(s.opts.accessId)).toBe(9 + 343); // known 1 s STT, unknown extraction held in full
  expect(await readFile(s.opts.journal, "utf8")).toContain('"reserved":580');
});
