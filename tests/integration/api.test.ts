import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, AssessResponse, AssistResponse, Capabilities, ErrorCode, TranscribeResponse, TurnResponse } from "@/schemas";
import { SCENARIOS, openingLine } from "@/features/scenarios/data";
import { initialState } from "@/features/simulation/engine/reducer";
import { encodeWav } from "@/lib/wav";
import { handle, ProviderError } from "@/lib/http";
import { fixtureProviders, LIVE_SCOPE, liveProviders } from "@/providers/registry";
import * as assistRoute from "@/app/api/assist/route";
import { defaultDeps } from "@/server/deps";
import { liveConfig } from "@/server/config";
import { LIVE_ENV } from "../server/fakes";
import * as turnRoute from "@/app/api/turn/route";
import * as speechRoute from "@/app/api/speech/route";
import * as assessRoute from "@/app/api/assess/route";
import * as transcribeRoute from "@/app/api/transcribe/route";
import * as capabilitiesRoute from "@/app/api/capabilities/route";

const settings = { scenarioId: "interview", language: "en-IN", characterId: SCENARIOS.interview.characters[0]!.id, difficulty: "firm", seed: 3 } as const;
const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const turnBody = { settings, history: [{ user: null, character: openingLine(settings) }], state: initialState("interview"), reply: "I rewrote the importer and cut errors by 40%.", nodeId: "n1" };
const assistBody = { settings, state: initialState("interview"), previousLine: openingLine(settings), draft: "", explainIn: "en-IN" };
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("one full turn through the API (I1)", () => {
  it("transcribes, replies and assesses with fixtures, and never makes up a voice", async () => {
    const wav = encodeWav(new Float32Array(16000), 16000);
    const t = TranscribeResponse.parse(await (await transcribeRoute.POST(new Request("http://localhost/api/transcribe?scenarioId=interview&language=en-IN&topics=", { method: "POST", body: wav }))).json());
    expect(t).toMatchObject({ source: "fixture", durationSec: 1 });
    const turn = TurnResponse.parse(await (await turnRoute.POST(post({ ...turnBody, reply: t.text }))).json());
    expect(turn).toMatchObject({ source: "fixture", state: { turn: 1 } });
    const speech = await speechRoute.POST(post({ text: turn.character.text, language: "en-IN", voice: "stable", delivery: turn.character.delivery, settings: {} }));
    // The sample version's voices are recordings that the browser plays, so the server has no sound to give and says so.
    expect([speech.status, ApiError.parse(await speech.json()).error.code]).toEqual([422, "not_recorded"]);
    const a = AssessResponse.parse(await (await assessRoute.POST(post({ settings, nodeId: "n1", previousLine: "x", reply: t.text }))).json());
    expect(a.judgements.length).toBeGreaterThan(0);
  });
  it("offers only declared controls", async () => {
    const c = Capabilities.parse(await (await capabilitiesRoute.GET(new Request("http://localhost/api/capabilities"))).json());
    expect(c.source).toBe("fixture");
    const latest = c.voices.find((v) => v.key === "latest")!;
    expect(latest.controls).toEqual([]); // unverified, so none are offered
    const bad = await speechRoute.POST(post({ text: "Hello", language: "en-IN", voice: "latest", delivery: "neutral", settings: { emotion: 1 } }));
    expect(bad.status).toBe(400);
  });
});

describe("errors (I2)", () => {
  it.each(ErrorCode.options)("maps %s to a safe response", async (code) => {
    const res = await handle("test", async () => { throw new ProviderError(code); });
    const body = ApiError.parse(await res.json());
    expect(body.error.code).toBe(code);
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
  it("hides unexpected error text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle("test", async () => { throw new Error("sk-secret at /home/x"); });
    expect(await res.text()).not.toMatch(/secret|home/);
  });
  it.each([["not JSON", "{"], ["wrong shape", "{}"], ["ended conversation", JSON.stringify({ ...turnBody, state: { ...turnBody.state, outcome: "completed" } })]])("rejects %s", async (_, body) => {
    const res = await turnRoute.POST(new Request("http://localhost", { method: "POST", body }));
    expect(res.status).toBe(400);
  });
  it("rejects audio that is not WAV, is too long, or is silent-short", async () => {
    const send = (b: BodyInit) => transcribeRoute.POST(new Request("http://localhost/api/transcribe?scenarioId=interview&language=en-IN&topics=", { method: "POST", body: b }));
    expect((await send("hello")).status).toBe(400);
    expect((await send(encodeWav(new Float32Array(16000 * 29), 16000))).status).toBe(400);
    expect((await send(encodeWav(new Float32Array(1000), 16000))).status).toBe(400);
  });
});

describe("live mode cannot start (I4)", () => {
  const everySwitch = () => {
    for (const [k, v] of Object.entries(LIVE_ENV)) vi.stubEnv(k, v);
  };
  it("is refused on a deployed site even with every setting filled in, and anywhere without a database", async () => {
    everySwitch();
    const status = liveConfig(); expect(status.ready).toBe(true);
    expect(LIVE_SCOPE).not.toBe("all"); expect(await defaultDeps.live()).toBeNull(); // no database is named
    vi.stubEnv("VERCEL", "1"); vi.stubEnv("ANANTA_DATABASE_URL", "local");
    if (status.ready) expect(liveProviders(status.config)).toBeNull();
    expect(await defaultDeps.live()).toBeNull();
    expect(fixtureProviders().source).toBe("fixture");
  });
  it("refuses a live request even with every switch set, and opens no connection", async () => {
    everySwitch();
    const ask = (route: { POST(r: Request): Promise<Response> }, body: unknown) => route.POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body), headers: { host: "localhost", origin: "http://localhost", "x-ananta-mode": "live", "idempotency-key": "k-12345678", "x-ananta-conversation": "c1" } }));
    for (const res of [await ask(turnRoute, turnBody), await ask(speechRoute, { text: "Hi", language: "en-IN", voice: "stable", delivery: "neutral", settings: {} }), await ask(assistRoute, assistBody)])
      expect([res.status, ApiError.parse(await res.json()).error.code]).toEqual([503, "live_off"]);
  });
  it("keeps the public fixtures running whatever the live settings say", async () => {
    everySwitch(); expect((await (await turnRoute.POST(post(turnBody))).json()).source).toBe("fixture");
  });
  it("ignores a request that asks for live", async () => {
    const res = await turnRoute.POST(post({ ...turnBody, mode: "live", source: "live" }));
    expect((await res.json()).source).toBe("fixture");
  });
});

