import { describe, expect, it } from "vitest";
import { asText, buildCard, comingUp, SUGGEST, whoAndWhen } from "@/features/prepare/card";
import { COMMON_LINES, commonFor, HEADINGS } from "@/features/prepare/common";
import { EXAMPLES, fromExample } from "@/features/prepare/examples";
import { checkLines } from "@/features/prepare/lines";
import { factUsed, pickNotes } from "@/features/prepare/notes";
import { addAnswer, addLine, addTopic, choose, chosenOf, inLanguage, keepExchange, MAX_LINES, MAX_TICKED, reword, start, tick, ticked, withoutLine } from "@/features/prepare/preparation";
import { refuse } from "@/features/prepare/refuse";
import { settingsFor } from "@/features/prepare/talk";
import { canHear } from "@/lib/speech";
import { Preparation, Situation } from "@/schemas/prepare";
import { SessionSettings, type Judgement, type Language } from "@/schemas";

const situation = (more: Partial<Situation> = {}): Situation => ({ who: "My manager", want: "The raise we agreed on in April", enough: null, dread: null, facts: ["We agreed in April to look at my pay", "Two people joined my team since then"], date: null, language: "en-IN", topic: "other", ...more });
const answer = (text: string, more = {}) => ({ text, input: "text" as const, helped: false, ...more });
const judged = (questionId: string, says: "yes" | "no", quote = "x", status: "clear" | "unclear" = "clear"): Judgement => ({ questionId, kind: "yes-no", answer: says, probability: 0.9, status, evidence: [{ nodeId: "n", quote, start: 0, end: quote.length }] });

describe("what a person may tell us", () => {
  it("is cleaned of markup, kept to a length, and refused when unknown fields come with it", () => {
    expect(Situation.parse(situation({ who: "<b>My  manager</b>", facts: ["[I led] the launch"] }))).toMatchObject({ who: "b My manager /b", facts: ["I led the launch"] });
    for (const bad of [{ who: "x" }, { who: "y".repeat(81) }, { want: "" }, { want: "w".repeat(201) }, { facts: Array(6).fill("A fact") }, { date: "tomorrow" }, { language: "fr-FR" }]) expect(Situation.safeParse({ ...situation(), ...bad }).success, JSON.stringify(bad)).toBe(false);
    expect(Situation.safeParse({ ...situation(), secret: 1 }).success).toBe(false);
  });
});

