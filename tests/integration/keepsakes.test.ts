import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildExport, newSession } from "@/features/simulation/session";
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
