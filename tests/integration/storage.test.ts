import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { openStore } from "@/lib/storage/indexeddb";
import type { AnantaStore } from "@/lib/storage/types";
import { buildExport, newSession, readExport } from "@/features/simulation/session";
import { estimateSpeechCredits } from "@/lib/estimate";
import { node } from "../helpers";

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
  it("exports a file that validates and says it is fixture data", async () => {
    const { session, root } = make();
    const file = buildExport(session, [root]);
    expect(readExport(JSON.stringify(file))).toEqual(file);
    expect(file.notice).toMatch(/fixture/i);
    expect(readExport("{}")).toBeNull();
  });
});

describe("cost estimate (U9)", () => {
  it("uses the published price for Bulbul and admits the latest price is unknown", () => {
    expect(estimateSpeechCredits(320, "stable")).toBeCloseTo(0.64);
    expect(estimateSpeechCredits(320, "latest")).toBeNull();
  });
});
