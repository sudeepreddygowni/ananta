import { describe, expect, it } from "vitest";
import { act, answerView, canApprove, link, messageNow, newCheck, openLines, sideOf, type Action } from "@/features/check/check";
import { findFacts } from "@/features/check/find";
import { refused } from "@/features/check/refuse";
import { instruction, reply, SAMPLES, translateSample, type Path, type SampleId } from "@/features/check/samples";
import { Check, Side, type CheckLanguage } from "@/schemas/check";

const side = (language: CheckLanguage, text: string, input: Side["input"] = "text") => sideOf(language, text, input, findFacts(text, language).facts, "fixture");
const run = (c: Check, ...actions: Action[]) => actions.reduce((x, a) => Check.parse(act(x, a)), c);
const begin = (id: SampleId = "garment", path: Path = "number", a: CheckLanguage = "en-IN", b: CheckLanguage = "hi-IN") => newCheck(side(a, instruction(id, a), "sample"), b, { id, path });
const passed = (c: Check) => run(c, { do: "approve" }, { do: "translated", message: side(c.listener, translateSample(c.said.text, c.speaker, c.listener)!, "translation") });
const answered = (c: Check, text: string) => run(c, { do: "ready" }, { do: "putAway" }, { do: "answer", side: side(c.listener, text) }, { do: "ownWords" });
const both: Action[] = [{ do: "agree", who: "speaker" }, { do: "agree", who: "listener" }];
const back = (c: Check) => reply(c.sample!, c.message!.text, c.listener, c.round);

describe("one check from beginning to end", () => {
  it("shows one different size, asks about only that, and confirms when both agree", () => {
    let c = passed(begin()); expect(c.step).toBe("handover"); c = answered(c, back(c));
    expect(openLines(c).map((l) => [l.said?.quote, l.heard?.quote, l.verdict])).toEqual([["size 38", "साइज़ 36", "different"]]); expect(run(c, ...both).step).toBe("result");
    c = run(c, { do: "clarify" }); expect(c).toMatchObject({ step: "handover", round: 2, asked: [openLines(c)[0]!.id] }); expect(messageNow(c)).toContain("38"); expect(messageNow(c)).not.toContain("लाल");
    c = answered(c, back(c)); expect(openLines(c)).toEqual([]); expect(c.lines.filter((l) => l.cleared).map((l) => l.said?.kind)).toEqual(["size"]);
    c = run(c, both[0]!); expect(c).toMatchObject({ step: "result", agreed: { speaker: true, listener: false } }); expect(run(c, both[0]!).step).toBe("result"); expect(run(c, both[1]!).step).toBe("agreed");
  });
  it("goes straight on when everything matches", () => { const c = passed(begin("kitchen", "match", "te-IN", "en-IN")); expect(run(answered(c, back(c)), ...both).step).toBe("agreed"); });
  it("ends without a confirmation when parts stay open after the last round", () => {
    let c = passed(begin("garment", "open")); for (let round = 1; round <= 3; round++) { c = answered(c, back(c)); expect(c.round).toBe(round); expect(openLines(c).length).toBeGreaterThan(0); if (round < 3) c = run(c, { do: "clarify" }); }
    expect(act(c, { do: "clarify" })).toBe(c); expect(run(c, ...both).step).toBe("result"); expect(run(c, { do: "leaveOpen" }).step).toBe("open");
  });
  it("starts from people's own words", () => { const c = newCheck(side("en-IN", "Pack 12 lanterns before 5 in the evening"), "en-IN", null); expect(run(answered(run(c, { do: "approve" }, { do: "translated", message: c.said }), "12 lanterns, before 5 in the evening"), ...both).step).toBe("agreed"); });
});

