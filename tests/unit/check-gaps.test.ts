import { describe, expect, it } from "vitest";
import { act, isOpen, link, newCheck, sideOf } from "@/features/check/check";
import { compare } from "@/features/check/compare";
import { checkFacts, conditionsIn, placesIn, readSide, type Found } from "@/features/check/facts";
import { findFacts } from "@/features/check/find";
import type { Check, CheckLanguage, Side } from "@/schemas/check";

/** Everyday sentences written for these tests. They are not the private evaluation cards, and must never be copied from them. */
const EN = "en-IN", HI = "hi-IN", TE = "te-IN", side = (l: CheckLanguage, t: string): Side => sideOf(l, t, "text", findFacts(t, l).facts, "fixture");
/** What a model that overlooks things would hand in. */
const poor = (l: CheckLanguage, t: string, found: Found[] = []): Side => sideOf(l, t, "text", checkFacts(t, l, found).facts, "live");
const open = (a: Side, b: Side) => compare(a, b).filter(isOpen).map((x) => `${x.said?.kind ?? "extra"}:${x.verdict}`), cut = (l: CheckLanguage, t: string) => conditionsIn(t, l).map((c) => t.slice(c.start, c.end)), where = (l: CheckLanguage, t: string) => placesIn(t, l).map((c) => t.slice(c.start, c.end));

describe("conditions are parts of their own", () => {
  it.each([
    ["Lock the office only after everybody has left.", "only after everybody has left"], ["You can go home provided that the shelves are full.", "provided that the shelves are full"], ["Once the paint is dry, hang 3 pictures.", "Once the paint is dry"], ["Start the oven as soon as the dough arrives.", "as soon as the dough arrives"],
    ["Don't open the shop until the manager comes.", "until the manager comes"], ["If it rains, cover the bricks.", "If it rains"], ["Keep the lights on as long as guests are here.", "as long as guests are here"], ["I sign the list, and only then you may leave.", "I sign the list, and only then"], ["Unless I call, send 5 parcels.", "Unless I call"],
  ])("en: %s", (t, c) => expect(cut(EN, t)).toEqual([c]));
  it.each([["सबके जाने के बाद ही दफ़्तर बंद कीजिए।", "सबके जाने के बाद"], ["अगर बारिश हो, तो ईंटें ढक दीजिए।", "अगर बारिश हो"], ["रंग सूखने पर 3 तस्वीरें लगाइए।", "रंग सूखने पर"], ["जब तक मैनेजर न आए, दुकान मत खोलिए।", "जब तक मैनेजर न आए"], ["मैं सूची देख लूँ, तभी 5 पार्सल भेजिए।", "मैं सूची देख लूँ, तभी"]])("hi: %s", (t, c) => expect(cut(HI, t)).toEqual([c]));
  it.each([["అందరూ వెళ్లిన తర్వాతే ఆఫీసు మూయండి.", "అందరూ వెళ్లిన తర్వాతే"], ["వర్షం వస్తే ఇటుకలు కప్పండి.", "వర్షం వస్తే"], ["రంగు ఆరితే 3 బొమ్మలు పెట్టండి.", "రంగు ఆరితే"], ["మేనేజర్ వచ్చినప్పుడు షాపు తెరవండి.", "మేనేజర్ వచ్చినప్పుడు"]])("te: %s", (t, c) => expect(cut(TE, t)).toEqual([c]));
  it("a clock time, “once a day”, “than” and “that is” are not conditions", () => {
    for (const [l, t] of [[EN, "Finish before 4 in the afternoon."], [EN, "Water the plants once a day."], [HI, "शाम 4 बजे से पहले पूरा कीजिए।"], [TE, "సాయంత్రం 4 గంటల తర్వాత రండి."]] as const) expect(side(l, t).facts.map((f) => f.kind), t).not.toContain("condition");
    expect(cut(TE, "అంటే 5 కంటే")).toEqual([]);
  });
  const SAY = "Hand over 4 keys only after the guard signs the book.";
  it.each([[EN, "I'll hand over 4 keys."], [EN, "4 keys, yes, I'll hand them over today."]] as const)("a dropped condition never passes: %s %s", (l, t) => { expect(open(side(EN, SAY), side(l, t))).toContain("condition:missing"); expect(open(poor(EN, SAY, [{ kind: "quantity", quote: "4 keys", about: "keys" }]), poor(l, t, [{ kind: "quantity", quote: "4 keys", about: "keys" }]))).toContain("condition:missing"); });
  it.each([[HI, "गार्ड के दस्तख़त करने के बाद ही 4 चाबियाँ दीजिए।", "मैं 4 चाबियाँ दूँगा।"], [TE, "గార్డు సంతకం చేసిన తర్వాతే 4 తాళాలు ఇవ్వండి.", "నేను 4 తాళాలు ఇస్తాను."]] as const)("nor in %s", (l, say, back) => expect(open(side(l, say), side(l, back))).toContain("condition:missing"));
  it("the same words match, other words need both people, and another number differs", () => {
    expect(open(side(EN, SAY), side(EN, SAY))).toEqual([]); expect(open(side(EN, SAY), side(EN, "Once the guard has signed, I'll hand over 4 keys."))).toContain("condition:unsure"); expect(open(side(EN, SAY), side(EN, "I'll hand over 4 keys before the guard signs the book."))).toContain("condition:unsure");
    expect(open(side(EN, "Call me after 20 guests have arrived."), side(EN, "I'll call you after 30 guests have arrived."))).toContain("condition:different");
  });
  it("a condition nobody asked for is shown", () => expect(open(side(EN, "Hand over 4 keys."), side(EN, "I'll hand over 4 keys if the guard signs."))).toContain("extra:unsure"));
  it("an exception still goes no further", () => { for (const t of ["Fold 9 towels, otherwise call me.", "Fold 9 towels except the wet ones."]) expect(act(newCheck(side(EN, t), EN, null), { do: "approve" }).step, t).toBe("confirm"); });
});

