import { it, expect, describe } from "vitest";
import { act, newCheck, sideOf, openLines, type Action } from "@/features/check/check";
import { findFacts } from "@/features/check/find";
import { Check, type CheckLanguage, type Side } from "@/schemas/check";

const en = "en-IN", hi = "hi-IN", te = "te-IN";
const read = (text: string, lang: CheckLanguage) => sideOf(lang, text, "text", findFacts(text, lang).facts, "fixture");
const run = (c: Check, ...actions: Action[]) => actions.reduce((s, a) => Check.parse(act(s, a)), c);
function start(text: string, lang: CheckLanguage = en, message = read(text, lang)) {
  return run(newCheck(read(text, lang), message.language, null), { do: "approve" }, { do: "translated", message });
}
function answer(c: Check, text: string, parsed: Side = read(text, c.listener)) {
  const ready = run(c, { do: "ready" }, { do: "putAway" });
  expect(ready.step).toBe("answer");
  return run(ready, { do: "answer", side: { ...parsed, facts: [] } }, { do: "ownWords", side: parsed });
}
const clarify = (c: Check) => run(c, { do: "clarify" });
const yes: Action[] = [{ do: "agree", who: "speaker" }, { do: "agree", who: "listener" }];
function blocked(c: Check) {
  expect(c.step).toBe("result");
  expect(openLines(c).length).toBeGreaterThan(0);
  expect(run(c, ...yes).step).toBe("result");
  expect(Check.safeParse({ ...c, step: "agreed", agreed: { speaker: true, listener: true } }).success).toBe(false);
}
function accepted(c: Check) {
  expect(openLines(c)).toEqual([]);
  expect(run(c, yes[0]!, yes[0]!).step).toBe("result");
  expect(run(c, ...yes).step).toBe("agreed");
}

describe("item and size stay together", () => {
  const cases = [
    [en, "Pack shirts size 32 and trousers size 44.", "Size 44 pants and size 32 shirts.", "Shirts size 44 and trousers size 32."],
    [hi, "शर्ट साइज़ 32 और पैंट साइज़ 44", "पैंट साइज 44 और कमीज़ साइज 32", "शर्ट साइज़ 44 और पैंट साइज़ 32"],
    [te, "చొక్కాలు సైజు 32 మరియు ప్యాంట్ సైజు 44", "ప్యాంట్ సైజు 44 మరియు చొక్కాలు సైజు 32", "చొక్కాలు సైజు 44 మరియు ప్యాంట్ సైజు 32"],
  ] as const;
  for (const [lang, instruction, right, wrong] of cases) {
    it(lang + " reordered synonyms", () => accepted(answer(start(instruction, lang), right)));
    it(lang + " exchanged", () => blocked(answer(start(instruction, lang), wrong)));
  }
  it("will not approve an old unversioned result", () => {
    const result = answer(start("Size 37"), "Size 37");
    expect(run({ ...result, engine: undefined }, ...yes).step).toBe("result");
  });
  it("checks the translation before delivery", () => {
    expect(start(cases[0][1], en, read(cases[1][3], hi)).step).toBe("translate");
    expect(start(cases[0][1], en, read(cases[1][2], hi)).step).toBe("handover");
  });
  it("cannot silently exchange a single stated size between two garments", () =>
    blocked(answer(start("Shirts size 32 and trousers"), "Shirts and trousers size 32")));
  it("accepts two equal sizes attached to distinct garments", () =>
    accepted(answer(start("Shirts size 34 and trousers size 34"), "Pants size 34 and shirts size 34")));
  it.each(["Size 32 and size 44", "Size 32 shirts and the other size 44", "Shirts size 32 and shirts size 44"])("ambiguous %s", t =>
    blocked(answer(start(cases[0][1]), t)));
  it("ambiguous instruction cannot pass translation", () => expect(start("Size 31 and size 47").step).toBe("translate"));
});

describe("correction evidence", () => {
  const extra = () => answer(start("Pack 7 shirts."), "Pack 7 shirts and 3 bags.");
  it.each(["Okay", "I am unsure", "7 shirts", "Bring 8 plates", "Only 8 shirts"])("retains an addition after %s", t => {
    const c = answer(clarify(extra()), t);
    blocked(c);
    expect(openLines(c).some(l => l.heard?.quote === "3 bags")).toBe(true);
  });
  it("retains additions after the unsure button and silence", () => {
    const c = run(clarify(extra()), { do: "ready" }, { do: "putAway" }, { do: "answer", side: read("", en) }, { do: "notSure" });
    blocked(c);
    expect(openLines(c)[0]?.heard?.quote).toBe("3 bags");
  });
  it("keeps multiple additions and new contradictions", () => {
    const c = answer(clarify(answer(start("Pack 7 shirts."), "7 shirts and 3 bags and 9 buttons")), "8 shirts and 9 buttons");
    blocked(c);
    expect(openLines(c).map(l => l.heard?.quote).sort()).toEqual(["3 bags","8 shirts","9 buttons"]);
  });
  it("allows a full explicit replacement", () => accepted(answer(clarify(extra()), "Only 7 shirts.")));
  it("allows a full corrected transcript but not an acknowledgement", () => {
    const edit = run(extra(), { do: "fixAnswer" });
    blocked(answer(edit, "Okay"));
    accepted(answer(edit, "Pack 7 shirts."));
  });
});

describe("affirmative numeric replies only", () => {
  for (const [lang, target, wrong, bad] of [
    [en, "Size 32", "Size 41", ["Not 32", "not not 32", "32?", "32 or", "maybe 32", "32 not shirts", "32 not kg", "32, sorry 43", "size 32?", "size 32 or 32", "32 or 44"]],
    [hi, "साइज़ 32", "साइज़ 41", ["32 नहीं", "नहीं 32", "शायद 32", "32 या 41"]],
    [te, "సైజు 32", "సైజు 41", ["32 కాదు", "కాదు 32", "బహుశా 32", "32 లేదా 41"]],
  ] as const) {
    const question = () => clarify(answer(start(target, lang), wrong));
    for (const t of bad) it(t, () => blocked(answer(question(), t)));
    it(lang + " clear reply", () => accepted(answer(question(), "32.")));
    it(lang + " omitted extraction cannot hide negation", () => blocked(answer(question(), bad[0], { ...read(bad[0], lang), facts: [] })));
  }
});

it("partial correction cannot lose a listener-only fact in a later round", () => {
  const first = answer(start("Pack 7 shirts."), "Pack 9 shirts and 3 bags.");
  const second = answer(clarify(first), "7 shirts");
  blocked(second);
  expect(openLines(second).some(l => l.heard?.quote === "3 bags")).toBe(true);
  accepted(answer(clarify(second), "Only 7 shirts."));
});
it("an affirmative size cannot clear a denial of a unit or garment", () => {
  for (const reply of ["Size 32, not shirts", "Size 32, not inches", "Size 32, no, size 41"]) {
    const c = clarify(answer(start("Shirts size 32"), "Shirts size 41"));
    blocked(answer(c, reply));
  }
});
it("reordered repeated garments with distinct colours retain the right sizes", () => {
  const c = start("Red shirts size 31 and blue shirts size 43");
  accepted(answer(c, "Blue shirts size 43 and red shirts size 31"));
  blocked(answer(c, "Red shirts size 43 and blue shirts size 31"));
});
