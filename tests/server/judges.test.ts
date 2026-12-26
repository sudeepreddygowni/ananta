import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { liveConfig, limitsFor } from "@/server/config";
import { chatCost, listenCost, MAX_ASSIST_TOKENS, MAX_PLAN_TOKENS, speakCost } from "@/server/prices";
import { postgresStore } from "@/server/usage/postgres";
import type { UsageStore } from "@/server/usage/types";
import { hold, LIVE_ENV, T0 } from "./fakes";

/**
 * A rehearsal of the limits proposed for judges, on a database on this machine: 60 credits for everyone, 15 for each code entry, 10 for each
 * preparation, 1 for each request. Nothing is opened by it. The total counts everything ever spent, so it is what was counted before plus 60.
 */
const BEFORE = 81_635, sql = readFileSync("db/migrations/0001_usage.sql", "utf8");
const status = liveConfig({ ...LIVE_ENV, ANANTA_GLOBAL_BUDGET_CREDITS: String(BEFORE / 1000 + 60), ANANTA_ACCESS_BUDGET_CREDITS: "15", ANANTA_SESSION_BUDGET_CREDITS: "10", ANANTA_REQUEST_BUDGET_CREDITS: "1" });
if (!status.ready) throw new Error(status.missing.join());
const limits = { ...limitsFor(status.config, "demo"), inFlight: 1000 }; // how many at once is tested in usage.test.ts, and would hide the limit under test here
let db: PGlite | null = null, store: UsageStore;
const enter = (id: string) => store.openAccess({ id, kind: "demo", expiresAt: T0 + 7_200_000, now: T0 });
/** One request from start to end. A code entry may have one of each kind open at a time, so the next one waits for it. */
const ask = async (accessId: string, conversationId: string, estimateMilli = 1000) => {
  const h = hold({ accessId, conversationId, estimateMilli, limits }), got = await store.reserve(h); if (got === "ok") await store.settle(h.id, { status: "charged", actualMilli: estimateMilli }); return got;
};

describe("the limits proposed for judges", () => {
  beforeEach(async () => {
    db ??= await PGlite.create(); await db.exec("drop schema public cascade; create schema public;"); await db.exec(sql); await db.exec("update ananta_control set live_enabled = true"); store = postgresStore(db);
    await store.openAccess({ id: "earlier", kind: "demo", expiresAt: T0 + 7_200_000, now: T0 });
    const before = hold({ accessId: "earlier", conversationId: "earlier", estimateMilli: BEFORE, limits: { requestMilli: 1e6, conversationMilli: 1e6, accessMilli: 1e6, poolMilli: 1e6, globalMilli: 1e6, inFlight: 9 } });
    expect(await store.reserve(before)).toBe("ok"); await store.settle(before.id, { status: "charged", actualMilli: BEFORE });
  });
  it("leave room for the dearest request the app makes", () => {
    for (const most of [chatCost(8000, MAX_PLAN_TOKENS), chatCost(8000, MAX_ASSIST_TOKENS), listenCost(28), speakCost(400, "stable", null)!]) expect(most).toBeLessThanOrEqual(limits.requestMilli);
  });
  it("refuse a request above one credit, the eleventh in one preparation, and the sixteenth after one code", async () => {
    await enter("judge"); expect(await ask("judge", "p1", 1001)).toBe("request_limit");
    for (let i = 0; i < 10; i++) expect(await ask("judge", "p1")).toBe("ok"); expect(await ask("judge", "p1", 1)).toBe("conversation_limit");
    for (let i = 0; i < 5; i++) expect(await ask("judge", "p2")).toBe("ok"); expect(await ask("judge", "p2", 1)).toBe("access_limit");
  });
  it("let exactly 60 credits through for everyone together, also when 100 requests come at once", async () => {
    for (let j = 0; j < 100; j++) await enter(`j${j}`);
    const all = await Promise.all(Array.from({ length: 100 }, (_, i) => ask(`j${i}`, `p${i}`))); expect(all.filter((x) => x === "ok")).toHaveLength(60); for (const no of all.filter((x) => x !== "ok")) expect(["pool_limit", "global_limit"]).toContain(no); // without a research share the two are the same figure
    expect(await ask("j0", "p-new", 1)).not.toBe("ok"); expect((await store.summary()).usedMilli).toBe(BEFORE + 60_000);
  });
  it("would refuse the very first judge if the total were set to 60", async () => {
    await enter("judge"); expect(await store.reserve(hold({ accessId: "judge", estimateMilli: 1, limits: { ...limits, globalMilli: 60_000, poolMilli: 60_000 } }))).not.toBe("ok");
  });
  it("stop at once when live is switched off", async () => { await enter("judge"); expect(await ask("judge", "p1")).toBe("ok"); await store.halt(); expect(await ask("judge", "p1")).toBe("halted"); });
});
