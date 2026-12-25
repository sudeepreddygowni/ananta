import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyse, reportStudy, share } from "@/features/lab/analysis";
import { answerItem, assemble, canonical, checkCorpus, clipsOf, experimental, exportRun, itemsOf, newRun, SAMPLE, sha256, stimulusId, type Item, type Made, type Spec, type StudyReply } from "@/features/lab/corpus";
import { checkFor, HEARD, INCLUSION, PAIR_SCALES, QUESTIONNAIRE, SINGLE_SCALES, WORDS_CHECK } from "@/features/lab/questionnaire";
import { AGREEMENT } from "@/features/lab/questionnaire";
import { DELIVERY_SCRIPTS, scriptById, SCRIPTS } from "@/features/lab/scripts";
import sampleBlind from "@/features/lab/corpora/sample-1.json" with { type: "json" };
import sampleKey from "@/features/lab/corpora/sample-1.key.json" with { type: "json" };
import { BlindCorpus, CorpusKey, StudyRun, type StudyAnswer } from "@/schemas/study";

const NOW = "2026-12-25T10:00:00.000Z", bytesOf = (id: string) => new TextEncoder().encode(`sound of ${id}`).buffer as ArrayBuffer;
async function made(spec: Spec) {
  const out = new Map<string, Made>();
  for (const w of clipsOf(spec)) { const b = bytesOf(w.id); out.set(w.id, { file: `/voice/${w.id}.mp3`, sha256: await sha256(b), bytes: b.byteLength, durationSec: 3, generationMs: 900 }); }
  return assemble(spec, out, NOW);
}
const about = { device: "headphones" as const, languages: ["en-IN" as const, "hi-en" as const], practise: null }, corpus = await made(experimental("exp-1"));

const marks = { natural: 4, words: 5, clarity: 4 };
/** Answers like somebody who always prefers side B, hears every delivery as warm, and pays attention. */
function reply(item: Item, over: { careless?: boolean } = {}): StudyReply {
  const common = { plays: 2, loadMs: 120 };
  if (item.kind === "check") return { ...common, chose: over.careless ? checkFor(item.check, item.language).options[0]![0] : checkFor(item.check, item.language).right } as StudyReply;
  if (item.kind === "single") return { ...common, heard: "warm", natural: 4, warmth: 5, firmness: 1 };
  const mixed = scriptById(item.scriptId)!.language === "hi-en" ? { switching: 3 } : {}, b = canonical(corpus.key.clips[item.first]!.condition) === canonical(corpus.key.sides.b);
  return { ...common, preferred: b ? "first" : "second", firstMarks: { ...marks, ...mixed }, secondMarks: { ...marks, ...mixed } };
}
function finish(o: { seed?: number; upTo?: number; careless?: boolean; synthetic?: boolean; repeat?: boolean; unasked?: boolean } = {}): StudyRun {
  let run = newRun(corpus.blind, about, { synthetic: !!o.synthetic, repeat: !!o.repeat, seed: o.seed ?? 5, agreed: !o.unasked });
  const items = itemsOf(corpus.blind, about.languages, run.seed);
  for (const i of items.slice(0, o.upTo ?? items.length)) run = answerItem(run, items, i.id, reply(i, o), NOW);
  return run;
}
const files = async (...runs: StudyRun[]) => Promise.all(runs.map(async (r, n) => ({ name: `f${n + 1}.json`, data: await exportRun(r) as unknown })));

describe("the questionnaire", () => {
  it("covers every dimension the study set out to measure, with one source for its labels", () => {
    expect(new Set([...PAIR_SCALES, ...SINGLE_SCALES].map((x) => x.measures))).toEqual(new Set(["naturalness", "pronunciation", "intelligibility", "code-switching quality", "warmth", "firmness"]));
    expect(HEARD.options.map(([id]) => id)).toEqual(["neutral", "warm", "firm", "curious", "hesitant", "unsure"]); expect(INCLUSION.length).toBeGreaterThan(3);
  });
  it("asks checks with one right answer that the clip really contains", () => {
    for (const [language, c] of Object.entries(WORDS_CHECK)) { expect(scriptById(c.scriptId)!.language).toBe(language); expect(c.options.map(([id]) => id)).toContain(c.right); expect(c.ask).not.toMatch(/prefer|like|sound/i); }
    expect(scriptById("EN-2")!.text).toContain("₹50,000"); expect(scriptById("HI-2")!.text).toContain("पचास हज़ार"); expect(scriptById("TE-2")!.text).toContain("యాభై వేలు"); expect(scriptById("MX-4")!.text).toContain("one day");
  });
});