describe("nothing can be confirmed around the rules", () => {
  const all: Action[] = [{ do: "approve" }, { do: "ready" }, { do: "putAway" }, { do: "hearAgain" }, { do: "redo" }, { do: "ownWords" }, { do: "notSure" }, { do: "clarify" }, { do: "fixAnswer" }, ...both, { do: "disagree" }, { do: "leaveOpen" }, { do: "stop" }, { do: "goBack" }, { do: "sameMeaning", id: "f1", who: "speaker" }, { do: "sameMeaning", id: "f1", who: "listener" }, { do: "sameMeaning", id: "f3", who: "speaker" }, { do: "sameMeaning", id: "f3", who: "listener" }];
  it("no order of 60 taps confirms a wrong answer", () => {
    const start = passed(begin()), answer: Action = { do: "answer", side: side("hi-IN", back(start)) }; let seed = 7; const next = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; }; let results = 0;
    for (let game = 0; game < 300; game++) { let c = start; for (let i = 0; i < 60; i++) { c = act(c, next(4) ? all[next(all.length)]! : answer); if (c.step === "result") results++; if (c.step === "agreed") throw new Error(`Confirmed in game ${game}`); } Check.parse(c); }
    expect(results).toBeGreaterThan(200);
  });
  it("the saved record itself refuses a confirmation with an open part", () => { const c = passed(begin()), r = answered(c, back(c)); expect(Check.safeParse({ ...r, step: "agreed", agreed: { speaker: true, listener: true } }).success).toBe(false); const good = passed(begin("garment", "match")), g = answered(good, back(good)); expect(Check.safeParse({ ...g, step: "agreed", agreed: { speaker: true, listener: false } }).success).toBe(false); });
  it("a changed translation is not passed on", () => {
    const c = run(begin(), { do: "approve" }), wrong = instruction("garment", "hi-IN", [40, 83, 4]); expect(act(c, { do: "translated", message: side("hi-IN", wrong, "translation") })).toBe(c);
    for (const text of ["नीले कपड़े से साइज़ 38 की 40 कमीज़ें काटिए। शाम 4 बजे से पहले पूरा कीजिए।", "नीले कपड़े से साइज़ 38 की 40 कमीज़ें काटिए। शाम 4 बजे से पहले पूरा कीजिए। लाल रोल इस्तेमाल कीजिए।", ""]) expect(link(c.said, side("hi-IN", text)).ok, text).toBe(false);
  });
  it("an unclear instruction can't be approved", () => { for (const t of ["Cut 40 shirts, size 38, bring 7", "Please hurry", "Cut about 40 shirts", "Finish before 4", "Cut 40 shirts in size 36, no, 38", "Don't forget to use the red roll", "If it rains, bring 5 chairs"]) { const s = side("en-IN", t); expect(canApprove(s), t).toBe(false); const c = newCheck(s, "hi-IN", null); expect(act(c, { do: "approve" })).toBe(c); } });
  it("a later answer opens a part again when it says something else about it", () => { let c = passed(begin()); c = run(answered(c, back(c)), { do: "clarify" }); c = answered(c, "साइज़ 38 में 30 कमीज़ें काटनी हैं।"); expect(openLines(c).map((l) => l.said?.kind)).toEqual(["quantity"]); });
  it("other words than the ones they agreed to are not compared", () => { const c = run(passed(begin()), { do: "ready" }, { do: "putAway" }, { do: "answer", side: { ...side("hi-IN", "साइज़ 36"), facts: [] } }); expect(act(c, { do: "ownWords", side: side("hi-IN", "साइज़ 38") })).toBe(c); expect(run(c, { do: "ownWords", side: side("hi-IN", "साइज़ 36") }).lines.find((l) => l.said?.kind === "size")?.verdict).toBe("different"); });
  it("a corrected instruction starts over, and keeps nothing that was agreed or answered", () => { const m = passed(begin("garment", "match")), c = run(answered(m, back(m)), both[0]!), said = side("en-IN", "Cut 50 shirts"), n = run(c, { do: "restate", said, sample: null }); expect(n).toMatchObject({ id: c.id, createdAt: c.createdAt, step: "confirm", said, message: null, heard: [], lines: [], round: 1, sample: null, agreed: { speaker: false, listener: false } }); const done = run(c, both[1]!); expect(act(done, { do: "restate", said, sample: null })).toBe(done); });
  it("agreeing is undone by going back to the answer", () => { const m = passed(begin("garment", "match")), c = run(answered(m, back(m)), both[0]!, { do: "fixAnswer" }); expect(c).toMatchObject({ step: "answer", agreed: { speaker: false, listener: false } }); });
});