describe("places and directions", () => {
  it.each([[EN, "Leave 7 parcels behind the left door.", "behind the left door"], [EN, "Hang it on the upper shelf.", "upper shelf"], [EN, "Stack them in the back verandah.", "back verandah"], [HI, "7 पार्सल बाएँ दरवाज़े के पास रखिए।", "बाएँ दरवाज़े"], [TE, "7 పార్సిళ్లు ఎడమ తలుపు దగ్గర పెట్టండి.", "ఎడమ తలుపు"]] as const)("%s %s", (l, t, p) => expect(where(l, t)).toEqual([p]));
  const pairs: [CheckLanguage, string, string][] = [
    [EN, "Leave 7 parcels at the left door.", "I'll leave 7 parcels at the right door."], [EN, "Put 7 jars on the upper shelf.", "7 jars go on the lower shelf."], [EN, "Stack 7 crates in the back verandah.", "I'll stack 7 crates in the front verandah."], [EN, "Wait with 7 bags outside the office.", "I'll wait with 7 bags inside the office."], [EN, "Park 2 vans on the north road.", "I'll park 2 vans on the south road."],
    [HI, "7 पार्सल बाएँ दरवाज़े के पास रखिए।", "मैं 7 पार्सल दाएँ दरवाज़े के पास रखूँगा।"], [HI, "7 मर्तबान ऊपर वाली शेल्फ़ पर रखिए।", "मैं 7 मर्तबान नीचे वाली शेल्फ़ पर रखूँगा।"], [TE, "7 పార్సిళ్లు ఎడమ తలుపు దగ్గర పెట్టండి.", "7 పార్సిళ్లు కుడి తలుపు దగ్గర పెడతాను."], [TE, "7 పార్సిళ్లు ఆఫీసు బయట పెట్టండి.", "7 పార్సిళ్లు ఆఫీసు లోపల పెడతాను."],
  ];
  it.each(pairs)("%s: the other side is a difference, also when a model overlooks it: %s", (l, a, b) => { expect(open(side(l, a), side(l, b))).toEqual(["place:different"]); expect(open(poor(l, a), poor(l, b)).some((x) => x.endsWith("different"))).toBe(true); });
  it.each(pairs)("%s: and the same place is none: %s", (l, a) => expect(open(side(l, a), side(l, a))).toEqual([]));
  it("two languages, one place", () => { expect(open(side(EN, "Leave 7 packets at the left door."), side(HI, "7 पैकेट बाएँ दरवाज़े पर रखूँगा।"))).toEqual([]); expect(open(side(EN, "Leave 7 packets at the left door."), side(TE, "7 ప్యాకెట్లు కుడి తలుపు దగ్గర పెడతాను."))).toEqual(["place:different"]); });
  it("“behind the counter” is not “the back counter”", () => { for (const [l, a, b] of [[EN, "Wait behind the counter.", "I'll wait at the back counter."], [HI, "काउंटर के पीछे रुकिए।", "मैं पीछे वाले काउंटर पर रुकूँगा।"], [TE, "కౌంటర్ వెనుక ఉండండి.", "వెనుక కౌంటర్ దగ్గర ఉంటాను."]] as const) expect(open(side(l, a), side(l, b)), l).toContain("place:different"); });
  it("two places that changed owners show", () => {
    const a = side(EN, "Bring 5 chairs to the hall and put 2 tables near the window."); expect(open(a, side(EN, "I'll bring 5 chairs to the hall and put 2 tables near the window."))).toEqual([]);
    expect(open(a, side(EN, "I'll bring 5 chairs near the window and put 2 tables in the hall."))).toEqual(["place:unsure", "place:unsure"]); expect(open(a, side(EN, "I'll bring 5 chairs to the hall and put 2 tables near the door."))).toEqual(["place:different"]);
  });
  it("what is counted is no place, and a side alone is one", () => { expect(where(EN, "Clean 4 windows upstairs.")).toEqual(["upstairs"]); expect(open(side(EN, "Clean 4 windows upstairs."), side(EN, "I'll clean 4 windows downstairs."))).toEqual(["place:different"]); expect(open(side(EN, "Clean 4 windows upstairs."), side(HI, "मैं ऊपर की 4 खिड़कियाँ साफ़ करूँगा।"))).toEqual([]); });
  it("“right away” and “what is left” are no places", () => { expect(where(EN, "Come right away.")).toEqual([]); expect(where(EN, "Pack what is left.")).toEqual([]); });
});

