import { describe, expect, it } from "vitest";
import { fromExample } from "@/features/prepare/examples";
import { factToUse, pickNotes } from "@/features/prepare/notes";
import { checkLines } from "@/features/prepare/lines";
import { addAnswer, addLine, addSuggested, choose, inLanguage, keepExchange, tick, ticked } from "@/features/prepare/preparation";
import { closestLine, exchangesOf, languageOf, settingsFor, startTalk } from "@/features/prepare/talk";
import { tell } from "@/features/prepare/tell";
import { nameOf, titleOf } from "@/features/scenarios/data";
import { newSession } from "@/features/simulation/session";
import { Session, type ConversationNode, type Judgement } from "@/schemas";
import { Preparation } from "@/schemas/prepare";

const raise = () => fromExample("raise", "en-IN"), NEW = [{ text: "The budget is closed for this year.", kind: "refuses" as const }, { text: "Why now?", kind: "doubts" as const }, { text: "What number would settle this?", kind: "opens" as const }];
const at = (p: Preparation, i: number) => p.lines[i]!, texts = (p: Preparation) => p.lines.map((l) => l.text);

describe("suggested lines", () => {
  it("come after the person's own and before the common ones, and three are ticked", () => {
    const p = addSuggested(addLine(raise(), "You always ask at the wrong time.", "you"), NEW);
    expect(p.lines.slice(0, 4).map((l) => l.from)).toEqual(["you", "suggested", "suggested", "suggested"]); expect(p.lines.slice(4).every((l) => l.from === "common" && !l.on)).toBe(true);
    expect(ticked(p).map((l) => l.text)).toEqual(["You always ask at the wrong time.", NEW[0]!.text, NEW[1]!.text]); expect(Preparation.safeParse(p).success).toBe(true);
  });
  it("never take the place of a line somebody answered, or of one they wrote", () => {
    const start = raise(), a = addAnswer(start, at(start, 1).id, { text: "Because.", input: "text", helped: false }), p = addSuggested(a, NEW), kept = p.lines.find((l) => l.id === at(start, 1).id)!; expect(kept).toMatchObject({ on: true, answers: [{ text: "Because." }] });
  });
  it("replace the last suggestions nobody ticked or answered, and never repeat a line", () => {
    const one = addSuggested(raise(), NEW), two = addSuggested(tick(one, at(one, 2).id, false), [NEW[0]!, { text: "Who else have you told?", kind: "presses" }]);
    expect(texts(two).filter((t) => t === NEW[0]!.text)).toHaveLength(1); expect(texts(two)).toContain("Who else have you told?"); expect(texts(two)).not.toContain(NEW[2]!.text);
  });
  it("go when they speak another language, unless somebody answered one", () => {
    const one = addSuggested(raise(), NEW), p = inLanguage(addAnswer(one, at(one, 0).id, { text: "In May.", input: "text", helped: false }), "hi-en"); expect(p.lines.filter((l) => l.from === "suggested").map((l) => l.text)).toEqual([NEW[0]!.text]);
  });
  it("fit: twelve lines are the most, and common ones make room", () => {
    let p = raise(); for (let i = 0; i < 12; i++) p = addLine(p, `My own line number ${"abcdefghijkl"[i]}`, "you"); expect(addSuggested(p, NEW).lines.length).toBeLessThanOrEqual(12);
    const q = addSuggested(p, NEW); expect(q.lines.filter((l) => l.from === "you")).toHaveLength(p.lines.filter((l) => l.from === "you").length);
  });
});

describe("the language of an answer", () => {
  it.each([["We agreed on this in April.", "hi-IN", "en-IN"], ["हमने April में बात की थी।", "hi-en", "hi-en"], ["హలో, ఏప్రిల్‌లో మాట్లాడుకున్నాం.", "en-IN", "te-IN"], ["ஏப்ரலில் பேசினோம்.", "en-IN", "ta-IN"], ["हमने अप्रैल में बात की थी।", "en-IN", "hi-IN"], ["हमने अप्रैल में बात की थी।", "mr-IN", "mr-IN"], ["haan theek hai", "hi-en", "hi-en"], ["12", "te-IN", "te-IN"]] as const)("%s, when they speak %s, is %s", (text, theirs, is) => expect(languageOf(text, theirs)).toBe(is));
  it("goes to the judge, so it isn't read as another one", () => { const p = raise(); expect(settingsFor(p, "ఏప్రిల్‌లో మాట్లాడుకున్నాం.").inputLanguage).toBe("te-IN"); });
});

const no = (questionId: string): Judgement => ({ questionId, kind: "yes-no", answer: "no", probability: 0.95, status: "clear", evidence: [{ nodeId: "n", quote: "No.", start: 0, end: 3 }] });
describe("a note that knows their situation", () => {
  const facts = ["We agreed in April to look at my pay", "I led the March launch"];
  it("offers one of their own facts when a reason is missing, word for word", () => expect(pickNotes("No.", [no("why")], facts).next).toMatchObject({ id: "why", fact: facts[0] }));
  it("offers the fact that fits the line, and one they haven't used", () => { expect(factToUse("What did you lead?", "I led the March launch, and more.", facts)).toBe(facts[0]); expect(factToUse("Tell me about the launch in March.", "No.", facts)).toBe(facts[1]); expect(factToUse("Why?", "No.", [])).toBeNull(); });
  it("offers none with other advice", () => expect(pickNotes("No.", [no("direct")], facts).next).toMatchObject({ id: "direct", fact: null }));
});

