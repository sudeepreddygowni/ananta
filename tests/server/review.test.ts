import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assemble, clipsOf, experimental, pilot } from "@/features/lab/corpus";
import { scriptById } from "@/features/lab/scripts";
import { PEOPLE } from "@/server/invented";
import { reviewRoute } from "@/server/reviewFiles";
import type { ReviewSheet } from "@/schemas/review";

/** A folder like the owner's, with invented clips and invented questions. */
async function folder() {
  const root = mkdtempSync(join(tmpdir(), "ananta-review-")), at = join(root, "private/corpora/pilot-1"), run = join(root, "private/plans/run-1"), spec = pilot("pilot-1");
  const { blind, key } = await assemble(spec, new Map(clipsOf(spec).map((w) => [w.id, { file: `/api/corpus/pilot-1/${w.id}`, sha256: "a".repeat(64), bytes: 4, durationSec: 1, generationMs: 9 }])), "2026-12-25T10:00:00.000Z");
  mkdirSync(at, { recursive: true }); mkdirSync(run, { recursive: true });
  writeFileSync(join(at, "blind.json"), JSON.stringify(blind)); writeFileSync(join(at, "key.json"), JSON.stringify(key));
  const rows = PEOPLE.flatMap((p) => ["105B", "GLM"].map((engine) => ({ person: p.id, engine, outcome: "ok", ms: 4321, score: { asked: 1 }, raw: JSON.stringify({ requirements: [], questions: [{ question: `${engine === "GLM" ? "Second" : "First"} question for ${p.id}?`, topic: "t", detail: "d", requirement: "r" }] }) })));
  writeFileSync(join(run, "rows.json"), JSON.stringify({ at: "run-1", rows, key: { support: { A: "GLM", B: "105B" }, student: { A: "105B", B: "GLM" }, nurse: { A: "GLM", B: "105B" } } }));
  return { root, blind, key, saved: () => JSON.parse(readFileSync(join(root, "private/review/owner.json"), "utf8")), file: join(root, "private/review/owner.json") };
}
type Opts = { host?: string; origin?: string | null; deployed?: boolean };
const call = (root: string, body?: unknown, o: Opts = {}) => reviewRoute(new Request("http://localhost:3200/api/review", {
  method: body === undefined ? "GET" : "PUT", headers: { host: o.host ?? "localhost:3200", ...(o.origin === null ? {} : { origin: o.origin ?? "http://localhost:3200" }) }, ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }),
}), { root, deployed: o.deployed ?? false });
const sheetOf = async (root: string) => (await (await call(root)).json()) as ReviewSheet;
const marks = { natural: 4, words: 5, clarity: 4, expressive: 3, defects: [], note: "" };
const voice = (scriptId: string) => ({ do: "voice", scriptId, preferred: "first", firstMarks: marks, secondMarks: { ...marks, words: null, defects: ["cut", "other"], note: "Stops early" } });