describe("words that no part covers", () => {
  it("a place nobody knows by name stays open when it changes or is gone", () => { const a = side(EN, "Take 7 crates to the depot."); expect(open(a, side(EN, "I'll take 7 crates to the canteen."))).toEqual(["words:unsure"]); expect(open(a, side(EN, "I'll take 7 crates."))).toEqual(["words:unsure"]); expect(open(a, side(EN, "7 crates to the depot."))).toEqual([]); });
  it("a day that is gone or swapped shows", () => { const a = side(EN, "Clean 6 tables tomorrow."); expect(open(a, side(EN, "I'll clean 6 tables."))).toEqual(["words:missing"]); expect(open(a, side(EN, "I'll clean 6 tables today."))).toEqual(["words:different"]); });
  it("a swapped verb shows, a left-out one doesn't", () => { const a = side(EN, "Wash 6 plates."); expect(open(a, side(EN, "I'll pack 6 plates."))).toEqual(["words:unsure"]); expect(open(a, side(EN, "6 plates."))).toEqual([]); });
  const start = (say: string) => { let c: Check = act(newCheck(side(EN, say), EN, null), { do: "approve" }); c = act(c, { do: "translated", message: { ...c.said, input: "translation" } }); return act(act(c, { do: "ready" }), { do: "putAway" }); }, back = (c: Check, t: string) => act(act(c, { do: "answer", side: side(EN, t) }), { do: "ownWords" });
  it("nobody can confirm while they are open, one person isn't enough, and both can settle them", () => {
    let c = back(start("Take 7 crates to the depot."), "I'll take 7 crates to the bus shed."); expect(c.lines.filter(isOpen).map((l) => l.id)).toEqual(["rest"]); expect(act(c, { do: "agree", who: "speaker" })).toBe(c);
    c = act(c, { do: "sameMeaning", id: "rest", who: "speaker" }); expect(c.lines.some(isOpen)).toBe(true); c = act(c, { do: "sameMeaning", id: "rest", who: "listener" }); expect(c.lines.some(isOpen)).toBe(false);
    expect(act(act(c, { do: "agree", who: "speaker" }), { do: "agree", who: "listener" }).step).toBe("agreed");
  });
  it("a second round about something else keeps them open", () => { let c = back(start("Take 7 crates to the depot."), "I'll take 9 crates to the shed."); expect(c.lines.filter(isOpen).map((l) => l.id).sort()).toEqual(["f1", "rest"]); c = act(act(act(c, { do: "clarify" }), { do: "ready" }), { do: "putAway" }); c = back(c, "7 crates to the shed."); expect(c.lines.filter(isOpen).map((l) => l.id)).toEqual(["rest"]); });
  it("a translation of words we don't know is carried on, but both people see it", () => {
    const said = side(EN, "Take 7 packets to the depot."), hi = (t: string) => poor(HI, t, [{ kind: "quantity", quote: "7 पैकेट", about: null }]), ok = link(said, hi("7 पैकेट डिपो में ले जाइए।")); expect(ok).toMatchObject({ ok: true, likely: ["rest"] });
    let c = act(newCheck(said, HI, null), { do: "approve" }); c = act(c, { do: "translated", message: hi("7 पैकेट डिपो में ले जाइए।") }); c = act(act(c, { do: "ready" }), { do: "putAway" }); c = act(act(c, { do: "answer", side: hi("7 पैकेट डिपो में ले जाऊँगा।") }), { do: "ownWords" }); expect(c.lines.filter(isOpen)).toMatchObject([{ id: "rest", why: "score" }]);
    expect(link(side(EN, "Leave 7 packets at the left door."), side(HI, "7 पैकेट दाएँ दरवाज़े पर रखिए।")).ok).toBe(false);
  });
  it("more parts than we can hold are never lost silently", () => { const t = "If A comes, call. If B comes, call. If C comes, call. If D comes, call. If E comes, call. If F comes, call. If G comes, call. If H comes, call. If I come, call.", r = readSide(side(EN, t)); expect(r.stray.some((x) => x.why === "condition")).toBe(true); });
});
