import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ProviderError } from "@/lib/http";
import { createClient, workBegun } from "@/providers/sarvam/client";
import { describeCost, pageCost, translateCost } from "@/server/prices";
import { sealTicket, openTicket } from "@/server/tickets";
import { migrate } from "@/server/usage/migrate";
import { postgresStore } from "@/server/usage/postgres";
import { config, hold, T0 } from "./fakes";

const files = readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).map((name) => ({ name, sql: readFileSync(`db/migrations/${name}`, "utf8") }));

describe("the second migration", () => {
  it("keeps old rows, still takes the five old services, and takes the four new ones", async () => {
    const db = await PGlite.create(), store = postgresStore(db);
    expect(await migrate(db, files.slice(0, 1))).toEqual(["0001_usage.sql"]);
    await store.resume(); await store.openAccess({ id: "a1", kind: "demo", expiresAt: T0 + 1e6, now: T0 });
    const old = hold({ estimateMilli: 5 }); expect(await store.reserve(old)).toBe("ok"); await store.settle(old.id, { status: "charged" });
    await expect(store.reserve(hold({ service: "document", estimateMilli: 5 }))).rejects.toThrow();
    expect(await migrate(db, files)).toEqual(["0002_services.sql"]);
    for (const service of ["stt", "chat", "tts", "feedback", "assist", "document", "translate", "describe", "plan"] as const) { const h = hold({ service, estimateMilli: 5 }); expect(await store.reserve(h)).toBe("ok"); await store.settle(h.id, { status: "charged" }); }
    expect((await store.summary()).usedMilli).toBe(50);
    await expect(store.reserve(hold({ service: "other" as never, estimateMilli: 5 }))).rejects.toThrow();
    await db.close();
  }, 20_000); // it starts a whole PostgreSQL first, which a busy machine does slowly
});

describe("prices of the added products", () => {
  it("follows the public price list, rounded up", () => {
    expect([translateCost(1000), translateCost(1), pageCost(2), describeCost(60), describeCost(27.2)]).toEqual([2000, 2, 2000, 500, 234]);
  });
});

describe("reading from the provider", () => {
  const made = (status: number, body: unknown) => {
    const sent: RequestInit[] = [];
    return { sent, client: createClient({ apiKey: "k", fetch: (async (_: string, init: RequestInit) => { sent.push(init); return new Response(JSON.stringify(body), { status }); }) as typeof fetch }) };
  };
  it("asks once, without counting it as paid work", async () => {
    const t = made(200, { ok: 1 }); let sending = 0;
    expect(await t.client.get("/x", z.object({ ok: z.number() }), { signal: new AbortController().signal, sending: () => { sending++; }, report() {} })).toEqual({ ok: 1 });
    expect([t.sent.length, t.sent[0]!.method, t.sent[0]!.body, sending]).toEqual([1, "GET", undefined, 0]);
  });
  it("can carry a key, so the same upload is never read twice", async () => {
    const t = made(200, { ok: 1 }); await t.client.post("/x", new FormData(), z.object({ ok: z.number() }), undefined, { "idempotency-key": "abc" });
    expect(new Headers(t.sent[0]!.headers).get("idempotency-key")).toBe("abc");
  });
  it("never gives credits back for a refusal that came after work had begun", async () => {
    await expect(workBegun(Promise.reject(new ProviderError("rate_limited", "no")))).rejects.toMatchObject({ code: "rate_limited", billed: "maybe" });
    await expect(workBegun(Promise.resolve(3))).resolves.toBe(3);
  });
});

describe("tickets for a document that is still being read", () => {
  const c = config();
  it("opens only for the visitor it was made for, unchanged and in time", () => {
    const t = sealTicket(c, "a1", "20261225_ab-1", T0);
    expect(openTicket(c, "a1", t, T0 + 1000)).toBe("20261225_ab-1");
    expect([openTicket(c, "a2", t, T0), openTicket(c, "a1", `${t}x`, T0), openTicket(c, "a1", t, T0 + 3 * 3600_000), openTicket(config({ generation: 2 }), "a1", t, T0), openTicket(c, "a1", "nonsense", T0)]).toEqual([null, null, null, null, null]);
    expect(t).not.toContain("20261225");
  });
});
