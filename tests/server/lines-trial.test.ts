import { describe, expect, it } from "vitest";
import { refuse } from "@/features/prepare/refuse";
import { LinesRequest } from "@/schemas/prepare";
import { runLines, SITUATIONS } from "@/server/linesTrial";

const good = [["The plan for this quarter is fixed.", "refuses"], ["Let me think about it.", "delays"], ["Why does it have to be you?", "doubts"], ["What do I get if I agree?", "presses"], ["What would you need from me today?", "opens"]];
const inHindi = [["Is quarter में मुश्किल है।", "refuses"], ["बाद में देखते हैं।", "delays"], ["आप ही क्यों?", "doubts"], ["मुझे क्या मिलेगा?", "presses"], ["आज मुझसे क्या चाहिए?", "opens"]];
const answering = (over: (n: number) => Response | null = () => null) => {
  const sent: { messages: { content: string }[] }[] = [];
  const fetch = (async (_: string, i: RequestInit) => { const body = JSON.parse(i.body as string); sent.push(body); const lines = /Hindi/.test(body.messages[0].content) ? inHindi : good;
    return over(sent.length) ?? Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ lines: lines.map(([text, kind]) => ({ text, kind })) }) } }], usage: { prompt_tokens: 900, completion_tokens: 200 } }); }) as typeof globalThis.fetch;
  return { sent, fetch };
};
const never = (() => { throw new Error("sent"); }) as never;

describe("the quality run for suggested lines", () => {
  it("has 20 invented situations: five a topic, half in mixed language, none that we refuse", () => {
    expect(SITUATIONS).toHaveLength(20); for (const topic of ["raise", "leaving", "more-work", "late"]) expect(SITUATIONS.filter((s) => s.request.topic === topic)).toHaveLength(5);
    expect(SITUATIONS.filter((s) => s.request.language === "hi-en")).toHaveLength(10); expect(new Set(SITUATIONS.map((s) => s.id)).size).toBe(20);
    for (const { id, request } of SITUATIONS) { expect(LinesRequest.safeParse(request).success, id).toBe(true); expect(refuse(request), id).toBeNull(); }
  });
  it("sends nothing unless told to, and fits the limit it asks for", async () => {
    const rows = await runLines({ send: false, apiKey: "", maxMilli: 0, fetch: never }); expect(rows).toHaveLength(20); expect(rows.every((r) => r.outcome === "dry-run")).toBe(true);
    expect(rows.reduce((n, r) => n + r.estimateMilli, 0)).toBeLessThanOrEqual(1800);
  });
  it("sends each situation once, keeps the answer as it came, and says what was dropped", async () => {
    const { sent, fetch } = answering((n) => (n === 1 ? Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ lines: [...good, ["Give me 40% more output.", "presses"]].map(([text, kind]) => ({ text, kind })) }) } }], usage: { prompt_tokens: 900, completion_tokens: 200 } }) : null));
    const rows = await runLines({ send: true, apiKey: "k", maxMilli: 1800, fetch }); expect(sent).toHaveLength(20);
    expect(rows[0]).toMatchObject({ outcome: "ok", asked: 6, reportedMilli: 14 }); expect(rows[0]!.lines).toHaveLength(5); expect(rows[0]!.raw).toContain("40%"); expect(rows.every((r) => r.outcome === "ok")).toBe(true);
  });
  it("never sends one again after a failure, and stops at the limit or when there are no credits", async () => {
    const down = answering((n) => (n === 2 ? new Response("{}", { status: 500 }) : null)), rows = await runLines({ send: true, apiKey: "k", maxMilli: 1800, fetch: down.fetch }); expect(down.sent).toHaveLength(20); expect(rows[1]).toMatchObject({ outcome: "failed" }); expect(rows.filter((r) => r.outcome === "ok")).toHaveLength(19);
    const few = answering(), short = await runLines({ send: true, apiKey: "k", maxMilli: 100, fetch: few.fetch }); expect(few.sent.length).toBeLessThan(5); expect(short.at(-1)).toMatchObject({ outcome: "refused" });
    const empty = answering(() => new Response("{}", { status: 402 })); expect(await runLines({ send: true, apiKey: "k", maxMilli: 1800, fetch: empty.fetch })).toHaveLength(1);
  });
});