describe("a set of clips", () => {
  it("makes each clip once, even when two parts of the study need it", () => {
    const want = clipsOf(experimental("exp-1")); expect(new Set(want.map((w) => w.id)).size).toBe(want.length); expect(want).toHaveLength(12 * 2 + 4 * 3);
  });
  it("gives a clip the same name every time, and another name in another version", () => {
    const c = SAMPLE.sides.a; expect(stimulusId("x-1", "EN-1", c)).toBe(stimulusId("x-1", "EN-1", { ...c })); expect(stimulusId("x-2", "EN-1", c)).not.toBe(stimulusId("x-1", "EN-1", c));
  });
  it("tells the listener's page nothing about which voice made a clip", () => {
    const seen = JSON.stringify(corpus.blind); expect(seen).not.toMatch(/stable|latest|speaker|condition|delivery|bulbul|intended|"[ab]"/i); expect(Object.keys(corpus.key.clips)).toHaveLength(corpus.blind.stimuli.length);
  });
  it("puts each voice in each place equally often in every language", () => {
    for (const l of ["en-IN", "hi-IN", "hi-en"]) { const ps = corpus.blind.pairs.filter((p) => scriptById(p.scriptId)!.language === l); expect(ps.filter((p) => corpus.key.clips[p.x]!.condition.voice === "stable")).toHaveLength(ps.length / 2); }
  });
  it("won't be put together with a clip missing", async () => { await expect(assemble(SAMPLE, new Map(), NOW)).rejects.toThrow(/32 of 32 clips are missing/); });
  it("notices a changed list, a changed clip, a missing clip and the wrong key", async () => {
    const { blind, key } = corpus, read = async (s: { id: string }) => bytesOf(s.id); expect(await checkCorpus(blind, key, read)).toEqual([]);
    expect(await checkCorpus({ ...blind, createdAt: "2026-12-26T10:00:00.000Z" }, key)).toEqual(["The list of clips was changed after it was made."]);
    const first = blind.stimuli[0]!.id;
    expect(await checkCorpus(blind, key, async (s) => (s.id === first ? bytesOf("other") : bytesOf(s.id)))).toEqual([`The clip ${first} was changed or damaged.`]);
    expect(await checkCorpus(blind, key, async (s) => { if (s.id === first) throw new Error("x"); return bytesOf(s.id); })).toEqual([`The clip ${first} is missing.`]);
    expect(await checkCorpus(blind, (await made(experimental("exp-2"))).key)).toContain("The key belongs to a different list.");
  });
});

