import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, AssessResponse, Capabilities, ErrorCode, TranscribeResponse, TurnResponse } from "@/schemas";
import { SCENARIOS, openingLine } from "@/features/scenarios/data";
import { initialState } from "@/features/simulation/engine/reducer";
import { encodeWav, parseWav } from "@/lib/wav";
import { handle, ProviderError } from "@/lib/http";
import { getProviders, providerMode } from "@/providers/registry";
import * as turnRoute from "@/app/api/turn/route";
import * as speechRoute from "@/app/api/speech/route";
import * as assessRoute from "@/app/api/assess/route";
import * as transcribeRoute from "@/app/api/transcribe/route";
import * as capabilitiesRoute from "@/app/api/capabilities/route";

const settings = { scenarioId: "interview", language: "en-IN", characterId: SCENARIOS.interview.characters[0]!.id, difficulty: "firm", seed: 3 } as const;
const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const turnBody = { settings, history: [{ user: null, character: openingLine(settings) }], state: initialState("interview"), reply: "I rewrote the importer and cut errors by 40%.", nodeId: "n1" };
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("one full turn through the API (I1)", () => {
  it("transcribes, replies, speaks and assesses with fixtures", async () => {
    const wav = encodeWav(new Float32Array(16000), 16000);
    const t = TranscribeResponse.parse(await (await transcribeRoute.POST(new Request("http://localhost/api/transcribe?scenarioId=interview&language=en-IN&topics=", { method: "POST", body: wav }))).json());
    expect(t).toMatchObject({ source: "fixture", durationSec: 1 });
    const turn = TurnResponse.parse(await (await turnRoute.POST(post({ ...turnBody, reply: t.text }))).json());
    expect(turn).toMatchObject({ source: "fixture", state: { turn: 1 } });
    const speech = await speechRoute.POST(post({ text: turn.character.text, language: "en-IN", voice: "stable", delivery: turn.character.delivery, settings: {} }));
    expect(speech.headers.get("x-ananta-source")).toBe("fixture");
    expect(parseWav(await speech.arrayBuffer())!.durationSec).toBeGreaterThan(0.5);
    const a = AssessResponse.parse(await (await assessRoute.POST(post({ settings, nodeId: "n1", previousLine: "x", reply: t.text }))).json());
    expect(a.judgements.length).toBeGreaterThan(0);
  });
  it("offers only declared controls", async () => {
    const c = Capabilities.parse(await (await capabilitiesRoute.GET()).json());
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
  it("defaults to fixtures", () => expect(providerMode()).toBe("fixture"));
  it("refuses live calls even with every switch and a key set, and opens no connection", async () => {
    vi.stubEnv("ANANTA_PROVIDER_MODE", "live"); vi.stubEnv("ANANTA_LIVE_ENABLED", "true"); vi.stubEnv("SARVAM_API_KEY", "test-only");
    expect(() => getProviders()).toThrow(ProviderError);
    const res = await turnRoute.POST(post(turnBody));
    expect([res.status, ApiError.parse(await res.json()).error.code]).toEqual([503, "live_off"]);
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