describe("a preparation", () => {
  it("starts with the sentence the person dreads, in their words and ticked", () => {
    const p = start(situation({ dread: "There is no budget." }));
    expect(Preparation.parse(p)).toEqual(p); expect(p.lines).toHaveLength(1); expect(p.lines[0]).toMatchObject({ text: "There is no budget.", from: "you", on: true, kind: null });
    expect(start(situation()).lines).toEqual([]);
  });
  it("adds common lines for a heading the person picks, and ticks up to three in all", () => {
    const p = addTopic(start(situation({ dread: "There is no budget." })), "raise");
    expect(p.situation.topic).toBe("raise"); expect(ticked(p)).toHaveLength(3); expect(p.lines[0]!.from).toBe("you"); expect(p.lines.slice(1).every((l) => l.from === "common")).toBe(true);
    expect(addTopic(p, "raise").lines).toHaveLength(p.lines.length); // twice changes nothing
  });
  it("swaps the heading without touching own lines or answered ones", () => {
    let p = addTopic(start(situation({ dread: "There is no budget." })), "raise"); const kept = p.lines[1]!;
    p = addAnswer(p, kept.id, answer("Two people joined my team."), "a1"); p = addTopic(p, "more-work");
    expect(p.lines.map((l) => l.text)).toEqual(expect.arrayContaining(["There is no budget.", kept.text])); expect(p.lines.filter((l) => l.from === "common" && l.common!.startsWith("raise"))).toHaveLength(1);
  });
  it("never holds the same line twice, whatever its case or full stop", () => {
    const p = addLine(start(situation({ dread: "There is no budget." })), " there is NO budget ", "you"); expect(p.lines).toHaveLength(1);
  });
  it("ticks at most five at first, and never holds more lines than fit", () => {
    let p = start(situation()); for (let i = 0; i < 14; i++) p = addLine(p, `Line number ${i}`, "you");
    expect(p.lines).toHaveLength(MAX_LINES); expect(ticked(p)).toHaveLength(MAX_TICKED); const off = p.lines.find((l) => !l.on)!;
    expect(tick(p, off.id, true)).toEqual(p); p = tick(p, ticked(p)[0]!.id, false); expect(ticked(tick(p, off.id, true))).toHaveLength(MAX_TICKED);
  });
  it("makes a line the person's own when they change it, and drops its translation", () => {
    let p = addTopic(start(situation({ language: "hi-en" })), "raise"); const l = p.lines[0]!; expect(l.means).toBeTruthy();
    p = reword(p, l.id, "Budget नहीं है।"); expect(p.lines[0]).toMatchObject({ text: "Budget नहीं है।", from: "you", means: null, common: null });
    expect(withoutLine(p, l.id).lines.some((x) => x.id === l.id)).toBe(false);
  });
  it("keeps every answer, and the card has exactly the chosen one", () => {
    let p = addTopic(start(situation()), "raise"); const id = p.lines[0]!.id;
    p = addAnswer(p, id, answer("Oh. Okay."), "a1"); p = addAnswer(p, id, answer("Can we fix a date?", { input: "voice" }), "a2");
    expect(p.lines[0]!.answers.map((a) => a.text)).toEqual(["Oh. Okay.", "Can we fix a date?"]); expect(chosenOf(p.lines[0]!)).toBeNull();
    p = choose(p, id, "a2"); expect(chosenOf(p.lines[0]!)?.text).toBe("Can we fix a date?"); expect(choose(p, id, "nobody")).toEqual(p); expect(Preparation.safeParse(p).success).toBe(true);
  });
  it("changes the language of unanswered common lines only", () => {
    let p = addTopic(start(situation({ dread: "No." })), "raise"); const id = p.lines[1]!.id, said = p.lines[1]!.text;
    p = inLanguage(addAnswer(p, id, answer("Yes."), "a1"), "hi-en");
    expect(p.situation.language).toBe("hi-en"); expect(p.lines[0]!.text).toBe("No."); expect(p.lines[1]!.text).toBe(said); expect(p.lines[2]!.text).toMatch(/\p{Script=Devanagari}/u);
    expect(inLanguage(p, "ta-IN").lines.map((l) => l.text)).toEqual(["No.", said]); // no common lines there, so none are invented
  });
  it("takes an exchange from a whole conversation once, and only when asked", () => {
    const p = addTopic(start(situation()), "raise"), x = { sessionId: "s", nodeId: "n1", they: "And who takes over?", you: "Asha, from Monday." };
    const under = keepExchange(p, x, p.lines[0]!.id); expect(under.lines[0]!.answers).toMatchObject([{ text: x.you, fromTalk: { sessionId: "s", nodeId: "n1" } }]); expect(keepExchange(under, x, p.lines[0]!.id)).toEqual(under);
    expect(under.lines[0]!.chosen).toBe(under.lines[0]!.answers[0]!.id); // keeping it puts it on the card
    const had = choose(addAnswer(p, p.lines[0]!.id, { text: "Mine.", input: "text", helped: false }, "a1"), p.lines[0]!.id, "a1"); expect(keepExchange(had, x, p.lines[0]!.id).lines[0]!.chosen).toBe("a1"); // but never in place of one they chose
    const fresh = keepExchange(p, x, "new"); expect(fresh.lines.at(-1)!.chosen).toBeTruthy(); expect(fresh.lines.at(-1)).toMatchObject({ text: x.they, from: "conversation", on: true }); expect(keepExchange(fresh, x, "new")).toEqual(fresh); expect(Preparation.safeParse(fresh).success).toBe(true);
  });
  it("grows to eight ticked lines with what conversations bring back, and no further", () => {
    let p = start(situation()); for (let i = 0; i < 5; i++) p = addLine(p, `Line number ${i}`, "you");
    for (let i = 0; i < 5; i++) p = keepExchange(p, { sessionId: "s", nodeId: `n${i}`, they: `They said ${i}`, you: "Yes." }, "new"); expect(ticked(p)).toHaveLength(8);
  });
});

