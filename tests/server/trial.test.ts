import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectFile } from "@/server/documentFile";
import { DOCUMENTS, PEOPLE } from "@/server/invented";
import { ECOSYSTEM, runCase } from "@/server/matrix";
import { ENGINES, runTrial, scorePlan, verdict, type Score } from "@/server/planTrial";
import { isPrivate } from "@/features/profile/details";
import { PlanRequest } from "@/schemas/profile";

const request = PEOPLE[0]!.request;
const q = (topic: string, question: string, detail: number | null = 1, requirement: string | null = null) => ({ topic, question, detail, requirement });
const good = { requirements: [request.job.split(".")[0]!], questions: [q("ownership", "Which part of that work was yours?"), q("action", "What did you do first?", 2), q("result", "What changed because of it?", 3), q("reflection", "What would you do differently?", null, request.job.split(".")[0]!)] };

describe("scoring one plan", () => {
  it("counts what is grounded, what each question points at, and what was made up", () => {
    expect(scorePlan(good, request)).toMatchObject({ valid: true, asked: 4, kept: 4, invented: 0, topics: 4, detailsUsed: 3, forTheJob: 1, requirements: 1, requirementsExact: 1 });
    const bad = scorePlan({ requirements: ["Ten years of Rust"], questions: [...good.questions, q("result", "How did you serve 9,000 people?"), q("action", "What did you do at Infosys?")] }, request);
    expect(bad).toMatchObject({ valid: true, asked: 6, kept: 3, invented: 2, requirements: 1, requirementsExact: 0 });
  });
  it("calls an unreadable or thin answer invalid", () => { expect(scorePlan("nope", request)).toMatchObject({ valid: false, asked: 0 }); expect(scorePlan({ requirements: [], questions: [good.questions[0]] }, request)).toMatchObject({ valid: false, asked: 1, kept: 1 }); });
});

describe("the rule for adding a second model, fixed before any request", () => {
  const s = (over: Partial<Score> = {}): Score => ({ valid: true, asked: 5, kept: 5, invented: 0, topics: 4, detailsUsed: 3, forTheJob: 2, requirements: 3, requirementsExact: 3, ...over }), run = (n: number, over: Partial<Score> = {}, ms = 4000) => Array.from({ length: n }, () => ({ score: s(over), ms }));
  it("keeps one model when the other is only as good", () => { expect(verdict(run(3), run(3), 3)).toMatchObject({ add: false }); });
  it("needs a person to prefer it, blind", () => { expect(verdict(run(3), run(3, { forTheJob: 4 }), null)).toMatchObject({ add: false, why: expect.stringContaining("blind") }); expect(verdict(run(3), run(3, { forTheJob: 4 }), 2)).toMatchObject({ add: true }); expect(verdict(run(3), run(3, { forTheJob: 4 }), 1)).toMatchObject({ add: false }); });
  it("never accepts more made-up facts, fewer usable plans, or a long wait", () => { expect(verdict(run(3), run(3, { forTheJob: 4, invented: 1 }), 3).add).toBe(false); expect(verdict(run(3), [...run(2, { forTheJob: 4 }), ...run(1, { valid: false })], 3).add).toBe(false); expect(verdict(run(3), run(3, { forTheJob: 4 }, 25_000), 3).add).toBe(false); });
});

describe("the comparison", () => {
  it("costs nothing in a dry run, and stays under one credit when sent", async () => {
    const rows = await runTrial({ send: false, apiKey: "", maxMilli: 0, fetch: (() => { throw new Error("sent"); }) as never });
    expect(rows.length).toBe(6); expect(rows.every((r) => r.outcome === "dry-run")).toBe(true); expect(rows.reduce((n, r) => n + r.estimateMilli, 0)).toBeLessThan(1000);
  });
  it("sends each model the same words, once, and stops at the limit", async () => {
    const sent: { model: string; messages: { content: string }[]; reasoning_effort?: string }[] = [], fetch = (async (_: string, i: RequestInit) => { sent.push(JSON.parse(i.body as string)); return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(good) } }], usage: { prompt_tokens: 1000, completion_tokens: 1000 } }); }) as unknown as typeof globalThis.fetch;
    const rows = await runTrial({ send: true, apiKey: "k", maxMilli: 5000, fetch }); expect(sent.length).toBe(6);
    for (const p of PEOPLE) { const pair = rows.filter((r) => r.person === p.id).map((r) => sent[rows.indexOf(r)]!); expect(pair[0]!.messages).toEqual(pair[1]!.messages); expect(new Set(pair.map((x) => x.model)).size).toBe(2); }
    expect(rows.find((r) => r.engine === "105B")).toMatchObject({ outcome: "ok", reportedMilli: 35 }); expect(rows.find((r) => r.engine === "GLM")).toMatchObject({ reportedMilli: 59 }); expect(sent.find((x) => x.model === ENGINES.GLM.model)!.reasoning_effort).toBe("low");
    expect(new Set(rows.filter((_, i) => i % 2 === 0).map((r) => r.engine)).size).toBe(2); // neither model always goes first
    sent.length = 0; const few = await runTrial({ send: true, apiKey: "k", maxMilli: 100, fetch }); expect(sent.length).toBe(1); expect(few.at(-1)).toMatchObject({ outcome: "refused" });
  });
});

describe("invented people and papers", () => {
  it("fit the app's own rules", () => { for (const p of PEOPLE) { expect(PlanRequest.safeParse(p.request).success).toBe(true); expect(p.request.details.some((d) => isPrivate(d.text))).toBe(false); } });
  it("are real files with the pages they claim, in several forms", () => { for (const d of DOCUMENTS) { const f = `experiments/ecosystem/${d.file}`; expect(existsSync(f), f).toBe(true); const b = readFileSync(f); expect(inspectFile(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)).toEqual({ type: d.type, pages: d.pages }); } });
});

describe("the first paid requests to the added products", () => {
  const dry = (c: (typeof ECOSYSTEM)[number]) => runCase(c, { apiKey: "", latest: null, fetch: (() => { throw new Error("sent"); }) as never, send: false, maxMilli: 0, audio: () => null });
  it("stay far below the ceiling, one request at most two credits", async () => { let total = 0; for (const c of ECOSYSTEM) { const { estimateMilli } = await dry(c); expect(estimateMilli).toBeLessThanOrEqual(2000); total += estimateMilli; } expect(total).toBeLessThan(8000); });
  it("cover each product and send nothing yet", async () => { expect(new Set(ECOSYSTEM.map((c) => c.service))).toEqual(new Set(["translate", "document", "describe", "plan", "chat", "feedback"])); });
  it("count one document as one paid request, however often its state is asked", async () => {
    const seen: string[] = [], fetch = (async (url: string, i: RequestInit) => { seen.push(i.method!); return Response.json(url.endsWith("/extract") ? { job_id: "j1", status: "pending" } : url.endsWith("/status") ? { status: "completed" } : { status: "completed", result: { skills: ["SQL"] }, annotations: {}, usage: { pages_processed: 1 } }); }) as unknown as typeof globalThis.fetch;
    const r = await runCase(ECOSYSTEM.find((c) => c.id === "document-en")!, { apiKey: "k", latest: null, fetch, send: true, maxMilli: 2000, audio: () => null, file: (n) => { const b = readFileSync(`experiments/ecosystem/${n}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; } });
    expect(r).toMatchObject({ outcome: "ok", reportedMilli: 1000, valid: false }); expect(seen.filter((m) => m === "POST").length).toBe(1); // one skill out of a whole CV is not enough
  });
});
