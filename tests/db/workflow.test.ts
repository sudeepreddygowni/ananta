import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { ProviderError } from "@/lib/http";
import { mockProviders } from "@/providers/mock";
import { ACCESS_SECONDS } from "@/server/access";
import { accessHandlers } from "@/server/accessRoutes";
import { connectStore } from "@/server/deps";
import { json, route } from "@/server/gateway";
import { migrate } from "@/server/usage/migrate";
import type { UsageStore } from "@/server/usage/types";
import { config } from "../server/fakes";

/**
 * The whole live path against a real database, through the connection the app itself opens: enter a code, call, repeat, run out,
 * expire, leave, and stop. Only the Sarvam call is pretended. Use a throwaway database. It refuses one that holds other usage.
 */
const url = process.env.ANANTA_TEST_POOLED_URL ?? process.env.ANANTA_TEST_DATABASE_URL!;

describe("live access on a shared database", () => {
  let store: UsageStore, admin: Pool, now = Date.now(), calls = 0, fail = false;
  const c = config({ limits: { requestMilli: 1_000, conversationMilli: 2_000, accessMilli: 3_000, globalMilli: 1e9, poolMilli: 1e9, inFlight: 50 } }), run = crypto.randomUUID().slice(0, 8);
  const deps = { now: () => now, live: async () => ({ config: c, store, providers: { ...mockProviders, source: "live" as const } }) }, door = accessHandlers(deps);
  const headers = { host: "ananta.test", origin: "https://ananta.test", "content-type": "application/json" };
  const enter = async (code = c.demoCode, ip = `${run}-${Math.random()}`) => door.POST(new Request("https://ananta.test/api/access", { method: "POST", body: JSON.stringify({ code }), headers: { ...headers, "x-real-ip": ip } }));
  const cookieOf = (r: Response) => r.headers.get("set-cookie")!.split(";")[0]!;
  const look = async (cookie: string) => (await door.GET(new Request("https://ananta.test/api/access", { headers: { ...headers, cookie } }))).json();
  const handler = route({ name: "workflow", service: "chat", maxBytes: 200, timeoutMs: 5_000, read: json(z.object({ n: z.number() })), estimate: () => ({ milli: 1_000, units: 1 }),
    run: async (_, { ctx }) => { ctx.sending(); calls++; if (fail) throw new ProviderError("provider_down"); ctx.report({ milli: 400 }); return Response.json({ ok: true }); } }, deps);
  const call = (cookie: string, key: string = crypto.randomUUID(), conversation = "wf-a") => handler(new Request("https://ananta.test/api/x", { method: "POST", body: '{"n":1}', headers: { ...headers, cookie, "x-ananta-mode": "live", "idempotency-key": key, "x-ananta-conversation": conversation } }));
  const code = async (r: Response) => [r.status, (await r.json()).error?.code];

  beforeAll(async () => {
    admin = new Pool({ connectionString: url, max: 1 });
    await migrate({ query: (q, p) => admin.query(q, p) as never, exec: (q) => admin.query(q) }, [{ name: "0001_usage.sql", sql: readFileSync("db/migrations/0001_usage.sql", "utf8") }]);
    const { rows } = await admin.query("select 1 from ananta_usage where conversation_id not like 'wf-%' limit 1");
    if (rows.length) throw new Error("This database holds real usage. Use a throwaway one.");
    store = (await connectStore({ ANANTA_DATABASE_URL: url }))!; await store.resume();
  }, 30_000);
  afterAll(async () => { await store?.halt(); await admin?.end(); }, 30_000);

  it("refuses a wrong code and lets the right one in", async () => {
    expect((await enter("not-the-right-code")).status).toBe(401);
    const r = await enter(); expect(r.status).toBe(200); expect(await look(cookieOf(r))).toMatchObject({ active: true, creditsLeft: 3 });
  }, 20_000);
  it("charges what was used, and answers a repeated request only once", async () => {
    const cookie = cookieOf(await enter()), key = crypto.randomUUID(); calls = 0;
    const both = await Promise.all([call(cookie, key), call(cookie, key), call(cookie, key)]);
    expect(both.filter((r) => r.status === 200)).toHaveLength(1); expect(calls).toBe(1); expect(both.find((r) => r.ok)!.headers.get("x-ananta-cost")).toBe("400");
    expect((await call(cookie, key)).ok).toBe(false); expect(calls).toBe(1); expect((await look(cookie)).creditsLeft).toBe(2.6);
  }, 20_000);
  it("stops at the conversation limit and then the access limit, before anything is sent", async () => {
    const cookie = cookieOf(await enter()); calls = 0;
    const until = async (conversation: string) => { for (let n = 0; ; n++) { const r = await call(cookie, undefined, conversation); if (!r.ok) return [n, (await r.json()).error.code]; } };
    const first = await until("wf-b"), second = await until("wf-c");
    expect(first[0]).toBe(3); expect(calls).toBe((first[0] as number) + (second[0] as number)); expect((await look(cookie)).creditsLeft).toBeGreaterThanOrEqual(0);
  }, 40_000);
  it("keeps the full estimate when a call fails after it was sent", async () => {
    const cookie = cookieOf(await enter()); fail = true; expect((await call(cookie)).ok).toBe(false); fail = false; expect((await look(cookie)).creditsLeft).toBe(2);
  }, 20_000);
  it("ends access on leaving, and when its time is up", async () => {
    const left = cookieOf(await enter()); await door.DELETE(new Request("https://ananta.test/api/access", { method: "DELETE", headers: { ...headers, cookie: left } })); expect(await code(await call(left))).toEqual([401, "unauthorised"]);
    const old = cookieOf(await enter()); now += ACCESS_SECONDS * 1000 + 1_000; expect(await code(await call(old))).toEqual([401, "unauthorised"]); expect((await look(old)).active).toBe(false);
  }, 20_000);
  it("stops everyone at once with the kill switch, and signs everyone out", async () => {
    const cookie = cookieOf(await enter()); calls = 0;
    await store.halt(); expect((await call(cookie)).ok).toBe(false); expect(calls).toBe(0);
    await store.resume(); expect((await call(cookie)).ok).toBe(true);
    await store.revokeAll(now); expect(await code(await call(cookie))).toEqual([401, "unauthorised"]);
  }, 20_000);
});
