import { describe, expect, it } from "vitest";
import { findFacts } from "@/features/check/find";
import { instruction } from "@/features/check/samples";
import type { CheckLanguage } from "@/schemas/check";
import { CASES, JOURNEY, runCheckTrial } from "@/server/checkTrial";

/** Stands in for Sarvam. The fixed rules play the model that finds parts. */
const world = (over: (url: string, n: number) => Response | null = () => null, parts?: (text: string) => unknown[]) => {
  const sent: string[] = [], fetch = (async (url: string, i: RequestInit) => {
    sent.push(String(url)); const body = JSON.parse(i.body as string), other = over(String(url), sent.length); if (other) return other;
    if (/translate/.test(url)) return Response.json({ translated_text: instruction("kitchen", "te-IN") });
    if (/systemone/.test(url)) return Response.json({ answers: Object.fromEntries(Object.keys(body.questions).map((k, n) => [k, { type: "noul", noul: n ? 0.1 : 0.95 }])), usage: { input_tokens: 300 } });
    const text = JSON.parse(body.messages[1].content).sentence as string, l: CheckLanguage = /[ऀ-ॿ]/.test(text) ? "hi-IN" : /[ఀ-౿]/.test(text) ? "te-IN" : "en-IN";
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ parts: parts?.(text) ?? findFacts(text, l).facts.map(({ kind, quote, about }) => ({ kind, quote, about })) }) } }], usage: { prompt_tokens: 700, completion_tokens: 150 } });
  }) as typeof globalThis.fetch; return { sent, fetch };
}, go = (fetch: typeof globalThis.fetch, maxMilli = 1000) => runCheckTrial({ send: true, apiKey: "k", maxMilli, fetch });

describe("the first live run, before it is approved", () => {
  it("sends nothing unless told to, and lists every request with its highest cost", async () => { const rows = await runCheckTrial({ send: false, apiKey: "", maxMilli: 0, fetch: (() => { throw new Error("sent"); }) as never }); expect(rows).toHaveLength(8); expect(rows.every((r) => r.outcome === "dry-run" && r.estimateMilli > 0)).toBe(true); expect(rows.reduce((n, r) => n + r.estimateMilli, 0)).toBeLessThanOrEqual(600); });
  it("the journey by voice stays under two credits, with every recording at its longest", () => { expect(JOURNEY).toHaveLength(12); expect(JOURNEY.reduce((n, r) => n + r.milli, 0)).toBeLessThanOrEqual(1500); expect(JOURNEY[9]!.what).toMatch(/only the part/); });
  it("sends each request once, and each case can come out as it should", async () => { const w = world(), rows = await go(w.fetch); expect(w.sent).toHaveLength(8); expect(new Set(rows.map((r) => r.id)).size).toBe(CASES.length); expect(rows.filter((r) => r.asExpected === false)).toEqual([]); expect(rows.some((r) => r.falseMatch)).toBe(false); });
  it("stops after two failures in a row, at the limit, and without credits", async () => {
    const down = world(() => new Response("{}", { status: 500 })); expect((await go(down.fetch)).map((r) => r.outcome)).toEqual(["failed", "failed"]); expect(down.sent).toHaveLength(2);
    const few = world(); expect((await go(few.fetch, 50)).at(-1)).toMatchObject({ outcome: "refused" }); expect(few.sent.length).toBeLessThan(4);
    const empty = world(() => new Response("{}", { status: 402 })); expect(await go(empty.fetch)).toHaveLength(1);
  });
  it("a model that is wrong about the parts can't turn a difference into a match", async () => {
    const none = world(undefined, () => []), lost = world(undefined, (t) => (/लाल रोल लेना है/.test(t) ? [...findFacts(t, "hi-IN").facts, { kind: "dont", quote: "लाल रोल लेना है", about: "रोल" }] : []));
    for (const w of [none, lost]) { const rows = await go(w.fetch); expect(rows.some((r) => r.falseMatch)).toBe(false); expect(rows.find((r) => r.id === "lost-dont")!.got).toMatchObject({ open: expect.arrayContaining(["dont"]) }); }
  });
});
