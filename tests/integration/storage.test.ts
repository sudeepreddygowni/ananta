import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { openStore } from "@/lib/storage/indexeddb";
import type { AnantaStore } from "@/lib/storage/types";
import { buildExport, newSession, readExport } from "@/features/simulation/session";
import { estimateSpeechCredits } from "@/lib/estimate";
import { node } from "../helpers";
import { StudyRun } from "@/schemas/study";

let store: AnantaStore;
let n = 0;
beforeEach(async () => { store = await openStore(`test-${n++}`); });
const make = () => newSession({ scenarioId: "offer", language: "en-IN", characterId: "kavya", difficulty: "firm", voice: "stable" });

describe("session storage (I5)", () => {
  it("saves and reloads a session with its nodes", async () => {
    const { session, root } = make();
    await store.createSession(session, root);
    await store.addNode(node("n1", root.id, { sessionId: session.id }));
    const loaded = await store.getSession(session.id);
    expect(loaded!.session).toEqual(session);
    expect(loaded!.nodes.map((x) => x.id)).toEqual([root.id, "n1"]);
  });
  it("refuses to overwrite a node, because nodes are append-only", async () => {
    const { session, root } = make();
    await store.createSession(session, root);
    await store.addNode(node("n1", root.id, { sessionId: session.id }));
    await expect(store.addNode(node("n1", root.id, { sessionId: session.id, character: { text: "changed", delivery: "neutral" } }))).rejects.toThrow();
    expect((await store.getSession(session.id))!.nodes[1]!.character.text).toBe("line n1");
  });
  it("adds speech and judgements without touching words or state", async () => {
    const { session, root } = make();
    await store.createSession(session, root);
    const before = (await store.getSession(session.id))!.nodes[0]!;
    const speech = { id: "v1", voice: "stable", delivery: "neutral", settings: {}, audioKey: "k", chars: 5, audioSec: 1, latencyMs: 9, source: "fixture" } as const;
    const after = await store.attach(root.id, { speech: [speech] });
    expect(after).toEqual({ ...before, speech: [speech] });
  });
  it("deletes a session with its nodes and audio, and leaves others alone", async () => {
    const a = make(), b = make();
    await store.createSession(a.session, a.root); await store.createSession(b.session, b.root);
    await store.putAudio("ka", a.session.id, new ArrayBuffer(8)); await store.putAudio("kb", b.session.id, new ArrayBuffer(8));
    await store.deleteSession(a.session.id);
    expect(await store.getSession(a.session.id)).toBeNull();
    expect([await store.getAudio("ka"), (await store.getAudio("kb"))?.byteLength]).toEqual([null, 8]);
    expect((await store.listSessions()).map((s) => s.id)).toEqual([b.session.id]);
  });
  it("lists the most recently used session first", async () => {
    const a = make(), b = make();
    await store.createSession({ ...a.session, updatedAt: "2026-12-25T01:00:00.000Z" }, a.root);
    await store.createSession({ ...b.session, updatedAt: "2026-12-25T02:00:00.000Z" }, b.root);
    expect((await store.listSessions()).map((s) => s.id)).toEqual([b.session.id, a.session.id]);
  });
  it("skips a damaged record instead of breaking the list", async () => {
    const a = make();
    await store.createSession({ ...a.session, scenarioId: "broken" as "offer" }, a.root);
    expect(await store.listSessions()).toEqual([]);
  });
  it("exports a file that validates and says it is sample data", async () => {
    const { session, root } = make();
    const file = buildExport(session, [root]);
    expect(readExport(JSON.stringify(file))).toEqual(file);
    expect(file.notice).toMatch(/^Sample data/);
    expect(readExport("{}")).toBeNull();
  });
});

describe("cost estimate (U9)", () => {
  it("uses the published price for Bulbul and admits the latest price is unknown", () => {
    expect(estimateSpeechCredits(320, "stable")).toBeCloseTo(0.64);
    expect(estimateSpeechCredits(320, "latest")).toBeNull();
  });
});

describe("deleted and damaged records", () => {
  it("does not let a clip that was still loading bring deleted data back", async () => {
    const store = await openStore(`late-${crypto.randomUUID()}`);
    const { session, root } = newSession({ scenarioId: "offer", language: "en-IN", characterId: "kavya", difficulty: "firm", voice: "stable" });
    await store.createSession(session, root);
    await store.deleteSession(session.id); await store.deleteTest("t1"); await store.deleteExperiment("e1");
    for (const owner of [session.id, "t1", "e1"]) { await store.putAudio(`${owner}:x`, owner, new ArrayBuffer(4)); expect(await store.getAudio(`${owner}:x`)).toBeNull(); }
  });

  it("opens a conversation with a damaged turn by leaving out that turn and what followed it", async () => {
    const name = `broken-${crypto.randomUUID()}`, store = await openStore(name);
    const { session, root } = newSession({ scenarioId: "offer", language: "en-IN", characterId: "kavya", difficulty: "firm", voice: "stable" });
    await store.createSession(session, root);
    const add = (id: string, parentId: string, over = {}) => store.addNode({ ...root, id, parentId, user: { text: id, input: "text" }, ...over });
    await add("ok", root.id); await add("bad", "ok", { character: null as never }); await add("child", "bad"); await add("grandchild", "child");
    await store.updateSession(session.id, { currentNodeId: "grandchild", updatedAt: session.updatedAt });
    const found = (await store.getSession(session.id))!;
    expect(found.nodes.map((n) => n.id).sort()).toEqual([root.id, "ok"].sort());
    expect(found.nodes.some((n) => n.id === found.session.currentNodeId)).toBe(true);
  });
});

describe("listening study storage", () => {
  const at = "2026-12-25T10:00:00.000Z", check = (n: number) => ({ kind: "check" as const, item: `check:${n}`, plays: 1, loadMs: 9, at, check: "words" as const, chose: "50000", result: "passed" as const });
  const run = (answers: number, finished = false): StudyRun => StudyRun.parse({ schema: "ananta.study-run", id: "r-1", listenerId: "L-1", createdAt: at, finishedAt: finished ? at : null, questionnaire: 2, corpus: { id: "sample-1", checksum: "a".repeat(64), kind: "sample" }, seed: 1, synthetic: false, repeat: false, about: { device: "phone", languages: ["en-IN"], practise: null }, answers: Array.from({ length: answers }, (_, n) => check(n)) });
  it("keeps a run after every answer, so it can be carried on", async () => { await store.saveRun(run(0)); await store.saveRun(run(1)); await store.saveRun(run(2)); expect((await store.getRun("r-1"))!.answers).toHaveLength(2); expect(await store.listRuns()).toHaveLength(1); });
  it("never lets another tab replace answers or a finished run", async () => {
    await store.saveRun(run(0)); await store.saveRun(run(2)); await expect(store.saveRun(run(1))).rejects.toThrow("already answered"); await expect(store.saveRun(run(2))).rejects.toThrow("already answered");
    await store.saveRun(run(3, true)); await expect(store.saveRun(run(4))).rejects.toThrow("already answered"); expect((await store.getRun("r-1"))!.answers).toHaveLength(3);
  });
  it("keeps quick tests and study runs apart, and deletes a run when asked", async () => { await store.saveRun(run(1)); expect(await store.listTests()).toEqual([]); expect(await store.getTest("r-1").catch(() => null)).toBeNull(); await store.deleteRun("r-1"); expect(await store.listRuns()).toEqual([]); });
});
