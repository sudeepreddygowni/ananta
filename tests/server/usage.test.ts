import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { memoryStore } from "@/server/usage/memory";
import { migrate } from "@/server/usage/migrate";
import { postgresStore } from "@/server/usage/postgres";
import type { UsageStore } from "@/server/usage/types";
import { hold, LIMITS, T0 } from "./fakes";

const sql = readFileSync("db/migrations/0001_usage.sql", "utf8");
let pg: PGlite | null = null;
const stores: [string, () => Promise<UsageStore>][] = [
  ["memory", async () => memoryStore({ liveEnabled: true })],
  ["postgres", async () => {
    pg ??= await PGlite.create();
    await pg.exec("drop schema public cascade; create schema public;");
    await pg.exec(sql);
    await pg.exec("update ananta_control set live_enabled = true");
    return postgresStore(pg);
  }],
];

describe.each(stores)("spending protection on %s", (name, open) => {
  let s: UsageStore;
  beforeEach(async () => { s = await open(); await s.openAccess({ id: "a1", kind: "demo", expiresAt: T0 + 3_600_000, now: T0 }); });

  it("holds the estimate before the call and replaces it with the actual cost", async () => {
    const h = hold();
    expect(await s.reserve(h)).toBe("ok");
    expect((await s.summary()).usedMilli).toBe(800);
    await s.settle(h.id, { status: "charged", actualMilli: 512 });
    expect(await s.summary()).toMatchObject({ usedMilli: 512, byService: { tts: { calls: 1, milli: 512, units: 400 } } });
  });
  it("gives the credits back when the provider was never reached", async () => {
    const h = hold(); await s.reserve(h); await s.settle(h.id, { status: "released" });
    expect((await s.summary()).usedMilli).toBe(0);
  });
  it("keeps the full estimate when nobody can say whether a call was billed", async () => {
    const h = hold(); await s.reserve(h); await s.settle(h.id, { status: "unknown" });
    expect((await s.summary()).usedMilli).toBe(800);
  });
  it("settles once, whatever arrives later", async () => {
    const h = hold(); await s.reserve(h);
    await s.settle(h.id, { status: "charged", actualMilli: 500 }); await s.settle(h.id, { status: "released" });
    expect((await s.summary()).usedMilli).toBe(500);
  });
  it("refuses a repeated request, even after the first one finished", async () => {
    const h = hold(); await s.reserve(h); await s.settle(h.id, { status: "charged" });
    expect(await s.reserve(hold({ requestKey: h.requestKey }))).toBe("duplicate");
  });
  it("refuses a request above the single-call limit", async () => expect(await s.reserve(hold({ estimateMilli: 1_001 }))).toBe("request_limit"));
  it("runs one call of each kind at a time per visitor, and forgets a crashed one", async () => {
    await s.reserve(hold());
    expect(await s.reserve(hold())).toBe("busy");
    expect(await s.reserve(hold({ service: "chat", estimateMilli: 10 }))).toBe("ok");
    expect(await s.reserve(hold({ now: T0 + 121_000 }))).toBe("ok");
    expect((await s.summary()).usedMilli).toBe(1_610); // the crashed call still counts
  });
  const spend = async (n: number, over = {}) => { for (let i = 0; i < n; i++) { const h = hold({ estimateMilli: 1_000, ...over }); expect(await s.reserve(h)).toBe("ok"); await s.settle(h.id, { status: "charged" }); } };
  it("stops a conversation at its limit", async () => { await spend(3); expect(await s.reserve(hold({ estimateMilli: 1 }))).toBe("conversation_limit"); });
  it("stops a visitor who keeps starting conversations", async () => {
    await spend(3); await spend(2, { conversationId: "c2" });
    expect(await s.reserve(hold({ conversationId: "c3", estimateMilli: 1 }))).toBe("access_limit");
  });
  it("stops everyone at the global limit", async () => {
    await s.openAccess({ id: "a2", kind: "demo", expiresAt: T0 + 3_600_000, now: T0 });
    await spend(3); await spend(2, { conversationId: "c2" }); await spend(3, { accessId: "a2", conversationId: "c4" });
    expect(await s.reserve(hold({ accessId: "a2", conversationId: "c5", estimateMilli: 1 }))).toBe("global_limit");
  });
  it("keeps research spending apart from the demo's", async () => {
    await s.openAccess({ id: "r1", kind: "research", expiresAt: T0 + 1e6, now: T0 });
    const limits = { ...LIMITS, conversationMilli: 5_000, poolMilli: 2_000 };
    await spend(2, { accessId: "r1", conversationId: "lab", limits });
    expect(await s.reserve(hold({ accessId: "r1", conversationId: "lab", estimateMilli: 1, limits }))).toBe("pool_limit");
    expect(await s.reserve(hold({ estimateMilli: 1, limits }))).toBe("ok");
    expect((await s.summary()).byKind).toMatchObject({ research: 2_000, demo: 1 });
  });
  it("knows what one visitor has spent, and can sign everyone out", async () => {
    await spend(1); expect(await s.spent("a1")).toBe(1_000); expect(await s.spent("nobody")).toBe(0);
    await s.revokeAll(T0); expect(await s.accessActive("a1", T0)).toBe(false);
  });
  it("never oversells when many requests arrive together", async () => {
    for (let i = 0; i < 40; i++) await s.openAccess({ id: `v${i}`, kind: "demo", expiresAt: T0 + 1e6, now: T0 });
    const limits = { ...LIMITS, inFlight: 100 };
    const got = await Promise.all(Array.from({ length: 40 }, (_, i) => s.reserve(hold({ accessId: `v${i}`, conversationId: `k${i}`, limits }))));
    expect(got.filter((r) => r === "ok")).toHaveLength(10); // 10 × 800 = 8,000
    expect((await s.summary()).usedMilli).toBe(8_000);
  });
  it("lets one of two identical requests through", async () => {
    const requestKey = crypto.randomUUID();
    const got = await Promise.all([1, 2, 3].map(() => s.reserve(hold({ requestKey }))));
    expect(got.filter((r) => r === "ok")).toHaveLength(1);
  });
  it("caps calls in flight across everyone", async () => {
    for (let i = 0; i < 5; i++) await s.openAccess({ id: `v${i}`, kind: "demo", expiresAt: T0 + 1e6, now: T0 });
    const got = []; for (let i = 0; i < 5; i++) got.push(await s.reserve(hold({ accessId: `v${i}`, conversationId: `k${i}`, estimateMilli: 1 })));
    expect(got).toEqual(["ok", "ok", "ok", "ok", "busy"]);
  });
  it("refuses unknown, expired and revoked visitors", async () => {
    expect(await s.reserve(hold({ accessId: "nobody" }))).toBe("no_access");
    expect(await s.reserve(hold({ now: T0 + 3_600_001 }))).toBe("no_access");
    await s.revokeAccess("a1", T0);
    expect(await s.reserve(hold())).toBe("no_access");
    expect(await s.accessActive("a1", T0)).toBe(false);
  });
  it("stops at once when live mode is halted, and starts again only when told to", async () => { await s.halt(); expect(await s.reserve(hold())).toBe("halted"); await s.resume(); expect(await s.reserve(hold())).toBe("ok"); });
  it("counts attempts in a window", async () => {
    const hit = (now: number) => s.hit("login:x", 60, 2, now);
    expect([await hit(T0), await hit(T0 + 1), await hit(T0 + 2)]).toEqual([true, true, false]);
    expect(await hit(T0 + 60_000)).toBe(true);
  });
  it(`${name === "postgres" ? "is" : "is not"} trusted as a production limit`, () => expect(s.durable).toBe(name === "postgres"));
});

describe("migration", () => {
  it("applies each file once, and refuses a file that changed afterwards", async () => {
    const db = await PGlite.create(), files = [{ name: "0001_usage.sql", sql }];
    expect(await migrate(db, files)).toEqual(["0001_usage.sql"]); expect(await migrate(db, files)).toEqual([]);
    await expect(migrate(db, [{ name: "0001_usage.sql", sql: `${sql}\n-- edited` }])).rejects.toThrow(/changed/);
    await expect(migrate(db, [...files, { name: "0002_bad.sql", sql: "create table half (id int); select nonsense;" }])).rejects.toThrow();
    expect((await db.query("select 1 from information_schema.tables where table_name = 'half'")).rows).toEqual([]); // all or nothing
    await db.close();
  });
  it("starts with live mode off and stores no conversation text", async () => {
    const db = await PGlite.create(); await db.exec(sql);
    expect((await db.query("select live_enabled from ananta_control")).rows).toEqual([{ live_enabled: false }]);
    const { rows } = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_schema = 'public'");
    expect(rows.map((r) => r.column_name).join(" ")).not.toMatch(/text|content|transcript|reply|\bip\b|address|email|audio/);
    await db.close();
  });
});
