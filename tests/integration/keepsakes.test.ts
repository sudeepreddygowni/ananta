import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { shownFor } from "@/features/profile/coverage";
import { buildExport, newSession, settingsOf } from "@/features/simulation/session";
import { translateLine, translationId } from "@/features/languages/translate";
import { openStore } from "@/lib/storage/indexeddb";
import type { AnantaStore } from "@/lib/storage/types";
import { node } from "../helpers";

let store: AnantaStore, n = 0;
beforeEach(async () => { store = await openStore(`keep-${n++}`); });
const make = async () => { const { session, root } = newSession({ scenarioId: "interview", language: "en-IN", characterId: "meera", difficulty: "firm", voice: "stable" }); await store.createSession(session, root); return { session, root }; };
const line = { text: "Good, that part was yours.", from: "en-IN", to: "hi-IN", style: "everyday", latin: false } as const;

describe("translations kept in this browser", () => {
  it("are asked for once, then read back", async () => {
    const { session } = await make(), ask = vi.fn(async () => ({ text: "अच्छा", source: "fixture" as const }));
    for (let i = 0; i < 2; i++) expect((await translateLine(store, ask, line, session.id, { source: "fixture" })).text).toBe("अच्छा");
    expect(ask).toHaveBeenCalledTimes(1);
  });
  it("never pass a fixture off as a live translation, or one wording as another", async () => {
    const ids = await Promise.all([translationId(line, "s", "fixture"), translationId(line, "s", "live"), translationId({ ...line, latin: true }, "s", "live"), translationId({ ...line, style: "formal" }, "s", "live"), translationId(line, "s2", "live")]);
    expect(new Set(ids).size).toBe(5);
  });
  it("leave the conversation and its export exactly as they were", async () => {
    const { session, root } = await make(); await store.addNode(node("n1", root.id, { sessionId: session.id }));
    const before = await store.getSession(session.id);
    await translateLine(store, async () => ({ text: "अच्छा", source: "fixture" }), line, session.id, { source: "fixture" });
    const after = await store.getSession(session.id);
    expect(after).toEqual(before); expect(JSON.stringify(buildExport(after!.session, after!.nodes))).not.toContain("अच्छा");
  });
  it("go when the conversation goes, are not taken for tests, and do not come back late", async () => {
    const { session } = await make(), ask = async () => ({ text: "अच्छा", source: "fixture" as const });
    await translateLine(store, ask, line, session.id, { source: "fixture" });
    expect([await store.listTests(), await store.listRuns()]).toEqual([[], []]);
    await store.deleteSession(session.id);
    expect(await store.getTranslation(await translationId(line, session.id, "fixture"))).toBeNull();
    await translateLine(store, ask, line, session.id, { source: "fixture" }); // still on screen in another tab
    expect(await store.getTranslation(await translationId(line, session.id, "fixture"))).toBeNull();
  });
});

const plan = { language: "en-IN" as const, opening: "Which part of the Chandpur report was yours?", details: [{ kind: "role" as const, text: "Support engineer, Chandpur Telecom" }], requirements: [{ id: "job-1", text: "write SQL queries" }], questions: (["ownership", "action", "result"] as const).map((topic) => ({ topic, text: `Tell me about ${topic}.`, about: 0, requirement: null })) };
const profile = { format: "ananta.profile" as const, id: "profile" as const, createdAt: "2026-12-25T10:00:00.000Z", details: plan.details, job: "You will write SQL queries." };
const personal = async () => { const made = newSession({ scenarioId: "interview", language: "en-IN", characterId: "meera", difficulty: "firm", voice: "stable", plan }); await store.createSession(made.session, made.root); return made; };

describe("details about the person", () => {
  it("are kept once, replaced when changed, and not taken for a test", async () => {
    expect(await store.getProfile()).toBeNull(); await store.saveProfile(profile); await store.saveProfile({ ...profile, job: "Another job" });
    expect((await store.getProfile())!.job).toBe("Another job"); expect([await store.listTests(), await store.listRuns()]).toEqual([[], []]);
  });
  it("start the interview with the prepared question, and reach the server with each turn", async () => {
    const { session, root } = await personal(); expect(root.character.text).toBe(plan.opening); expect(settingsOf((await store.getSession(session.id))!.session).plan).toEqual(plan);
  });
  it("are left out of an export", async () => { const { session, root } = await personal(), out = buildExport(session, [root]); expect(out.session).not.toHaveProperty("plan"); expect(JSON.stringify(out)).not.toContain("Support engineer"); expect(session.plan).toEqual(plan); });
  it("go from every conversation when they are deleted, and the words said stay", async () => {
    const { session } = await personal(), other = await make(); await store.saveProfile(profile); await store.deleteProfile();
    expect(await store.getProfile()).toBeNull(); const kept = (await store.getSession(session.id))!; expect(kept.session.plan).toBeUndefined(); expect(kept.nodes[0]!.character.text).toBe(plan.opening); expect(await store.getSession(other.session.id)).not.toBeNull();
  });
  it("go with everything else", async () => { await store.saveProfile(profile); await store.deleteEverything(); expect(await store.getProfile()).toBeNull(); });
});

describe("which reply showed what a job asked for", () => {
  const j = (questionId: string, answer: "yes" | "no", status: "confident" | "unclear" = "confident") => ({ questionId, probability: 0.9, answer, status, evidence: [{ nodeId: "x", quote: "I wrote it" }], source: "fixture" as const });
  it("names the first clear one, and says when there is none", () => {
    const nodes = [node("n1", "r", { judgements: [j("job-1", "no"), j("job-2", "yes", "unclear")] as never }), node("n2", "n1", { judgements: [j("job-1", "yes")] as never }), node("n3", "n2", { judgements: [j("job-1", "yes")] as never })];
    expect(shownFor([{ id: "job-1", text: "a" }, { id: "job-2", text: "b" }], nodes)).toEqual([{ id: "job-1", text: "a", shown: { nodeId: "n2", quote: "I wrote it" } }, { id: "job-2", text: "b", shown: null }]);
  });
});
