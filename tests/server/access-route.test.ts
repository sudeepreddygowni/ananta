import { describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/access/route";
import { mockProviders } from "@/providers/mock";
import { ACCESS_SECONDS, COOKIE, issueToken } from "@/server/access";
import { capabilitiesHandler } from "@/server/capabilities";
import { accessHandlers } from "@/server/accessRoutes";
import { config, durableFake, T0 } from "./fakes";

function setup() {
  const c = config(), store = durableFake(); let now = T0;
  const h = accessHandlers({ now: () => now, live: async () => ({ config: c, store, providers: mockProviders }) });
  const req = (method: string, o: { code?: unknown; cookie?: string; ip?: string; origin?: string } = {}) => new Request("https://ananta.test/api/access", {
    method, ...(method === "POST" && { body: JSON.stringify({ code: o.code }) }),
    headers: { host: "ananta.test", origin: o.origin ?? "https://ananta.test", "x-real-ip": o.ip ?? "192.0.2.1", ...(o.cookie && { cookie: o.cookie }) },
  });
  return { h, req, store, later: (ms: number) => { now += ms; } };
}
const enter = async (t: ReturnType<typeof setup>) => (await t.h.POST(t.req("POST", { code: "correct-horse-battery" }))).headers.get("set-cookie")!.split(";")[0]!;

describe("demo access", () => {
  it("gives a locked-down cookie for the right code", async () => {
    const t = setup(), r = await t.h.POST(t.req("POST", { code: "correct-horse-battery" }));
    expect(r.status).toBe(200);
    expect(r.headers.get("set-cookie")).toMatch(new RegExp(`^${COOKIE}=v1\\..*; Path=/; Max-Age=${ACCESS_SECONDS}; HttpOnly; Secure; SameSite=Strict$`));
    expect(await r.text()).not.toMatch(/correct-horse|v1\./);
  });
  it("refuses a wrong code, and stops guessing after five tries", async () => {
    const t = setup(), tries = [];
    for (let i = 0; i < 6; i++) tries.push((await t.h.POST(t.req("POST", { code: `wrong-${i}-code` }))).status);
    expect(tries).toEqual([401, 401, 401, 401, 401, 429]);
    expect((await t.h.POST(t.req("POST", { code: "correct-horse-battery" }))).status).toBe(429); // the right code does not help a guesser
    expect((await t.h.POST(t.req("POST", { code: "correct-horse-battery", ip: "192.0.2.9" }))).status).toBe(200);
    t.later(15 * 60_000); expect((await t.h.POST(t.req("POST", { code: "correct-horse-battery" }))).status).toBe(200);
  });
  it("limits guesses from many addresses together", async () => {
    const t = setup(); let last = 0;
    for (let i = 0; i < 61; i++) last = (await t.h.POST(t.req("POST", { code: "wrong", ip: `198.51.100.${i}` }))).status;
    expect(last).toBe(429);
  });
  it("knows who is in, and forgets them when they leave or time runs out", async () => {
    const t = setup(), cookie = await enter(t);
    const status = async () => (await t.h.GET(t.req("GET", { cookie }))).json();
    expect(await status()).toEqual({ available: true, active: true, expiresAt: new Date(T0 + ACCESS_SECONDS * 1000).toISOString(), kind: "demo", creditsLeft: 5, documents: true });
    t.later(ACCESS_SECONDS * 1000); expect(await status()).toMatchObject({ active: false });
    const again = setup(), c2 = await enter(again);
    expect((await again.h.DELETE(again.req("DELETE", { cookie: c2 }))).headers.get("set-cookie")).toMatch(/Max-Age=0/);
    expect(await (await again.h.GET(again.req("GET", { cookie: c2 }))).json()).toMatchObject({ active: false });
  });
  it("refuses other sites", async () => { const t = setup(); expect((await t.h.POST(t.req("POST", { code: "correct-horse-battery", origin: "https://evil.test" }))).status).toBe(403); });
});

describe("what the voices can do", () => {
  const ask = (cookie = "", live = true) => new Request("https://ananta.test/api/capabilities", { headers: { host: "ananta.test", ...(live && { "x-ananta-mode": "live" }), ...(cookie && { cookie }) } });
  it("shows live voices only to someone with access", async () => {
    const c = config(), store = durableFake(), liveSynth = { ...mockProviders, source: "live" as const };
    const get = capabilitiesHandler({ now: () => T0, live: async () => ({ config: c, store, providers: liveSynth }) });
    const { token, id, expiresAt } = issueToken(c, "demo", T0); await store.openAccess({ id, kind: "demo", expiresAt, now: T0 });
    expect((await get(ask())).status).toBe(401);
    expect(await (await get(ask(`${COOKIE}=${token}`))).json()).toMatchObject({ source: "live" });
    expect(await (await get(ask("", false))).json()).toMatchObject({ source: "fixture" });
    expect((await capabilitiesHandler({ now: () => T0, live: async () => null })(ask())).status).toBe(503);
  });
  it("opens the latest voice only to research access", async () => {
    const c = config(), store = durableFake(), synth = { ...mockProviders.synth, capabilities: () => [{ key: "latest" as const, label: "The latest checkpoint of Sarvam's TTS model", note: "", controls: [] }] };
    const get = capabilitiesHandler({ now: () => T0, live: async () => ({ config: c, store, providers: { ...mockProviders, synth, source: "live" as const } }) });
    for (const [kind, closed] of [["demo", expect.stringMatching(/research/)], ["research", undefined]] as const) { const { token, id, expiresAt } = issueToken(c, kind, T0); await store.openAccess({ id, kind, expiresAt, now: T0 }); expect((await (await get(ask(`${COOKIE}=${token}`))).json()).voices[0].closed).toEqual(closed); }
  });
});

describe("in this release", () => {
  it("reports live as unavailable and takes no code at all", async () => {
    expect(await (await GET(new Request("https://a.test/api/access"))).json()).toEqual({ available: false, active: false, expiresAt: null, kind: null, creditsLeft: null });
    expect((await POST(new Request("https://a.test/api/access", { method: "POST", body: JSON.stringify({ code: "anything-at-all" }) }))).status).toBe(503);
    expect((await DELETE(new Request("https://a.test/api/access", { method: "DELETE" }))).status).toBe(200);
  });
});
