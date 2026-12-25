import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assemble, clipsOf, experimental, pilot, sameClips } from "@/features/lab/corpus";
import { AGREEMENT, INCLUSION } from "@/features/lab/questionnaire";
import { applyChange, newReview, notReady, openPlans, openVoices } from "@/features/lab/review";
import { SCRIPT_NOTES } from "@/features/lab/scriptNotes";
import { DELIVERY_SCRIPTS, scriptById, SCRIPTS } from "@/features/lab/scripts";
import type { OwnerReview } from "@/schemas/review";

const spec = experimental("exp-1"), small = pilot("pilot-1"), drafts = [...new Set(clipsOf(spec).map((w) => w.scriptId))].filter((id) => scriptById(id)!.draft);
const { blind, key } = await assemble(small, new Map(clipsOf(small).map((w) => [w.id, { file: `/api/corpus/pilot-1/${w.id}`, sha256: "a".repeat(64), bytes: 4, durationSec: 1, generationMs: 9 }])), "2026-12-25T10:00:00.000Z");
const marks = { natural: 4, words: 4, clarity: 4, expressive: 4, defects: [], note: "" }, people = ["support", "student", "nurse"];
const start = () => newReview(blind, "run-1", 7), at = "2026-12-26T10:00:00.000Z";
const go = (r: OwnerReview, c: Parameters<typeof applyChange>[1]) => { const out = applyChange(r, c, { blind, people, at }); if (!out.ok) throw new Error(out.why); return out.review; };
const handedIn = () => {
  let r = start();
  for (const p of blind.pairs) r = go(r, { do: "voice", scriptId: p.scriptId, preferred: "second", firstMarks: marks, secondMarks: marks });
  for (const person of people) r = go(r, { do: "plan", person, chose: "A" });
  return go(go(r, { do: "submit", part: "voices" }), { do: "submit", part: "plans" });
};
const read = (r: OwnerReview, who: "me" | "someone" | "nobody" = "me") => { for (const id of drafts) r = go(r, { do: "line", scriptId: id, text: scriptById(id)!.text, verdict: "right" }); return go(go(r, { do: "reader", language: "hi-IN", who }), { do: "reader", language: "hi-en", who }); };

describe("what must happen before the other clips are made", () => {
  it("is nothing less than the whole review and every line approved", () => {
    expect(notReady(spec, null).join(" ")).toMatch(/not been started/);
    expect(notReady(spec, start()).length).toBeGreaterThan(2);
    expect(notReady(spec, handedIn())).toEqual([expect.stringMatching(/lines/), expect.stringMatching(/Hindi/), expect.stringMatching(/Hindi and English/)]);
    expect(notReady(spec, read(handedIn()))).toEqual([]); expect(notReady(spec, read(start())).join(" ")).toMatch(/recordings.*interview questions/s);
  });
  it("is not met by someone who doesn't read the language, or by a line that should change", () => {
    expect(notReady(spec, read(handedIn(), "nobody")).join(" ")).toMatch(/fluent/);
    const r = go(read(handedIn()), { do: "line", scriptId: "HI-2", text: scriptById("HI-2")!.text, verdict: "change", suggested: "नया वाक्य" }); expect(notReady(spec, r).join(" ")).toMatch(/HI-2/);
  });
  it("is lost when the words change after they were approved", () => {
    const r = read(handedIn()), old = { ...r, scripts: { ...r.scripts, answers: r.scripts.answers.map((x) => (x.scriptId === "MX-1" ? { ...x, text: "पुराना" } : x)) } }; expect(notReady(spec, old).join(" ")).toMatch(/MX-1/);
  });
});

describe("opening the answers", () => {
  it("is refused until the recordings are handed in, then names the voice behind each choice", () => {
    expect(openVoices(start(), key)).toBeNull();
    const out = openVoices(handedIn(), key)!; expect(out).toHaveLength(4);
    for (const row of out) { const a = handedIn().voices.answers.find((x) => x.scriptId === row.scriptId)!; expect(row.preferred).toBe(key.clips[a.second]!.condition.voice); expect(Object.keys(row.marks).sort()).toEqual(["latest", "stable"]); }
  });
});

describe("counting the choice between planners", () => {
  const key = { support: { A: "GLM", B: "105B" }, student: { A: "105B", B: "GLM" }, nurse: { A: "GLM", B: "105B" } };
  it("is refused until it is handed in, then counts how often the other model was chosen", () => { expect(openPlans(start(), key, "GLM")).toBeNull(); expect(openPlans(handedIn(), key, "GLM")).toBe(2); expect(openPlans(handedIn(), key, "105B")).toBe(1); });
});

describe("notes for the fluent reader", () => {
  const all = [...SCRIPTS, ...DELIVERY_SCRIPTS].filter((s) => s.draft);
  it("cover every unread line", () => { expect(Object.keys(SCRIPT_NOTES).sort()).toEqual(all.map((s) => s.id).sort()); });
  it("name only words that are really in the line", () => { for (const s of all) for (const { word } of SCRIPT_NOTES[s.id]!.listenFor) expect(s.text, `${s.id}: ${word}`).toContain(word); });
  it("are the same in the document a reader can be sent", () => { const doc = readFileSync("docs/18-EXPERIMENT-DATASET-PLAN.md", "utf8"); for (const s of all) { const n = SCRIPT_NOTES[s.id]!; expect(doc).toContain(n.means); for (const f of n.doubts) expect(doc).toContain(f.what); } });
});

describe("what a listener agrees to", () => { it("is the same on the page and on the printed sheet", () => { const doc = readFileSync("docs/32-LISTENING-STUDY.md", "utf8"); for (const x of AGREEMENT.terms) expect(doc).toContain(x); for (const f of ["docs/17-EVALUATION-METHODOLOGY.md"]) expect(readFileSync(f, "utf8")).toContain(INCLUSION[1]!); }); });

describe("taking pilot clips over", () => {
  it("leaves out a clip whose line has changed since it was recorded", () => {
    expect(sameClips(spec, small, blind)).toHaveLength(6);
    const old = { ...blind, stimuli: blind.stimuli.map((s) => (s.scriptId === "HI-2" ? { ...s, text: "पहले का वाक्य" } : s)) }; expect(sameClips(spec, small, old)).toHaveLength(4);
  });
});