describe("logs (I6)", () => {
  it("contain no conversation text", async () => {
    const out: string[] = [];
    for (const m of ["log", "info", "warn", "error"] as const) vi.spyOn(console, m).mockImplementation((...a) => { out.push(a.join(" ")); });
    await turnRoute.POST(post({ ...turnBody, reply: "zebra crossing on Tuesday" }));
    await turnRoute.POST(post({ ...turnBody, reply: "" }));
    expect(out.length).toBeGreaterThan(0);
    expect(out.join("\n")).not.toMatch(/zebra|Tuesday/);
  });
});

describe("languages stay independent", () => {
  it("runs an English interview answered in mixed Hindi and explained in Telugu", async () => {
    const mine = { ...settings, inputLanguage: "hi-en", explanationLanguage: "te-IN" };
    const turn = TurnResponse.parse(await (await turnRoute.POST(post({ ...turnBody, settings: mine, reply: "मैंने reporting tool ख़ुद बनाया और 6 घंटे बचाए" }))).json());
    expect(turn.character.text).not.toMatch(/[\u0900-\u097F]/); expect(turn.state.topicsCovered).toEqual(["ownership"]);
    const help = AssistResponse.parse(await (await assistRoute.POST(post({ ...assistBody, settings: mine, explainIn: "te-IN" }))).json());
    expect(help.hint).toMatch(/[\u0C00-\u0C7F]/); expect(help.suggestions[0]!.text).toMatch(/[\u0900-\u097F]/);
  });
  it.each([["the character's", { language: "ta-IN" }], ["the person's", { inputLanguage: "ta-IN" }], ["the explanation", { explanationLanguage: "bn-IN" }]])("refuses when %s language is not ready, and does not swap it", async (_, change) => {
    const res = await turnRoute.POST(post({ ...turnBody, settings: { ...settings, ...change } }));
    expect([res.status, (await res.json()).error.code]).toEqual([422, "unsupported_language"]);
  });
});

describe("answer help", () => {
  const help = async (over = {}) => assistRoute.POST(post({ ...assistBody, ...over }));
  it("gives a hint, a reason, and two approaches with gaps to fill", async () => {
    const h = AssistResponse.parse(await (await help()).json());
    expect(h).toMatchObject({ source: "fixture", explainedIn: "en-IN" }); expect(new Set(h.suggestions.map((s) => s.approach)).size).toBe(2);
    expect(h.suggestions.every((s) => s.needs.length > 0 && s.why.length > 0)).toBe(true);
    expect([h.steps.length > 1, h.phrases.length > 1, h.rewrites]).toEqual([true, true, []]);
  });
  it("is the same every time, and moves on with the conversation", async () => {
    const one = await (await help()).text(); expect(await (await help()).text()).toBe(one);
    expect(await (await help({ state: { ...initialState("interview"), topicsCovered: ["ownership"] } })).text()).not.toBe(one);
  });
  it("is withheld by the server in Challenge mode", async () => {
    const res = await help({ settings: { ...settings, mode: "challenge" } }); expect([res.status, (await res.json()).error.code]).toEqual([403, "help_off"]);
    expect((await help({ settings: { ...settings, mode: "challenge" }, after: true })).status).toBe(200); // the review may ask, once the answer is given
  });
  it("refuses a language nobody has written", async () => expect((await help({ explainIn: "ta-IN" })).status).toBe(422));
});