describe("words that only may mean the same", () => {
  const said = side("en-IN", "Pack 12 lanterns"), message = side("hi-IN", "12 लालटेन पैक कीजिए"), id = said.facts[0]!.id, at = (p: number) => link(said, message, { [id]: p });
  it("a translation passes on a high probability, and is marked", () => { expect(at(0.95)).toMatchObject({ ok: true, likely: [id] }); expect(at(0.5).ok).toBe(false); expect(link(said, message).ok).toBe(false); });
  it("both people have to say that it means the same", () => {
    let c = run(newCheck(said, "hi-IN", null), { do: "approve" }, { do: "translated", message, scores: { [id]: 0.95 } }); c = answered(c, "12 लालटेन पैक करनी हैं"); expect(openLines(c)).toMatchObject([{ why: "score" }]);
    c = run(c, { do: "sameMeaning", id, who: "speaker" }, { do: "sameMeaning", id, who: "speaker" }); expect(openLines(c)).toHaveLength(1); c = run(c, { do: "sameMeaning", id, who: "listener" }); expect(openLines(c)).toEqual([]); expect(run(c, ...both).step).toBe("agreed");
  });
  it("nobody can say so about a number", () => { let c = run(newCheck(said, "hi-IN", null), { do: "approve" }, { do: "translated", message, scores: { [id]: 0.95 } }); c = answered(c, "13 लालटेन पैक करनी हैं"); const d = run(c, { do: "sameMeaning", id, who: "speaker" }, { do: "sameMeaning", id, who: "listener" }); expect(openLines(d)).toMatchObject([{ verdict: "different" }]); });
});

describe("the person who answers", () => {
  it("is never shown what is expected, in any sample, pair or round", () => {
    for (const id of Object.keys(SAMPLES) as SampleId[]) for (const a of ["en-IN", "hi-IN", "te-IN"] as const) for (const b of ["en-IN", "hi-IN", "te-IN"] as const) for (const path of ["number", "open"] as const) {
      let c = passed(begin(id, path, a, b)); expect(Object.keys(answerView(c)).sort()).toEqual(["asks", "draft", "language", "round", "sample"]); expect(answerView(c).asks).toBeNull();
      c = run(answered(c, back(c)), { do: "clarify" }); const view = answerView(c), shown = JSON.stringify(view.asks!.map((x) => ({ ...x, own: null }))); expect(shown).not.toMatch(/\d/); expect(view.asks!.length).toBeGreaterThan(0); expect(shown).not.toMatch(/blue|red|नील|लाल|నీలం|ఎర్ర/);
    }
  });
  it("can say they aren't sure, and that part is asked again", () => { let c = run(passed(begin()), { do: "ready" }, { do: "putAway" }, { do: "notSure" }); expect(openLines(c)).toHaveLength(5); expect(openLines(c).every((l) => l.why === "help")).toBe(true); c = run(c, { do: "clarify" }); expect(c.round).toBe(2); });
  it("can stop at any step, and nothing is confirmed", () => { let c = begin(); const steps: Action[] = [{ do: "approve" }, { do: "translated", message: side("hi-IN", instruction("garment", "hi-IN")) }, { do: "ready" }, { do: "putAway" }, { do: "answer", side: side("hi-IN", "साइज़ 36") }, { do: "ownWords" }]; for (const s of [null, ...steps]) { if (s) c = run(c, s); const x = run(c, { do: "stop" }); expect(x).toMatchObject({ step: "stopped", from: c.step }); expect(run(x, { do: "goBack" }).step).toBe(c.step); } });
});

it("refuses work that can hurt somebody, in three languages, and no everyday work", () => {
  for (const t of ["Take one tablet after food", "Mix 5 litres of acid", "Fix the live wire", "Climb the scaffolding", "Give the patient 5 mg", "दो गोली खाना", "बिजली का तार जोड़िए", "तेज़ाब मिलाइए", "मचान पर चढ़िए", "రెండు మాత్రలు వేసుకోండి", "కరెంటు పని చేయండి", "యాసిడ్ కలపండి", "నిచ్చెన ఎక్కండి"]) expect(refused(t), t).toBe(true);
  for (const id of Object.keys(SAMPLES) as SampleId[]) for (const l of ["en-IN", "hi-IN", "te-IN"] as const) expect(refused(instruction(id, l))).toBe(false);
  for (const t of ["Bring 5 chairs to room 2", "दाल ले जाइए", "కూరగాయలు కోయండి", "Pack 12 lanterns", "Roll up the cloth"]) expect(refused(t), t).toBe(false);
});
