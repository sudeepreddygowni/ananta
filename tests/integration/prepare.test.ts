import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import * as assessRoute from "@/app/api/assess/route";
import * as assistRoute from "@/app/api/assist/route";
import * as turnRoute from "@/app/api/turn/route";
import { fromExample } from "@/features/prepare/examples";
import { addAnswer } from "@/features/prepare/preparation";
import { applyTurn, initialState } from "@/features/simulation/engine/reducer";
import { buildExport, newSession, settingsOf } from "@/features/simulation/session";
import { plan } from "@/features/languages/registry";
import { openStore } from "@/lib/storage/indexeddb";
import type { AnantaStore } from "@/lib/storage/types";
import { AssessResponse, Session, type SessionSettings } from "@/schemas";
import { turn } from "../helpers";

let store: AnantaStore, n = 0;
beforeEach(async () => { store = await openStore(`prepare-${n++}`); });
const example = (days = 3) => { const p = fromExample("raise", "en-IN"); return { ...p, situation: { ...p.situation, date: `2027-01-0${days}` } }; };

describe("preparations in this browser", () => {
  it("come back as they were, the next one first, and ones without a date last", async () => {
    const [late, soon] = [example(9), example(2)], open = { ...example(), situation: { ...example().situation, date: null } };
    for (const p of [late, open, soon]) await store.savePreparation(p);
    expect((await store.listPreparations()).map((p) => p.id)).toEqual([soon.id, late.id, open.id]); expect(await store.getPreparation(late.id)).toEqual(late); expect(await store.getPreparation("nobody")).toBeNull();
  });
  it("are not taken for anything else that shares their store", async () => { await store.savePreparation(example()); expect([await store.listTests(), await store.listRuns(), await store.getProfile(), await store.listSessions()]).toEqual([[], [], null, []]); });
  it("are skipped when they are damaged", async () => {
    const p = example(); await store.savePreparation({ ...p, lines: [{ ...p.lines[0]!, chosen: "nobody" }] }); await store.savePreparation({ ...example(), version: 2 } as never); expect(await store.listPreparations()).toEqual([]);
  });
  it("go with their sounds, and no late save or clip brings them back", async () => {
    const p = example(), bytes = new ArrayBuffer(4); await store.savePreparation(p); await store.putAudio("a", p.id, bytes); await store.putAudio("b", "other", bytes);
    await store.deletePreparation(p.id); await expect(store.savePreparation(addAnswer(p, p.lines[0]!.id, { text: "Late", input: "text", helped: false }))).rejects.toThrow(); await store.putAudio("a", p.id, bytes);
    expect([await store.listPreparations(), await store.getAudio("a")]).toEqual([[], null]); expect(await store.getAudio("b")).not.toBeNull();
  });
  it("take the translations asked for in them along, and no others", async () => {
    const p = example(), kept = (id: string, owner: string) => ({ format: "ananta.translation" as const, id, owner, createdAt: "2027-01-01T00:00:00.000Z", text: "Hello", source: "live" as const }); await store.savePreparation(p); await store.saveTranslation(kept("t1", p.id)); await store.saveTranslation(kept("t2", "other"));
    await store.deletePreparation(p.id); expect([await store.getTranslation("t1"), (await store.getTranslation("t2"))?.text]).toEqual([null, "Hello"]);
  });
  it("go when everything goes", async () => { await store.savePreparation(example()); await store.deleteEverything(); expect(await store.listPreparations()).toEqual([]); });
});

const own = { who: "My manager", want: "The raise we agreed on", facts: ["Two people joined my team"], lines: ["There is no budget."] };
const make = () => newSession({ scenarioId: "own", language: "en-IN", characterId: "own-a", difficulty: "firm", voice: "stable", source: "live", own });
const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

describe("a conversation of the person's own", () => {
  it("is a normal session that carries what they told us, and its export does not", () => {
    const { session, root } = make(); expect(Session.parse(session)).toEqual(session); expect(settingsOf(session).own).toEqual(own); expect(root.character.text).toMatch(/What did you want to talk about/);
    const text = JSON.stringify(buildExport(session, [root])); expect(text).not.toContain("Two people joined"); expect(text).not.toContain("The raise we agreed on");
  });
  it("runs through the engine like every other one, and ends when all four things are covered", () => {
    const r = applyTurn(initialState("own"), turn({}, { topicsCovered: ["ask", "reason", "pushback", "next"] }), { scenarioId: "own", seed: 1, nodeId: "n", userText: "x" }); expect(r.ok && r.state.outcome).toBe("completed");
  });
  it("has no sample, and says so instead of starting one", () => { expect(plan({ scenarioId: "own", language: "en-IN" }, "fixture")).toMatchObject({ ok: false, reason: expect.stringMatching(/live model/) }); expect(plan({ scenarioId: "own", language: "ta-IN" }, "live").ok).toBe(true); });
  it("is refused when what they told us is missing, or comes with another scenario", async () => {
    const settings = settingsOf(make().session), bare: SessionSettings = { ...settings, own: undefined }, other: SessionSettings = { ...settings, scenarioId: "offer", characterId: "kavya" };
    for (const s of [bare, other]) {
      const state = initialState(s.scenarioId), extra = { history: [{ user: null, character: "x" }], state, reply: "I would like more.", nodeId: "n1" };
      const all = [await turnRoute.POST(post({ settings: s, ...extra })), await assessRoute.POST(post({ settings: s, nodeId: "n1", previousLine: "x", reply: "y" })), await assistRoute.POST(post({ settings: s, state, previousLine: "x", draft: "", explainIn: "en-IN" }))];
      expect(all.map((r) => r.status)).toEqual([400, 400, 400]);
    }
  });
});

describe("feedback without a live model", () => {
  const assess = async (reply: string, language: "en-IN" | "hi-en" = "en-IN") => AssessResponse.parse(await (await assessRoute.POST(post({ settings: { ...settingsOf(make().session), language }, nodeId: "n1", previousLine: "There is no budget.", reply }))).json()).judgements;
  const says = async (reply: string) => Object.fromEntries((await assess(reply)).filter((j) => j.status === "clear").map((j) => [j.questionId, j.answer]));
  it("notices a reason, a question and an answer that avoids both", async () => {
    expect(await says("I understand it's tight. It matters because two people joined my team. Can we fix a date today?")).toMatchObject({ why: "yes", heard: "yes", ask: "yes" });
    expect(await says("Oh. Okay.")).toMatchObject({ direct: "no", ask: "no" });
  });
  it("says nothing in a language its rules can't read", async () => expect(await assess("ठीक है। क्या हम date fix कर सकते हैं?", "hi-en")).toEqual([]));
});
