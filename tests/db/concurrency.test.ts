import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { migrate } from "@/server/usage/migrate";
import { postgresStore } from "@/server/usage/postgres";
import type { UsageStore } from "@/server/usage/types";
import { hold, LIMITS, T0 } from "../server/fakes";

/**
 * Real parallel transactions on separate connections, which the embedded database cannot do. Runs where ANANTA_TEST_DATABASE_URL is
 * set: in CI against a local PostgreSQL, and by hand against a Neon test branch. It works in a schema of its own and removes it.
 */
const url = process.env.ANANTA_TEST_DATABASE_URL;
const schema = `ananta_test_${process.pid}_${Date.now().toString(36)}`;

describe("spending protection under real parallel load", () => {
  let admin: Pool, pool: Pool, s: UsageStore;
  beforeAll(async () => {
    admin = new Pool({ connectionString: url, max: 1 });
    await admin.query(`create schema ${schema}`);
    pool = new Pool({ connectionString: url, max: 30, options: `-c search_path=${schema}` });
    await migrate({ query: (q, p) => pool.query(q, p) as never, exec: (q) => pool.query(q) }, [{ name: "0001_usage.sql", sql: readFileSync("db/migrations/0001_usage.sql", "utf8") }]);
    s = postgresStore(pool as never);
  }, 30_000);
  afterAll(async () => { await pool?.end(); await admin?.query(`drop schema ${schema} cascade`); await admin?.end(); }, 30_000);
  beforeEach(async () => {
    await pool.query("delete from ananta_usage; delete from ananta_access; update ananta_control set used_milli = 0, live_enabled = true");
    for (let i = 0; i < 40; i++) await s.openAccess({ id: `v${i}`, kind: i < 20 ? "demo" : "research", expiresAt: T0 + 1e6, now: T0 });
  }, 30_000);
  const wide = { ...LIMITS, inFlight: 100 };
  const rush = (n: number, make: (i: number) => Parameters<UsageStore["reserve"]>[0]) => Promise.all(Array.from({ length: n }, (_, i) => s.reserve(make(i))));

  it("really uses separate connections", async () => {
    const pids = await Promise.all(Array.from({ length: 30 }, () => pool.query<{ pid: number }>("select pg_backend_pid() as pid, pg_sleep(0.2)")));
    expect(new Set(pids.map((r) => r.rows[0]!.pid)).size).toBeGreaterThan(20);
  });
  it("never oversells the total", async () => {
    for (let round = 0; round < 5; round++) {
      await pool.query("delete from ananta_usage; update ananta_control set used_milli = 0");
      const got = await rush(40, (i) => hold({ accessId: `v${i}`, conversationId: `k${i}`, limits: wide }));
      expect(got.filter((r) => r === "ok")).toHaveLength(10); // 10 × 800 = 8,000
      expect((await s.summary()).usedMilli).toBe(8_000);
    }
  }, 30_000);
  it("never oversells one kind of access", async () => {
    const got = await rush(40, (i) => hold({ accessId: `v${i}`, conversationId: `k${i}`, limits: { ...wide, globalMilli: 1e6, poolMilli: 2_400 } }));
    expect(got.filter((r) => r === "ok")).toHaveLength(6); expect((await s.summary()).byKind).toEqual({ demo: 2_400, research: 2_400 });
  });
  it("lets one of many identical requests through", async () => {
    const requestKey = crypto.randomUUID(), got = await rush(30, () => hold({ accessId: "v1", requestKey, limits: wide }));
    expect(got.filter((r) => r === "ok")).toHaveLength(1); expect((await s.summary()).usedMilli).toBe(800);
  });
  it("caps calls in flight", async () => {
    const got = await rush(40, (i) => hold({ accessId: `v${i}`, conversationId: `k${i}`, estimateMilli: 1, limits: LIMITS }));
    expect(got.filter((r) => r === "ok")).toHaveLength(4); expect(got.filter((r) => r === "busy")).toHaveLength(36);
  });
  it("counts a settlement once when several arrive together, and ends with the right total", async () => {
    const holds = Array.from({ length: 10 }, (_, i) => hold({ accessId: `v${i}`, conversationId: `k${i}`, limits: wide }));
    for (const h of holds) expect(await s.reserve(h)).toBe("ok");
    await Promise.all(holds.flatMap((h) => [1, 2, 3].map(() => s.settle(h.id, { status: "charged", actualMilli: 300 }))));
    expect((await s.summary()).usedMilli).toBe(3_000);
  });
  it("counts attempts exactly", async () => {
    const got = await Promise.all(Array.from({ length: 30 }, () => s.hit("enter:x", 900, 5, T0)));
    expect(got.filter(Boolean)).toHaveLength(5);
  });
  it("stops everyone the moment live calls are switched off", async () => {
    const [, ...after] = await Promise.all([s.halt(), new Promise((r) => setTimeout(r, 100)).then(() => rush(20, (i) => hold({ accessId: `v${i}`, conversationId: `k${i}`, limits: wide })))]);
    expect(new Set(after.flat())).toEqual(new Set(["halted"])); await s.resume();
  });
});