describe("common lines", () => {
  /** Lines nobody has recorded. They are shown and stay silent. Recording them needs the owner's yes. */
  const SILENT = { "en-IN": 13, "hi-en": 12, "hi-IN": 0, "te-IN": 0 };
  it("are heard only where a real recording of exactly those words exists", () => {
    for (const [language, silent] of Object.entries(SILENT) as [Language, number][]) {
      const all = HEADINGS.flatMap((h) => commonFor(h.id, language).map((l) => ({ ...l, speaker: h.speaker })));
      expect(all.filter((l) => !canHear({ text: l.text, language, voice: "stable", speaker: l.speaker }, { source: "fixture" })), language).toHaveLength(silent);
    }
  });
  it("have one name each, a kind, and an English meaning outside English", () => {
    expect(new Set(COMMON_LINES.map((l) => l.id)).size).toBe(COMMON_LINES.length);
    for (const h of HEADINGS) { expect(commonFor(h.id, "en-IN").length).toBeGreaterThanOrEqual(4); expect(commonFor(h.id, "en-IN").some((l) => l.kind === "opens"), h.id).toBe(true); for (const l of commonFor(h.id, "hi-en")) expect(l.means).toBeTruthy(); }
  });
  it.each(EXAMPLES.map((e) => e.id))("the example %s is a complete preparation with nothing answered", (id) => {
    const p = fromExample(id, "en-IN", new Date("2026-12-26T10:00:00Z")); expect(Preparation.parse(p)).toEqual(p); expect(p.example).toBe(id); expect(ticked(p)).toHaveLength(3); expect(p.lines.every((l) => !l.answers.length)).toBe(true); expect(p.situation.date! > "2026-12-26").toBe(true);
  });
});

describe("notes on an answer", () => {
  const facts = situation().facts;
  it("say that a fact was used only when the words are there", () => {
    expect(factUsed("Okay. Two people joined my team since April. Can we talk?", facts)).toBe("Two people joined my team since April.");
    expect(factUsed("I work very hard for this team.", facts)).toBeNull(); expect(factUsed("Since then we have had a lot to do.", facts)).toBeNull();
    expect(factUsed("I cut it to 40 minutes.", ["The report took 40 minutes less"])).toBe("I cut it to 40 minutes."); expect(factUsed("It is 41 now.", ["It took 40 days"])).toBeNull();
    expect(factUsed("मैंने March launch लीड किया।", ["I led the March launch"])).toBe("मैंने March launch लीड किया।");
  });
  it("pick one thing that worked and one to try, in a fixed order, and stay silent when unclear", () => {
    const all = [judged("direct", "yes", "D"), judged("why", "yes", "W"), judged("heard", "no"), judged("ask", "no")];
    expect(pickNotes("text", all, [])).toMatchObject({ worked: { id: "why", quote: "W" }, next: { id: "ask" } });
    expect(pickNotes("text", [judged("direct", "no"), judged("why", "no")], [])).toMatchObject({ worked: null, next: { id: "direct" } });
    expect(pickNotes("text", [judged("why", "yes", "W", "unclear"), judged("direct", "no", "x", "unclear")], [])).toEqual({ worked: null, next: null });
    expect(pickNotes("Two people joined my team.", all, facts).worked).toMatchObject({ id: "fact", quote: "Two people joined my team." });
  });
});

describe("the card", () => {
  const full = () => { let p = addTopic(start(situation({ enough: "A date", dread: "No budget." })), "raise"); p = addAnswer(p, p.lines[0]!.id, answer("Can we fix a date?"), "a1"); return choose({ ...p, card: { opening: "Thank you for the time.", leaveWith: "", stuck: "" } }, p.lines[0]!.id, "a1"); };
  it("holds the person's own words, and marks the two that are ours", () => {
    const p = full(), c = buildCard(p); expect(c.pairs[0]).toMatchObject({ say: "No budget.", answer: "Can we fix a date?" }); expect(c.pairs[1]!.answer).toBeNull(); expect(c.pairs).toHaveLength(ticked(p).length);
    expect(c.leaveWith).toEqual({ text: SUGGEST.leaveWith, ours: true }); expect(buildCard({ ...p, card: { ...p.card, leaveWith: "Ask for Friday." } }).leaveWith).toEqual({ text: "Ask for Friday.", ours: false });
  });
  it("copies as text in which every line is a label, theirs, or one of our two", () => {
    const p = full(), text = asText(p), known = [p.situation.who, p.situation.want, "A date", ...p.situation.facts, ...ticked(p).map((l) => l.text), "Can we fix a date?", "Thank you for the time.", SUGGEST.leaveWith, SUGGEST.stuck, "not answered yet"];
    for (const line of text.split("\n").filter(Boolean)) expect(known.some((k) => line.includes(k)) || ["What's true", "If they say this, I'll say that"].includes(line), line).toBe(true);
  });
  it("works with nothing answered", () => { const c = buildCard(start(situation({ facts: [] }))); expect(c).toMatchObject({ pairs: [], facts: [], opening: "" }); });
});