describe("the owner's private review", () => {
  it("shows every pilot clip once, in pairs, with the three pairs of question lists", async () => {
    const { root, blind } = await folder(), s = await sheetOf(root);
    expect(s.pairs).toHaveLength(4); expect(new Set(s.pairs.flatMap((p) => [p.first.file, p.second.file])).size).toBe(8);
    expect(s.pairs.map((p) => p.text).sort()).toEqual(blind.pairs.map((p) => scriptById(p.scriptId)!.text).sort());
    expect(s.plans.map((p) => p.person)).toEqual(["support", "student", "nurse"]); expect(s.plans[0]!.A).toEqual(["Second question for support?"]); expect(s.plans[1]!.A).toEqual(["First question for student?"]);
    expect(s.plans[0]!.job).toContain("data analyst"); expect(s.lines.map((l) => l.scriptId)).toEqual(expect.arrayContaining(["HI-1", "MX-4", "TE-3", "D-4"])); expect(s.lines.some((l) => l.scriptId.startsWith("EN"))).toBe(false);
  });
  it("never sends a key, a model's name, a time or a length", async () => {
    const { root } = await folder(), text = await (await call(root)).text();
    expect(text).not.toMatch(/GLM|105B|bulbul|latest|stable|condition|generationMs|durationSec|"key"|"ms"|"score"|"engine"/i);
    const after = await (await call(root, voice("EN-2"))).text(); expect(after).not.toMatch(/GLM|105B|latest|stable|"key"/i);
  });
  it("draws which clip comes first, so one voice does not always open", async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) { const { root, key } = await folder(); for (const p of (await sheetOf(root)).pairs) seen.add(key.clips[p.first.file.split("/").pop()!]!.condition.voice); }
    expect(seen.size).toBe(2);
  });
  it("keeps the same order, and every answer, when the page is opened again", async () => {
    const { root, saved } = await folder(), one = await sheetOf(root);
    expect((await call(root, voice("HI-2"))).status).toBe(200); expect((await call(root, { do: "plan", person: "nurse", chose: "B", why: "Closer to the job" })).status).toBe(200);
    const two = await sheetOf(root); expect(two.pairs).toEqual(one.pairs); expect(two.review.voices.answers).toHaveLength(1); expect(two.review.plans.answers[0]).toMatchObject({ person: "nurse", chose: "B" });
    const pair = one.pairs.find((p) => p.scriptId === "HI-2")!; expect(saved().voices.answers[0]).toMatchObject({ first: pair.first.file.split("/").pop(), second: pair.second.file.split("/").pop(), preferred: "first" });
  });
  it("lets an answer be changed until the part is handed in, and never after", async () => {
    const { root, saved } = await folder(); await sheetOf(root);
    expect((await call(root, { do: "submit", part: "plans" })).status).toBe(409);
    for (const p of PEOPLE) await call(root, { do: "plan", person: p.id, chose: "A" });
    await call(root, { do: "plan", person: "nurse", chose: "B" }); expect(saved().plans.answers).toHaveLength(3);
    expect((await call(root, { do: "submit", part: "plans" })).status).toBe(200); expect(saved().plans.submittedAt).toBeTruthy();
    expect((await call(root, { do: "plan", person: "nurse", chose: "A" })).status).toBe(409); expect(saved().plans.answers.find((x: { person: string }) => x.person === "nurse").chose).toBe("B");
    expect((await call(root, voice("EN-2"))).status).toBe(200);
  });
  it("ties a script approval to the exact words, and asks who read them", async () => {
    const { root, saved } = await folder(); await sheetOf(root);
    const text = scriptById("HI-1")!.text;
    expect((await call(root, { do: "line", scriptId: "HI-1", text: "something else", verdict: "right" })).status).toBe(409);
    expect((await call(root, { do: "line", scriptId: "HI-1", text, verdict: "change", suggested: "" })).status).toBe(400);
    expect((await call(root, { do: "line", scriptId: "HI-1", text, verdict: "right" })).status).toBe(200); expect((await call(root, { do: "reader", language: "hi-IN", who: "me" })).status).toBe(200);
    expect(saved().scripts).toMatchObject({ readers: { "hi-IN": "me" }, answers: [{ scriptId: "HI-1", text, verdict: "right" }] });
  });
  it("refuses anything it does not know", async () => {
    const { root, file } = await folder(); await sheetOf(root); const before = readFileSync(file, "utf8");
    for (const bad of ["{", {}, { do: "voice" }, { ...voice("EN-2"), preferred: "bulbul" }, { do: "plan", person: "nurse", chose: "C" }, { ...voice("EN-2"), firstMarks: { ...marks, natural: 9 } }, { do: "reveal" }]) expect((await call(root, bad)).status, JSON.stringify(bad)).toBe(400);
    expect((await call(root, voice("EN-1"))).status).toBe(409); expect((await call(root, "x".repeat(30_000))).status).toBe(413); expect(readFileSync(file, "utf8")).toBe(before);
  });
  it("exists only on this machine, and takes answers only from its own page", async () => {
    const { root, file } = await folder();
    for (const o of [{ deployed: true }, { host: "ananta-two.vercel.app" }, { host: "192.168.1.4:3200" }]) { expect((await call(root, undefined, o)).status).toBe(404); expect((await call(root, voice("EN-2"), o)).status).toBe(404); }
    for (const origin of ["http://evil.example", null]) expect((await call(root, voice("EN-2"), { origin })).status).toBe(403);
    expect(existsSync(file)).toBe(false);
  });
  it("says so when there is nothing to review", async () => { expect((await call(mkdtempSync(join(tmpdir(), "ananta-none-")))).status).toBe(404); });
  it("never overwrites a saved review it can't read", async () => {
    const { root, file } = await folder(); await sheetOf(root); writeFileSync(file, "{ broken");
    expect((await call(root)).status).toBe(409); expect(readFileSync(file, "utf8")).toBe("{ broken");
  });
});

describe("the full set", () => { it("needs every line it speaks to be on the list for a reader", async () => {
  const { root } = await folder(), lines = (await sheetOf(root)).lines, needed = new Set(clipsOf(experimental("exp-1")).map((w) => w.scriptId).filter((id) => scriptById(id)!.draft));
  expect(new Set(lines.filter((l) => l.needed).map((l) => l.scriptId))).toEqual(needed); for (const l of lines) { expect(l.means.length).toBeGreaterThan(10); expect(l.listenFor.length).toBeGreaterThan(0); }
}); });