describe("the published sample set", () => {
  const blind = BlindCorpus.parse(sampleBlind), key = CorpusKey.parse(sampleKey), file = (f: string) => { const b = readFileSync(`public${f}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
  it("is whole: every clip is on disk and is the one that was listed", async () => { expect(blind.stimuli).toHaveLength(SCRIPTS.length * 2); expect(blind.stimuli.every((s) => existsSync(`public${s.file}`))).toBe(true); expect(await checkCorpus(blind, key, async (s) => file(s.file))).toEqual([]); });
  it("holds only Sarvam's released voice", () => { expect(blind.kind).toBe("sample"); expect(Object.values(key.clips).every((c) => c.condition.voice === "stable" && c.by === "wording")).toBe(true); });
});

describe("the test of delivery", () => {
  const { singles } = experimental("exp-1");
  it("speaks each line in all three deliveries with one voice, so only the delivery differs", () => {
    for (const { id } of DELIVERY_SCRIPTS) { const of = singles.filter((x) => x.scriptId === id); expect(of.map((x) => x.condition.delivery)).toEqual(["neutral", "warm", "firm"]); expect(new Set(of.map((x) => `${x.condition.voice} ${x.condition.speaker}`)).size).toBe(1); }
  });
  it("uses only lines whose words suggest no delivery", () => { expect(singles).toHaveLength(12); expect(singles.every((x) => scriptById(x.scriptId)!.intended === "neutral" && x.scriptId.startsWith("D-"))).toBe(true); });
});

describe("one listener's questions", () => {
  it("are the same for the same seed, and each voice opens half the pairs in every language", () => {
    expect(itemsOf(corpus.blind, about.languages, 9)).toEqual(itemsOf(corpus.blind, about.languages, 9));
    for (const seed of [1, 2, 3, 4, 5]) for (const l of about.languages) {
      const ps = itemsOf(corpus.blind, about.languages, seed).filter((i) => i.kind === "pair" && scriptById(i.scriptId)!.language === l) as Extract<Item, { kind: "pair" }>[];
      expect(ps).toHaveLength(4); expect(ps.filter((p) => corpus.key.clips[p.first]!.condition.voice === "stable")).toHaveLength(2);
    }
  });
  it("come only in languages the listener understands, with exactly two checks", () => {
    const items = itemsOf(corpus.blind, ["hi-IN"], 3); expect(items.filter((i) => i.kind === "check").map((i) => i.id)).toEqual(["check:words", "check:reading"]);
    expect(items.every((i) => i.kind === "check" || scriptById(i.scriptId)!.language === "hi-IN")).toBe(true); expect(itemsOf(corpus.blind, ["ta-IN"], 3)).toEqual([]);
  });
  it("are answered once, in order, and a finished run never changes", () => {
    const items = itemsOf(corpus.blind, about.languages, 5), start = newRun(corpus.blind, about, { synthetic: false, repeat: false, seed: 5 }), one = answerItem(start, items, items[0]!.id, reply(items[0]!), NOW);
    expect(answerItem(one, items, items[0]!.id, reply(items[0]!), NOW)).toBe(one); expect(answerItem(one, items, items[3]!.id, reply(items[3]!), NOW)).toBe(one);
    const done = finish(); expect(done.finishedAt).toBe(NOW); expect(answerItem(done, items, items[0]!.id, reply(items[0]!), NOW)).toBe(done); expect(StudyRun.safeParse(done).success).toBe(true);
  });
  it("keep a wrong check exactly as it was given", () => { const bad = finish({ careless: true }).answers.filter((x): x is Extract<StudyAnswer, { kind: "check" }> => x.kind === "check"); expect(bad.map((x) => [x.chose, x.result])).toEqual([["15000", "failed"], ["two", "failed"]]); });
});

describe("putting listeners together", () => {
  it("turns places back into voices and counts everyone", async () => {
    const r = await analyse(await files(finish({ seed: 1 }), finish({ seed: 2 })), [corpus]);
    expect(r.leftOut).toEqual([]); expect(r.everyone.all).toEqual({ a: 0, b: 16, none: 0 }); expect(r.everyone.languages).toEqual(expect.arrayContaining([{ language: "en-IN", a: 0, b: 8, none: 0 }, { language: "hi-en", a: 0, b: 8, none: 0 }]));
    expect(r.everyone.ratings.find((x) => x.id === "switching")!.a).toEqual([0, 0, 8, 0, 0]); expect(r.everyone.ratings.find((x) => x.id === "natural")!.b).toEqual([0, 0, 0, 16, 0]);
  });
  it("sets what was intended against what was heard", async () => {
    const r = await analyse(await files(finish()), [corpus]), at = (intended: string) => r.everyone.delivery.find((d) => d.intended === intended && d.language === null)!;
    expect(at("warm").heard).toMatchObject({ warm: 2, firm: 0 }); expect(at("firm").heard).toMatchObject({ warm: 2, firm: 0 }); expect(at("firm")).toMatchObject({ by: "control", warmth: [0, 0, 0, 0, 2] });
    expect(reportStudy(r)).toMatch(/intended delivery was heard in 2 of 6 answers/);
  });
  it("keeps someone who failed a check, and shows the counts without them as well", async () => {
    const r = await analyse(await files(finish({ seed: 1 }), finish({ seed: 2, careless: true })), [corpus]);
    expect(r.everyone.listeners).toBe(2); expect(r.passedBoth.listeners).toBe(1); expect(r.leftOut).toEqual([]); expect(r.listeners[1]).toMatchObject({ passedBoth: false, checks: { words: "failed", reading: "failed" } }); expect(reportStudy(r)).toMatch(/1 of 2\./);
  });
  it("never counts a rehearsal, whatever else is right about it", async () => {
    const r = await analyse(await files(finish({ synthetic: true })), [corpus]); expect(r.everyone.listeners).toBe(0); expect(r.leftOut).toEqual([{ file: "f1.json", why: expect.stringMatching(/rehearsal/), synthetic: true }]); expect(reportStudy(r)).toMatch(/nothing to report/);
  });
  it("counts nobody without a record that they are an adult, agreed, and set the volume", async () => {
    expect(finish().agreement).toMatchObject({ version: AGREEMENT.version, adult: true, soundCheck: true }); const r = await analyse(await files(finish({ unasked: true })), [corpus]); expect(r.everyone.listeners).toBe(0); expect(r.leftOut[0]!.why).toMatch(/no record that the person agreed/);
  });
  it("says that the two sides are different speakers as well as different models", async () => {
    expect(reportStudy(await analyse(await files(finish()), [corpus]))).toMatch(/different speakers.*never the model alone/s);
    const same = structuredClone(corpus); same.key.sides.b = { ...same.key.sides.a, delivery: "warm" }; const r = await analyse(await files(finish()), [corpus]); r.sides = same.key.sides; expect(reportStudy(r)).not.toMatch(/different speakers/);
  });
  it("names the reason for every file it leaves out", async () => {
    const good = finish({ seed: 1 }), [a, twice, half, again] = await files(good, good, finish({ seed: 2, upTo: 4 }), finish({ seed: 3, repeat: true })), edited = structuredClone(a!.data) as { run: StudyRun };
    (edited.run.answers[0] as { plays: number }).plays = 99;
    const old = structuredClone(a!.data) as { run: StudyRun }; old.run.questionnaire = 1;
    const other = await made(experimental("exp-2")), stranger = { ...newRun(other.blind, about, { synthetic: false, repeat: false, agreed: true }), finishedAt: NOW };
    const list = [a!, twice!, half!, again!, { name: "edited", data: edited }, { name: "old", data: old }, { name: "junk", data: { hello: 1 } }, { name: "stranger", data: await exportRun(stranger) }], r = await analyse(list, [corpus]);
    expect(r.everyone.listeners).toBe(1);
    expect(r.leftOut.map((x) => x.why)).toEqual([/twice/, /not finished: 4 of/, /taken part before/, /changed after it was saved/, /version 1 of the questionnaire/, /not a complete study file/, /not on this machine/].map((x) => expect.stringMatching(x)));
  });
  it("notices answers that belong to other questions, even with a matching checksum", async () => {
    const run = finish(); [run.answers[0], run.answers[1]] = [run.answers[1]!, run.answers[0]!]; const r = await analyse(await files(run), [corpus]); expect(r.leftOut[0]!.why).toMatch(/don't match the questions/);
    const gap = finish(), mixed = gap.answers.find((x) => x.kind === "pair" && x.firstMarks.switching) as Extract<StudyAnswer, { kind: "pair" }>; delete mixed.firstMarks.switching; expect((await analyse(await files(gap), [corpus])).leftOut[0]!.why).toMatch(/one is missing/);
  });
  it("states its limits, shows a share only over enough answers, and claims nothing more", async () => {
    const text = reportStudy(await analyse(await files(finish()), [corpus]));
    expect(text).toMatch(/fewer than five/); expect(text).toMatch(/not independent/); expect(text).not.toMatch(/significan|%|users prefer/i); expect(text).toContain(`Questionnaire version ${QUESTIONNAIRE}`);
    expect(share(5, 10)).toBe("5 of 10"); expect(share(15, 20)).toBe("15 of 20 (0.75)");
  });
});
