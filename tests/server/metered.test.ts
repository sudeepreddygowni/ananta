import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { ProviderError } from "@/lib/http";
import { budgets } from "@/server/config";
import { importHistory, ledgerOf, type HistoryEntry } from "@/server/usage/ledger";
import { memoryStore } from "@/server/usage/memory";
import { openMeter, Refused } from "@/server/usage/metered";
import { postgresStore } from "@/server/usage/postgres";
import { hold, LIMITS, T0 } from "./fakes";

const env = { ANANTA_GLOBAL_BUDGET_CREDITS: "20", ANANTA_RESEARCH_BUDGET_CREDITS: "5" }, cost = (milli: number) => ({ service: "tts" as const, milli, units: 10 });

describe("budgets", () => {
  it("splits the total between development and research, and research has nothing until it is given a share", () => {
    expect(budgets(env)).toMatchObject({ totalMilli: 20_000, developmentMilli: 15_000, researchMilli: 5_000 });
    expect(budgets({ ANANTA_GLOBAL_BUDGET_CREDITS: "90" })).toMatchObject({ totalMilli: 90_000, developmentMilli: 90_000, researchMilli: 0 });
  });
  it("allows the shares the owner approved: 165 for development and 75 for research", () => expect(budgets({ ANANTA_GLOBAL_BUDGET_CREDITS: "240", ANANTA_RESEARCH_BUDGET_CREDITS: "75" })).toMatchObject({ developmentMilli: 165_000, researchMilli: 75_000 }));
  it.each([[{}], [{ ANANTA_GLOBAL_BUDGET_CREDITS: "241" }], [{ ANANTA_GLOBAL_BUDGET_CREDITS: "5", ANANTA_RESEARCH_BUDGET_CREDITS: "5" }], [{ ANANTA_GLOBAL_BUDGET_CREDITS: "5", ANANTA_RESEARCH_BUDGET_CREDITS: "lots" }]])("is null when the settings make no sense: %o", (bad) => expect(budgets(bad)).toBeNull());
});

describe("paid scripts", () => {
  const meter = (store = memoryStore({ liveEnabled: true }), runCredits = 3, kind: "demo" | "research" = "research") => openMeter({ store, kind, name: "test", budgets: budgets(env)!, runCredits }).then((m) => ({ ...m, store }));
  it("count a success at what it cost, in the same total as the app", async () => {
    const { spend, store } = await meter();
    expect(await spend(cost(800), async (t) => { t.sending(); t.report({ milli: 500 }); return "ok"; })).toBe("ok");
    expect(await store.summary()).toMatchObject({ usedMilli: 500, byKind: { research: 500 } });
  });
  it("count a failure that may have been billed, and give back one that was not", async () => {
    const { spend, store } = await meter();
    await expect(spend(cost(700), async (t) => { t.sending(); throw new ProviderError("provider_down"); })).rejects.toThrow("provider_down"); expect((await store.summary()).usedMilli).toBe(700);
    await expect(spend(cost(700), async (t) => { t.sending(); throw new ProviderError("voice_off", "no"); })).rejects.toThrow("voice_off"); expect((await store.summary()).usedMilli).toBe(700);
    await expect(spend(cost(700), async () => { throw new Error("before sending"); })).rejects.toThrow(); expect((await store.summary()).usedMilli).toBe(700);
  });
  it("never start the work when a limit says no", async () => {
    let ran = 0; const work = async () => { ran++; };
    const { spend } = await meter(); await expect(spend(cost(2_001), work)).rejects.toMatchObject({ limit: "request_limit" });
    const small = await meter(undefined, 1); await expect(small.spend(cost(1_001), work)).rejects.toMatchObject({ limit: "conversation_limit" });
    const off = await meter(memoryStore()); await expect(off.spend(cost(1), work)).rejects.toBeInstanceOf(Refused); expect(ran).toBe(0);
  });
  it("stop at the research share, even across runs and with room left in the total", async () => {
    const store = memoryStore({ liveEnabled: true });
    for (let i = 0; i < 3; i++) await (await meter(store, 2)).spend(cost(1_600), async () => {});
    await expect((await meter(store, 2)).spend(cost(1_600), async () => {})).rejects.toMatchObject({ limit: "pool_limit" });
    await (await meter(store, 2, "demo")).spend(cost(1_600), async () => {});
  });
  it("switch every live call off when the account is refused or empty", async () => {
    const { spend, store } = await meter(); await expect(spend(cost(5), async () => { throw new ProviderError("no_credits", "no"); })).rejects.toThrow();
    expect(await store.reserve(hold({ accessId: "x" }))).toBe("halted");
  });
  it("all go through the shared counter", () => {
    // Any script that can build the real providers must take its permission to spend from meter.mjs.
    for (const f of readdirSync("scripts").filter((x) => x.endsWith(".mjs"))) { const s = readFileSync(`scripts/${f}`, "utf8"); if (/createSarvamProviders|SARVAM_API_KEY\?*\.trim|process\.env\.SARVAM_API_KEY\b.*fetch/.test(s)) expect(s, f).toMatch(/from "\.\/meter\.mjs"/); }
  });
});

describe("spending from before the shared counter", () => {
  let pg: PGlite; const entries: HistoryEntry[] = [{ id: "a", at: "2026-12-25T09:00:00.000Z", service: "tts", milli: 6_000, calls: 3, basis: "recorded", what: "x" }, { id: "b", at: "2026-12-25T09:00:00.000Z", service: "chat", milli: 500, calls: 0, basis: "estimated", what: "y" }];
  beforeEach(async () => { pg ??= await PGlite.create(); await pg.exec("drop schema public cascade; create schema public;"); await pg.exec(readFileSync("db/migrations/0001_usage.sql", "utf8")); await pg.exec("update ananta_control set live_enabled = true"); });
  it("is added once, and then counts against the limits", async () => {
    expect(await importHistory(pg, entries)).toBe(6_500); expect(await importHistory(pg, entries)).toBe(0);
    const s = postgresStore(pg); expect(await s.summary()).toMatchObject({ usedMilli: 6_500, byKind: { demo: 6_500 } });
    await s.openAccess({ id: "a1", kind: "demo", expiresAt: T0 + 1e6, now: T0 });
    expect(await s.reserve(hold({ estimateMilli: 900, limits: { ...LIMITS, globalMilli: 7_000 } }))).toBe("global_limit");
    expect(await s.reserve(hold({ estimateMilli: 900, limits: { ...LIMITS, poolMilli: 7_000 } }))).toBe("pool_limit");
  });
  it("is shown apart from what the app counted and from what is still held", async () => {
    await importHistory(pg, entries); const s = postgresStore(pg); await s.openAccess({ id: "a1", kind: "demo", expiresAt: T0 + 1e6, now: T0 });
    const h = hold({ estimateMilli: 300 }); await s.reserve(h); await s.settle(h.id, { status: "charged", actualMilli: 200 }); await s.reserve(hold({ estimateMilli: 100, service: "chat" }));
    expect(await ledgerOf(pg)).toEqual({ countedMilli: 6_800, historyMilli: 6_500, appMilli: 200, heldMilli: 100, byKind: { demo: 6_800 } });
  });
});
