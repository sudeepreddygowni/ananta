import { afterEach, describe, expect, it, vi } from "vitest";
import { askJudgements, askSpeech, askTurn, FIXTURE, type Via } from "@/lib/api";
import { access, enter, leave, refresh } from "@/lib/live";

const ask = { text: "Hello", language: "en-IN", voice: "latest", delivery: "neutral", settings: {} } as const;
const live: Via = { source: "live", conversation: "c-1", key: "k-12345678" };
const sent: { url: string; init: RequestInit }[] = [];
const answer = (headers: Record<string, string>, body: BodyInit = new ArrayBuffer(8), status = 200) => vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { sent.push({ url, init }); return new Response(body, { status, headers }); });
afterEach(() => { vi.unstubAllGlobals(); sent.length = 0; });

describe("which voice spoke", () => {
  it("accepts the voice that was asked for", async () => { answer({ "x-ananta-source": "live", "x-ananta-voice": "latest" }); expect((await askSpeech(ask, live)).source).toBe("live"); });
  it.each(["stable", null])("refuses audio from another voice (%s), so a comparison is never mislabelled", async (voice) => { answer({ "x-ananta-source": "live", ...(voice && { "x-ananta-voice": voice }) }); await expect(askSpeech(ask, live)).rejects.toMatchObject({ code: "model_invalid" }); });
});

describe("live and fixture calls", () => {
  it("asks for live only when the conversation is live", async () => {
    answer({}, JSON.stringify({ judgements: [], source: "fixture" })); await askJudgements({} as never, FIXTURE);
    expect(Object.keys(sent[0]!.init.headers!)).toEqual(["content-type"]);
    answer({ "x-ananta-source": "live", "x-ananta-voice": "latest", "x-ananta-cost": "140" });
    expect(await askSpeech(ask, live)).toMatchObject({ source: "live", costMilli: 140 });
    expect(sent[1]!.init.headers).toMatchObject({ "x-ananta-mode": "live", "idempotency-key": "k-12345678", "x-ananta-conversation": "c-1" });
  });
  it("never accepts a fixture as the answer to a live request, or the other way round", async () => {
    answer({ "x-ananta-source": "fixture", "x-ananta-voice": "latest" }); await expect(askSpeech(ask, live)).rejects.toMatchObject({ code: "model_invalid" });
    answer({}, JSON.stringify({ judgements: [], source: "live" })); await expect(askJudgements({} as never, FIXTURE)).rejects.toMatchObject({ code: "model_invalid" });
    answer({}, JSON.stringify({ character: { text: "Hi", delivery: "warm" }, state: { turn: 1, phase: "probe", patience: 5, trust: 5, topicsCovered: [], facts: [], offer: null, outcome: "open" }, source: "fixture" }));
    await expect(askTurn({} as never, live)).rejects.toMatchObject({ code: "model_invalid" });
  });
  it("makes a new key for each attempt when none is given", async () => {
    answer({ "x-ananta-source": "live", "x-ananta-voice": "latest" });
    await askSpeech(ask, { source: "live", conversation: "c" }); await askSpeech(ask, { source: "live", conversation: "c" });
    const keys = sent.map((s) => (s.init.headers as Record<string, string>)["idempotency-key"]); expect(new Set(keys).size).toBe(2); expect(keys[0]).toMatch(/^[\w-]{8,80}$/);
  });
});

describe("live access in the browser", () => {
  const status = (o: object) => JSON.stringify({ available: true, active: true, expiresAt: "2026-12-25T12:00:00.000Z", kind: "demo", creditsLeft: 30, ...o });
  it("is closed until the server says otherwise, and stays closed when the check fails", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); }); await refresh(); expect(access.get()).toMatchObject({ available: false, active: false });
  });
  it("opens with a code, counts what is spent, and closes again", async () => {
    answer({}, status({})); await enter("some-code-here"); expect(access.get()).toMatchObject({ active: true, creditsLeft: 30 });
    expect(JSON.parse(sent[0]!.init.body as string)).toEqual({ code: "some-code-here" });
    answer({ "x-ananta-source": "live", "x-ananta-voice": "latest", "x-ananta-cost": "500" }); await askSpeech(ask, live); expect(access.get().creditsLeft).toBe(29.5);
    answer({}, status({ active: false, kind: null, creditsLeft: null, expiresAt: null })); await leave(); expect(access.get().active).toBe(false);
  });
  it("notices when access has ended", async () => {
    answer({}, status({})); await enter("some-code-here");
    answer({}, JSON.stringify({ error: { code: "unauthorised", message: "x", retryable: false, requestId: "r" } }), 401);
    await expect(askSpeech(ask, live)).rejects.toMatchObject({ code: "unauthorised" }); expect(access.get().active).toBe(false);
  });
});
