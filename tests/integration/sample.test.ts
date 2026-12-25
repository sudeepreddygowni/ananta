import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/turn/route";
import { newSession } from "@/features/simulation/session";
import { ConversationNode } from "@/schemas";

/** The landing page shows this conversation. It has to be exactly what the engine says, so it is generated, never hand-edited. */
const REPLIES: [id: string, parent: string, text: string][] = [
  ["a1", "start", "I was hoping for more."],
  ["a2", "a1", "I just think I'm worth more than that."],
  ["a3", "a2", "All right. I accept."],
  ["b1", "start", "Similar roles in Pune are closer to ₹10.5 lakh. Could we look at that?"],
  ["b2", "b1", "In my last role I cut reporting time by 80%. Is there room to go further?"],
  ["b3", "b2", "Thank you for working on this with me. I accept."],
  ["c1", "start", "Can I have a day to think about it?"],
  ["c2", "c1", "Could I work from home two days a week?"],
  ["d1", "a1", "I have another offer at ₹10.2 lakh."],
  ["d2", "d1", "The market rate for this role is nearer ₹10.5 lakh."],
  ["e1", "b1", "Could we add a joining bonus instead?"],
  ["e2", "e1", "More leave would settle it. I accept."],
  ["f1", "b2", "I also have an offer from another company at ₹10.4 lakh."],
  ["f2", "f1", "That works for me. I accept."],
  ["g1", "c1", "No, thank you. I'll decline."],
  ["h1", "start", "I'd be leading a team of six. Does the offer reflect that responsibility?"],
  ["h2", "h1", "In my last role I cut release time by 40%. Could that count?"],
  ["h3", "h2", "Good. I accept."],
  ["i1", "h1", "What about more leave in the first year?"],
  ["i2", "i1", "I need to think about it over the weekend."],
];

describe("landing sample", () => {
  it("is what the engine really produces, with one sentence changed between the first two branches", async () => {
    const { session, root } = newSession({ scenarioId: "offer", language: "en-IN", characterId: "kavya", difficulty: "firm", voice: "stable" }, 20261225);
    const at = (i: number) => new Date(Date.UTC(2026, 11, 25, 10, i)).toISOString();
    const nodes: ConversationNode[] = [{ ...root, id: "start", sessionId: "sample", createdAt: at(0) }];
    for (const [i, [id, parentId, text]] of REPLIES.entries()) {
      const path: ConversationNode[] = [];
      for (let n = nodes.find((x) => x.id === parentId); n; n = nodes.find((x) => x.id === n!.parentId)) path.unshift(n);
      const settings = { scenarioId: session.scenarioId, language: session.language, characterId: session.characterId, difficulty: session.difficulty, seed: session.seed };
      const res = await POST(new Request("http://x/api/turn", { method: "POST", body: JSON.stringify({ settings, state: path.at(-1)!.state, reply: text, nodeId: id, history: path.map((n) => ({ user: n.user?.text ?? null, character: n.character.text })) }) }));
      expect(res.status).toBe(200);
      const first = nodes.find((n) => n.parentId === parentId);
      nodes.push({ id, sessionId: "sample", parentId, createdAt: at(i + 1), branch: first ? { kind: "word-fork", forkedFrom: first.id } : { kind: "main", forkedFrom: null }, user: { text, input: "text" }, speech: [], judgements: [], ...(await res.json()) });
    }
    expect(nodes.every((n) => ConversationNode.safeParse(n).success)).toBe(true);
    const offer = (id: string) => nodes.find((n) => n.id === id)!.state.offer!.currentLpa;
    expect(offer("a1")).toBe(9); expect(offer("b1")).toBeGreaterThan(9);
    await expect(JSON.stringify(nodes, null, 1) + "\n").toMatchFileSnapshot("../../src/features/landing/sample.json");
  });
});