describe("a whole conversation about their own situation", () => {
  const p = () => { const x = raise(); return choose(addAnswer(x, at(x, 0).id, { text: "Yes.", input: "text", helped: false }, "a1"), at(x, 0).id, "a1"); };
  it("starts live, with a copy of what they told us", () => { const q = p(), { session } = startTalk(q); expect(Session.safeParse(session).success).toBe(true); expect(session).toMatchObject({ scenarioId: "own", source: "live", voice: "stable", own: { who: q.situation.who, want: q.situation.want, facts: q.situation.facts, lines: ticked(q).map((l) => l.text) } }); });
  it("calls the other person what they called them, and never by a made-up name", () => {
    const { session } = startTalk(p()); expect(titleOf(session)).toBe("Your own conversation"); expect(nameOf(session)).toEqual({ name: "your manager", first: "Your manager", role: "a made-up character" });
    const offer = newSession({ scenarioId: "offer", language: "en-IN", characterId: "kavya", difficulty: "firm", voice: "stable" }).session; expect(nameOf(offer)).toMatchObject({ name: "Kavya Menon", first: "Kavya" }); expect(titleOf(offer)).toBe("Salary offer");
    expect(nameOf({ ...session, own: { ...session.own!, who: "मेरे manager" } }).first).toBe("मेरे manager"); expect(nameOf({ ...session, own: { ...session.own!, who: "HR" } })).toMatchObject({ name: "HR", first: "HR" });
  });
});

describe("bringing an exchange back", () => {
  const { session, root } = startTalk(raise()), say = (id: string, parentId: string, you: string, they: string, judgements: Judgement[] = []): ConversationNode => ({ ...root, id, parentId, user: { text: you, input: "voice" }, character: { text: they, delivery: "neutral" }, judgements, source: "live" });
  const nodes = [root, say("n1", root.id, "I'd like my raise.", "There is no more room on the salary, I'm afraid."), say("n2", "n1", "What about a date?", "Fine. In May."), say("n3", "n1", "Oh.", "Good.")], talk = { session: { ...session, currentNodeId: "n2" }, nodes };
  it("lists what was said on the path they ended on, in order", () => expect(exchangesOf(talk).map((x) => [x.they, x.you])).toEqual([[root.character.text, "I'd like my raise."], ["There is no more room on the salary, I'm afraid.", "What about a date?"]]));
  it("finds the line it is about, and none when it is about something else", () => { const p = raise(); expect(closestLine("I've gone as far as I can on the salary.", ticked(p))?.id).toBe(at(p, 0).id); expect(closestLine("Lovely weather.", ticked(p))).toBeNull(); });
  it("keeps the words, how they were given, and the notes that were already paid for", () => {
    const p = raise(), x = { ...exchangesOf({ ...talk, nodes: [...nodes.slice(0, 2), { ...nodes[2]!, judgements: [no("why")] }] })[1]! }, q = keepExchange(p, x, at(p, 0).id);
    expect(at(q, 0).answers).toMatchObject([{ text: "What about a date?", input: "voice", helped: false, checked: "done", source: "live", judgements: [{ questionId: "why" }], fromTalk: { sessionId: session.id, nodeId: "n2" } }]); expect(keepExchange(q, x, at(p, 0).id)).toBe(q); expect(Preparation.safeParse(q).success).toBe(true);
  });
  it("shortens a long line at a sentence, so it can be kept", () => {
    const long = `${"We have talked about this many times before and nothing has changed. ".repeat(4)}So what do you want?`, p = keepExchange(raise(), { sessionId: "s", nodeId: "n", they: long, you: "A date." }, "new"), kept = p.lines.at(-1)!;
    expect(kept.text.length).toBeLessThanOrEqual(200); expect(long.endsWith(kept.text)).toBe(true); expect(kept.text).toMatch(/^We have.*So what do you want\?$/); expect(Preparation.safeParse(p).success).toBe(true);
  });
});

describe("what the page says when a live step fails", () => {
  it.each(["unauthorised", "budget", "live_off", "rate_limited", "timeout", "model_invalid", "refused", "provider_down", "no_credits", "duplicate", "busy", "offline", "bad_input", "too_large", "forbidden", "unsupported_language"] as const)("has its own words for %s", (code) => { const t = tell({ code, message: "x" }, "lines"); expect(t).toMatch(/\.$/); expect(t).not.toMatch(/character|voice service|Live voices|—/); });
  it("says what is safe, and what still works", () => { expect(tell({ code: "budget", message: "" }, "speak")).toMatch(/type/i); expect(tell({ code: "timeout", message: "" }, "lines")).toMatch(/your own/i); });
});

describe("a suggested line that came back untidy", () => {
  it("loses the quotes and commas a model left around it, and keeps its own punctuation", () => {
    const at = { ...raise().situation, facts: [], dread: null };
    expect(checkLines({ lines: [{ text: "Are you ready to pay extra?\",", kind: "doubts" }, { text: "“What would settle this today?”", kind: "opens" }, { text: "I can't take “higher” to anyone.", kind: "refuses" }, { text: "Nobody here calls that “urgent”", kind: "doubts" }] }, at).map((l) => l.text)).toEqual(["Are you ready to pay extra?", "What would settle this today?", "I can't take “higher” to anyone.", "Nobody here calls that “urgent”"]);
  });
});
