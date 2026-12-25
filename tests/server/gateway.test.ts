import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ProviderError } from "@/lib/http";
import { mockProviders } from "@/providers/mock";
import type { CallContext } from "@/providers/types";
import { COOKIE, issueToken } from "@/server/access";
import type { Deps } from "@/server/deps";
import { json, route, type RouteSpec } from "@/server/gateway";
import { config, durableFake, T0 } from "./fakes";

const Body = z.object({ text: z.string().min(1).max(20) });
type In = z.infer<typeof Body>;

async function setup(run: (i: In, ctx: CallContext) => Promise<unknown> = async (_, ctx) => { ctx.sending(); ctx.report({ milli: 40 }); return { ok: true }; }, over: Partial<RouteSpec<In>> = {}, deps: Partial<Deps> = {}) {
  const c = config(), store = durableFake();
  const { token, id, expiresAt } = issueToken(c, "demo", T0);
  await store.openAccess({ id, kind: "demo", expiresAt, now: T0 });
  const calls = { live: 0, fixture: 0 };
  const spec: RouteSpec<In> = {
    name: "demo", service: "chat", maxBytes: 200, timeoutMs: 40, read: json(Body), estimate: () => ({ milli: 100, units: 10 }),
    run: async (i, { providers, ctx }) => { calls[providers.source]++; return Response.json(await run(i, ctx)); }, ...over,
  };
  const handler = route(spec, { now: () => T0, live: async () => ({ config: c, store, providers: { ...mockProviders, source: "live" } }), ...deps });
  const send = (o: { body?: BodyInit; headers?: Record<string, string>; live?: boolean; key?: string; signal?: AbortSignal; cookie?: string } = {}) => handler(new Request("https://ananta.test/api/demo", {
    method: "POST", body: o.body ?? JSON.stringify({ text: "hello" }), signal: o.signal,
    headers: { host: "ananta.test", "content-type": "application/json", ...(o.live && { origin: "https://ananta.test", "x-ananta-mode": "live", "idempotency-key": o.key ?? crypto.randomUUID(), "x-ananta-conversation": "c1", cookie: o.cookie ?? `${COOKIE}=${token}` }), ...o.headers },
  }));
  const code = async (r: Response) => [r.status, (await r.json()).error?.code];
  return { store, send, code, calls, id, c };
}
afterEach(() => vi.restoreAllMocks());

describe("work that belongs to research", () => {
  it("is refused with an ordinary code, before anything is counted or sent", async () => {
    const t = await setup(undefined, { researchOnly: ({ text }) => text === "latest" });
    expect(await t.code(await t.send({ live: true, body: JSON.stringify({ text: "latest" }) }))).toEqual([403, "research_only"]); expect(t.calls.live).toBe(0); expect((await t.store.summary()).usedMilli).toBe(0);
    expect((await t.send({ live: true })).status).toBe(200);
  });
});

describe("every request", () => {
  it("is answered by fixtures unless it asks for live", async () => {
    const t = await setup(); expect((await t.send()).status).toBe(200);
    expect(t.calls).toEqual({ live: 0, fixture: 1 }); expect((await t.store.summary()).usedMilli).toBe(0);
  });
  it("carries a request identifier and is never cached", async () => {
    const r = await (await setup()).send();
    expect(r.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/); expect(r.headers.get("cache-control")).toBe("no-store");
  });
  it.each([["not JSON", "{"], ["an empty body", ""], ["the wrong shape", "{}"], ["text over the limit", JSON.stringify({ text: "x".repeat(21) })]])("rejects %s", async (_, body) => {
    const t = await setup(); expect(await t.code(await t.send({ body }))).toEqual([400, "bad_input"]);
  });
  it("stops reading an oversized body, even when its size is not declared", async () => {
    let pulled = 0;
    const body = new ReadableStream({ pull(c) { pulled++; if (pulled > 1000) c.close(); else c.enqueue(new Uint8Array(100)); } });
    const t = await setup();
    const r = await route({ name: "x", service: "chat", maxBytes: 200, timeoutMs: 40, read: json(Body), estimate: () => null, run: async () => Response.json({}) })(new Request("https://a.test", { method: "POST", body, duplex: "half" } as RequestInit));
    expect(await t.code(r)).toEqual([413, "too_large"]); expect(pulled).toBeLessThan(10);
  });
  it.each(["https://evil.test", "null", "http://ananta.test:81"])("refuses a call from %s", async (origin) => {
    const t = await setup(); expect(await t.code(await t.send({ headers: { origin } }))).toEqual([403, "forbidden"]);
  });
  it("gives up after the time limit", async () => {
    const t = await setup(() => new Promise(() => {})); expect(await t.code(await t.send())).toEqual([504, "timeout"]);
  });
  it("hides unexpected errors and logs no content", async () => {
    const out: string[] = []; vi.spyOn(console, "info").mockImplementation((m) => { out.push(String(m)); });
    const t = await setup(async () => { throw new Error("zebra sk-secret"); });
    const r = await t.send({ body: JSON.stringify({ text: "tuesday" }) });
    expect(await r.clone().text()).not.toMatch(/zebra|secret/); expect(out.join()).not.toMatch(/zebra|secret|tuesday/); expect(out.join()).toMatch(/"route":"demo"/);
  });
});

