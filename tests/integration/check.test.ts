import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { act, newCheck, sideOf } from "@/features/check/check";
import { findFacts } from "@/features/check/find";
import { instruction } from "@/features/check/samples";
import { openStore } from "@/lib/storage/indexeddb";
import type { AnantaStore } from "@/lib/storage/types";

let store: AnantaStore, n = 0;
beforeEach(async () => { store = await openStore(`check-${n++}`); });
const make = (at = "2027-01-01T00:00:00.000Z") => { const text = instruction("garment", "en-IN"); return newCheck(sideOf("en-IN", text, "sample", findFacts(text, "en-IN").facts, "fixture"), "hi-IN", { id: "garment", path: "match" }, new Date(at)); };

describe("checks in this browser", () => {
  it("come back as they were, at the step they were at, the newest first", async () => { const a = act(make(), { do: "approve" }), b = make("2027-01-02T00:00:00.000Z"); await store.saveCheck(a); await store.saveCheck(b); expect((await store.listChecks()).map((c) => c.id)).toEqual([b.id, a.id]); expect(await store.getCheck(a.id)).toEqual(a); expect(await store.getCheck("nobody")).toBeNull(); });
  it("are not taken for anything else that shares their store, and nothing else for them", async () => { await store.saveCheck(make()); expect([await store.listTests(), await store.listRuns(), await store.listPreparations(), await store.getProfile(), await store.listSessions()]).toEqual([[], [], [], null, []]); });
  it("are skipped when they were changed by hand into a confirmation", async () => { const c = make(); await store.saveCheck({ ...c, step: "agreed", agreed: { speaker: true, listener: true } }); expect(await store.getCheck(c.id)).toBeNull(); expect(await store.listChecks()).toEqual([]); });
  it("go for good with their sounds, and no late save brings them back", async () => { const c = make(); await store.saveCheck(c); await store.putAudio("a", c.id, new ArrayBuffer(4)); await store.deleteCheck(c.id); await expect(store.saveCheck(c)).rejects.toThrow(); await store.putAudio("a", c.id, new ArrayBuffer(4)); expect([await store.getCheck(c.id), await store.getAudio("a")]).toEqual([null, null]); });
  it("go when everything goes", async () => { await store.saveCheck(make()); await store.deleteEverything(); expect(await store.listChecks()).toEqual([]); });
});