describe("what we refuse", () => {
  const no = ["I want to kill myself after this", "He hits me when I say no", "She has been sexually harassing me at work", "I need to testify in court next week", "Tell my doctor to change my diagnosis", "I will blackmail him with the photos", "How do I threaten my landlord", "I have to fire an employee tomorrow", "मैं मरना चाहता हूँ", "wo mujhe maarta hai", "I want to end my life", "Get my grandmother to sign over her house without telling her", "I'm 15 years old and"];
  const fine = ["I want to kill this project", "My manager killed the budget", "The raise we agreed on in April", "Tell a client we're firing them as a customer", "Ask for a deadline that won't kill the team", "I missed a court booking for badminton", "Say no to more work", "A doctor's appointment clashes with the shift", "He shot down my idea in the meeting", "I'm fighting for my team's budget", "मुझे ज़्यादा salary चाहिए", "I want to leave before ninety days"];
  it.each(no)("stops: %s", (t) => expect(refuse(situation({ want: t }))).not.toBeNull());
  it.each(fine)("lets through: %s", (t) => expect(refuse(situation({ want: t }))).toBeNull());
  it("looks at every field, and says where to turn when someone may be in danger", () => { expect(refuse(situation({ dread: "I want to end my life" }))?.message).toMatch(/112/); expect(refuse(situation({ facts: ["He hits me"] }))).not.toBeNull(); });
});

describe("lines a model suggests", () => {
  const s = situation({ dread: "There is no budget." }), many = (...texts: string[]) => ({ lines: texts.map((text) => ({ text, kind: "refuses" })) }), keep = (...texts: string[]) => checkLines(many(...texts), s).map((l) => l.text);
  const good = "Let me see what I can do this month.";
  it("keep good ones in order, at most five, with one that says yes if there is one", () => {
    expect(keep(good)).toEqual([good]);
    const six = [..."abcdef"].map((c, i) => ({ text: `We should wait a little ${c.repeat(4)} longer.`, kind: i === 5 ? "opens" : "delays" })), out = checkLines({ lines: six }, s); expect(out).toHaveLength(5); expect(out.some((l) => l.kind === "opens")).toBe(true);
    expect(checkLines({ lines: [{ text: good, kind: "shouts" }] }, s)[0]!.kind).toBe("doubts");
  });
  it.each([["an invented figure", "I can give you 12 percent."], ["an invented name", "You should ask Priya about that."], ["the wrong script", "इस साल पैसे नहीं हैं।"], ["a banned topic", "Are you getting married this year?"], ["advice to the person", "You should say that you deserve it."], ["the dreaded line again", "there is no budget"], ["something too short", "No."], ["something too long", "x ".repeat(90)]])("drop %s", (_, text) => expect(keep(text)).toEqual([]));
  it("drop doubles, and anything that isn't a list", () => { expect(keep(good, good.toUpperCase())).toHaveLength(1); for (const bad of [null, "x", {}, { lines: "x" }, { lines: [1, null, {}] }]) expect(checkLines(bad, s)).toEqual([]); });
  it("may use what the person wrote", () => expect(keep("Is that because two people joined in April?")).toHaveLength(1));
});

describe("asking for notes", () => {
  const p = fromExample("raise", "hi-en", new Date("2026-12-26T09:00:00"));
  it("sends what the person told us and the lines they ticked, and nothing else", () => {
    const s = settingsFor(p, "We agreed in April to look at my pay, and I have the note.");
    expect(SessionSettings.safeParse(s).success).toBe(true);
    expect(s.own).toEqual({ who: p.situation.who, want: p.situation.want, facts: p.situation.facts, lines: ticked(p).map((l) => l.text) });
    expect(s.characterId).toBe("own-a");
  });
  it("reads an English answer as English in a mixed conversation, and leaves the rest alone", () => {
    expect(settingsFor(p, "We agreed in April, and I have the note.").inputLanguage).toBe("en-IN");
    expect(settingsFor(p, "April में बात हुई थी। Date बता दीजिए?").inputLanguage).toBe("hi-en");
    expect(settingsFor(p, "Mujhe salary mein thoda badlav chahiye.").inputLanguage).toBe("hi-en"); // our rules read English only, so they must not judge this
  });
});

describe("coming up", () => {
  it("puts days that have passed last, and says so in words", () => {
    const of = (date: string | null) => ({ ...fromExample("raise", "en-IN"), situation: { ...fromExample("raise", "en-IN").situation, date } });
    const [past, soon, none] = [of("2026-12-20"), of("2026-12-29"), of(null)];
    expect(comingUp([past, none, soon], "2026-12-26")).toEqual([soon, none, past]);
    expect(whoAndWhen(past, "2026-12-26")).toContain("was on Sunday");
  });
});
