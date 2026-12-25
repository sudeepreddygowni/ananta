import { describe, expect, it } from "vitest";
import { answersCsv, answerTrial, newTest, ratingsOf, summarise, testExport, trialsOf } from "@/features/lab/blind";
import { SCRIPTS } from "@/features/lab/scripts";
import { ListeningTest, type Condition } from "@/schemas";
import { encodeWav, matchLoudness, parseWav } from "@/lib/wav";

const a: Condition = { voice: "stable", delivery: "neutral", settings: {} }, b: Condition = { voice: "latest", delivery: "neutral", settings: {} };
const ids = SCRIPTS.slice(0, 8).map((s) => s.id);
const reply = { preferred: "first", clarityFirst: 5, claritySecond: 2, replays: 1 } as const;

describe("blind test (L1)", () => {
  it("gives the same order for the same seed, and a different one for another", () => {
    expect(trialsOf(newTest(ids, a, b, 7))).toEqual(trialsOf(newTest(ids, a, b, 7)));
    expect(trialsOf(newTest(ids, a, b, 7))).not.toEqual(trialsOf(newTest(ids, a, b, 8)));
  });
  it("plays each script once and puts each voice first equally often", () => {
    for (let seed = 0; seed < 30; seed++) {
      const t = trialsOf(newTest(ids, a, b, seed));
      expect(t.map((x) => x.scriptId).sort()).toEqual([...ids].sort());
      expect(t.filter((x) => x.firstIs === "a")).toHaveLength(4);
    }
  });
  it("differs in who goes first when there is an odd script out, instead of always favouring A", () => {
    expect(new Set(Array.from({ length: 20 }, (_, seed) => trialsOf(newTest(ids.slice(0, 1), a, b, seed))[0]!.firstIs)).size).toBe(2);
  });
  it("turns first and second back into A and B", () => {
    let t = newTest(ids, a, b, 3);
    for (const x of trialsOf(t)) t = answerTrial(t, x.trial, { ...reply, preferred: x.firstIs === "b" ? "first" : "second", clarityFirst: x.firstIs === "b" ? 5 : 2, claritySecond: x.firstIs === "b" ? 2 : 5 });
    const r = summarise(t);
    expect([r.a, r.none, r.b]).toEqual([0, 0, 8]);
    expect(r.clarityB).toEqual([0, 0, 0, 0, 8]); expect(r.clarityA).toEqual([0, 8, 0, 0, 0]);
    expect(t.completedAt).not.toBeNull();
    expect(ListeningTest.safeParse(t).success).toBe(true);
  });
  it("records an answer once, and ignores a second click", () => {
    const one = answerTrial(newTest(ids, a, b, 3), 0, reply), two = answerTrial(one, 0, { ...reply, preferred: "none" });
    expect(two).toBe(one); expect(one.answers).toHaveLength(1); expect(one.completedAt).toBeNull();
  });
  it("exports one CSV row per answer, says the voices were prerecorded, and defuses spreadsheet formulas", () => {
    const t = answerTrial(newTest(ids, a, b, 3), 0, reply);
    const rows = answersCsv(t).trim().split("\r\n");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toBe("test,listener,trial,script,first,preferred,clarity_a,clarity_b,natural_a,natural_b,words_a,words_b,expressive_a,expressive_b,heard_a,heard_b,comment,replays,answered_at,source");
    expect(rows[1]).toContain(",recorded");
    expect(answersCsv({ ...t, listenerId: "=1+1" })).toContain("'=1+1");
    expect(testExport(t)).toMatchObject({ format: "ananta.listening-test", version: 1, notice: expect.stringContaining("not a finding") });
  });
});

describe("scripts", () => {
  it("are unique, within the speech limit, and mark unreviewed Hindi", () => {
    expect(new Set(SCRIPTS.map((s) => s.id)).size).toBe(SCRIPTS.length);
    for (const s of SCRIPTS) { expect(s.text.length).toBeLessThanOrEqual(400); if (/[\u0900-\u097f]/.test(s.text)) expect(s.draft).toBe(true); }
  });
});

describe("loudness matching", () => {
  const rms = (w: ArrayBuffer) => { const x = parseWav(w)!.samples; return Math.sqrt(x.reduce((t, v) => t + v * v, 0) / x.length); };
  const tone = (g: number) => encodeWav(Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i / 8) * g), 16000);
  it("brings a quiet and a loud clip to the same level without clipping", () => {
    const [q, l] = matchLoudness(tone(0.05), tone(0.9));
    expect(rms(q)).toBeCloseTo(rms(l), 3);
    expect(Math.max(...parseWav(l)!.samples)).toBeLessThanOrEqual(1);
  });
  it("leaves silence and unreadable audio alone", () => {
    const silent = encodeWav(new Float32Array(100), 16000), loud = tone(0.5);
    expect(matchLoudness(silent, loud)).toEqual([silent, loud]);
    expect(matchLoudness(new ArrayBuffer(3), loud)[1]).toBe(loud);
  });
});

describe("ratings and sources", () => {
  const run = (source?: "live" | "recorded" | "fixture") => newTest(["EN-1"], { voice: "stable", speaker: "one", delivery: "warm", settings: {} }, { voice: "latest", speaker: "one", delivery: "warm", settings: {} }, 5, source);
  const reply = { preferred: "first", clarityFirst: 4, claritySecond: 2, naturalFirst: 5, naturalSecond: 1, wordsFirst: 3, wordsSecond: 4, heardFirst: "warm", heardSecond: "unsure", comment: "=SUM(A1)", replays: 0 } as const;
  it("turns every rating back into A and B, whichever played first", () => {
    const t = answerTrial(run(), 0, reply), x = t.answers[0]!, first = x.firstIs, other = first === "a" ? "b" : "a";
    expect(ratingsOf(x)[first]).toEqual({ clarity: 4, natural: 5, words: 3, heard: "warm" }); expect(ratingsOf(x)[other]).toEqual({ clarity: 2, natural: 1, words: 4, heard: "unsure" });
  });
  it("exports them with a safe comment, and still reads an older answer without them", () => {
    const rows = answersCsv(answerTrial(run(), 0, reply)).trim().split("\r\n");
    expect(rows[0]).toContain("natural_a,natural_b,words_a,words_b,expressive_a,expressive_b,heard_a,heard_b,comment"); expect(rows[1]).toContain("'=SUM(A1)");
    expect(answersCsv(answerTrial(run(), 0, { preferred: "none", clarityFirst: 3, claritySecond: 3, replays: 0 }))).toContain(",,,,,,,,");
  });
  it("says in the export whether real voices were heard, and never calls one listener a finding", () => {
    expect(testExport(run()).notice).toMatch(/prerecorded AI voices/); expect(testExport(run("fixture")).notice).toMatch(/placeholder sounds, not voices/); expect(testExport(run("live"))).toMatchObject({ test: { source: "live" }, notice: expect.stringMatching(/not a finding/) });
    expect(testExport(run("live")).notice).not.toMatch(/prerecorded|placeholder/);
  });
});