describe("live requests fail closed", () => {
  const refused = async (deps: Partial<Deps>, o = {}) => { const t = await setup(undefined, {}, deps); const got = await t.code(await t.send({ live: true, ...o })); expect(t.calls).toEqual({ live: 0, fixture: 0 }); return got; };
  it("when live mode is not configured, without falling back to fixtures", async () => expect(await refused({ live: async () => null })).toEqual([503, "live_off"]));
  it("when usage cannot be stored durably", async () => {
    const t = await setup(); const c = config();
    expect(await refused({ live: async () => ({ config: c, store: { ...t.store, durable: false }, providers: mockProviders }) })).toEqual([503, "live_off"]);
  });
  it("without a valid cookie", async () => { for (const cookie of ["", `${COOKIE}=v1.a.b`]) expect(await refused({}, { cookie })).toEqual([401, "unauthorised"]); });
  it("without an origin or a request key", async () => {
    expect(await refused({}, { headers: { origin: "" } })).toEqual([403, "forbidden"]);
    expect(await refused({}, { headers: { "idempotency-key": "no" } })).toEqual([400, "bad_input"]);
  });
  it("after access is revoked", async () => { const t = await setup(); await t.store.revokeAccess(t.id, T0); expect(await t.code(await t.send({ live: true }))).toEqual([401, "unauthorised"]); });
  it("when the price is not known", async () => { const t = await setup(undefined, { estimate: () => null }); expect(await t.code(await t.send({ live: true }))).toEqual([503, "live_off"]); expect(t.calls.live).toBe(0); });
  it("when the store itself fails", async () => { const t = await setup(); t.store.reserve = async () => { throw new Error("db down"); }; expect((await t.send({ live: true })).status).toBeGreaterThanOrEqual(500); expect(t.calls.live).toBe(0); });
});

describe("live spending", () => {
  it("logs a provider's request identifier and how many warnings came back, never their words", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {}), t = await setup(async (_, c) => { c.sending(); c.note?.({ providerRequestId: "req-9", warnings: ["private words"] }); return {}; });
    await t.send({ live: true });
    const lines = log.mock.calls.flat().join("\n");
    expect(lines).toMatch(/"providerRequestId":"req-9"/); expect(lines).toMatch(/"warnings":1/); expect(lines).not.toMatch(/private words/);
  });
  it("replaces the estimate with the reported cost", async () => {
    const t = await setup(); const r = await t.send({ live: true }); expect([r.status, r.headers.get("x-ananta-cost")]).toEqual([200, "40"]); expect((await t.store.summary()).usedMilli).toBe(40);
  });
  it("runs a repeated request once", async () => {
    const t = await setup(), key = crypto.randomUUID();
    await t.send({ live: true, key }); expect(await t.code(await t.send({ live: true, key }))).toEqual([409, "duplicate"]); expect(t.calls.live).toBe(1);
  });
  const spentAfter = async (run: (i: In, ctx: CallContext) => Promise<unknown>) => { const t = await setup(run); const r = await t.send({ live: true }); return [(await t.code(r))[1], (await t.store.summary()).usedMilli]; };
  it("gives credits back when nothing was sent", async () => expect(await spentAfter(async () => { throw new ProviderError("bad_input"); })).toEqual(["bad_input", 0]));
  it("gives credits back when the provider refused", async () => expect(await spentAfter(async (_, c) => { c.sending(); throw new ProviderError("rate_limited", "no"); })).toEqual(["rate_limited", 0]));
  it("keeps them spent after a timeout, because it may have been billed", async () => expect(await spentAfter((_, c) => { c.sending(); return new Promise(() => {}); })).toEqual(["timeout", 100]));
  it("keeps them spent after a provider fault", async () => expect(await spentAfter(async (_, c) => { c.sending(); throw new ProviderError("provider_down"); })).toEqual(["provider_down", 100]));
  it("counts a broken answer that was reported as billed", async () => expect(await spentAfter(async (_, c) => { c.sending(); c.report({ milli: 70 }); throw new ProviderError("model_invalid"); })).toEqual(["model_invalid", 70]));
  it("stops the provider call when the visitor leaves", async () => {
    const leave = new AbortController(); let stopped = false;
    const t = await setup((_, c) => new Promise((_, no) => { c.sending(); c.signal.addEventListener("abort", () => { stopped = true; no(new Error("aborted")); }); leave.abort(); }), { timeoutMs: 5_000 });
    await t.send({ live: true, signal: leave.signal }); expect(stopped).toBe(true); expect((await t.store.summary()).usedMilli).toBe(100);
  });
  it("switches live mode off for everyone when credits or the key fail", async () => {
    const t = await setup(async (_, c) => { c.sending(); throw new ProviderError("no_credits", "no"); });
    await t.send({ live: true }); expect(await t.code(await t.send({ live: true }))).toEqual([503, "live_off"]); expect(t.calls.live).toBe(1);
  });
  it("still answers when the final bookkeeping fails, and leaves the estimate spent", async () => {
    const t = await setup(); t.store.settle = async () => { throw new Error("db down"); };
    expect((await t.send({ live: true })).status).toBe(200); expect((await t.store.summary()).usedMilli).toBe(100);
  });
  it("limits how often one visitor may call", async () => {
    const t = await setup(async (_, c) => { c.sending(); c.report({ milli: 1 }); return {}; });
    const codes: unknown[] = []; for (let i = 0; i < 41; i++) codes.push((await t.send({ live: true })).status);
    expect(codes.slice(0, 40).every((x) => x === 200)).toBe(true); expect(codes[40]).toBe(429);
  });
});
