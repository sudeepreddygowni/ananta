import { languageName } from "@/features/languages/registry";
import { randomSeed, rng } from "@/lib/rng";
import type { Condition, Language } from "@/schemas";
import type { Defect, OwnerReview, ReviewChange, ReviewMarks } from "@/schemas/review";
import type { BlindCorpus, CorpusKey } from "@/schemas/study";
import { clipsOf, type Spec } from "./corpus";
import { scriptById } from "./scripts";

type Voice = Condition["voice"];

/** The four things the owner rates. The study has its own questionnaire, which this does not touch. */
export const REVIEW_SCALES: { id: "natural" | "words" | "clarity" | "expressive"; label: string; ask: (w: "first" | "second") => string; low: string; high: string }[] = [
  { id: "natural", label: "Naturalness", ask: (w) => `How natural did the ${w} clip sound?`, low: "Like a machine", high: "Like a person" },
  { id: "words", label: "Pronunciation", ask: (w) => `Were the words in the ${w} clip said correctly?`, low: "Many wrong", high: "All correct" },
  { id: "clarity", label: "Clarity", ask: (w) => `How easy was the ${w} clip to understand?`, low: "Hard", high: "Easy" },
  { id: "expressive", label: "Expressive delivery", ask: (w) => `How well did the ${w} clip's delivery suit the line?`, low: "Badly", high: "Very well" },
];
export const DEFECTS: readonly (readonly [Defect, string])[] = [["cut", "Cut off"], ["click", "Click or pop"], ["noise", "Hiss or noise"], ["wrong", "Wrong word"], ["missing", "Missing or repeated word"], ["pause", "Odd pause"], ["jump", "Jump in volume or voice"], ["other", "Something else"]];

/** The pairs in the order to be heard. A pilot has one line in a language, so its list always puts the same side first; the seed undoes that. */
export function pairsFor(blind: BlindCorpus, seed: number) {
  const random = rng(seed);
  return blind.pairs.map(({ scriptId, x, y }) => (random() < 0.5 ? { scriptId, first: x, second: y } : { scriptId, first: y, second: x }));
}

export const newReview = (blind: BlindCorpus, run: string, seed = randomSeed(), createdAt = new Date().toISOString()): OwnerReview => ({
  schema: "ananta.owner-review", createdAt, seed, corpus: { id: blind.id, checksum: blind.checksum }, run, voices: { answers: [], submittedAt: null }, plans: { answers: [], submittedAt: null }, scripts: { answers: [], readers: {} },
});

type Result = { ok: true; review: OwnerReview } | { ok: false; why: string };
const put = <T, K extends keyof T>(list: T[], item: T, by: K) => (list.some((x) => x[by] === item[by]) ? list.map((x) => (x[by] === item[by] ? item : x)) : [...list, item]);

/** Adds one answer. An answer can be changed until its part is handed in, and never after that. */
export function applyChange(r: OwnerReview, c: ReviewChange, o: { blind: BlindCorpus; people: readonly string[]; at: string }): Result {
  const no = (why: string): Result => ({ ok: false, why }), yes = (x: Partial<OwnerReview>): Result => ({ ok: true, review: { ...r, ...x } }), handed = "This part was handed in, so it can't be changed.";
  switch (c.do) {
    case "voice": {
      const pair = pairsFor(o.blind, r.seed).find((p) => p.scriptId === c.scriptId);
      if (!pair) return no("There is no such recording here.");
      if (r.voices.submittedAt) return no(handed);
      return yes({ voices: { ...r.voices, answers: put(r.voices.answers, { ...pair, preferred: c.preferred, firstMarks: c.firstMarks, secondMarks: c.secondMarks, at: o.at }, "scriptId") } });
    }
    case "plan":
      if (!o.people.includes(c.person)) return no("There is no such person here.");
      if (r.plans.submittedAt) return no(handed);
      return yes({ plans: { ...r.plans, answers: put(r.plans.answers, { person: c.person, chose: c.chose, why: c.why ?? "", at: o.at }, "person") } });
    case "line": {
      if (scriptById(c.scriptId)?.text !== c.text) return no("That line has changed since this page was opened. Reload the page.");
      return yes({ scripts: { ...r.scripts, answers: put(r.scripts.answers, { scriptId: c.scriptId, text: c.text, verdict: c.verdict, suggested: c.suggested ?? "", note: c.note ?? "", at: o.at }, "scriptId") } });
    }
    case "reader": return yes({ scripts: { ...r.scripts, readers: { ...r.scripts.readers, [c.language]: c.who } } });
    case "submit": {
      const wanted = c.part === "voices" ? o.blind.pairs.length : o.people.length;
      if (r[c.part].submittedAt) return no(handed);
      if (r[c.part].answers.length < wanted) return no("Some questions are still open.");
      return yes({ [c.part]: { ...r[c.part], submittedAt: o.at } });
    }
  }
}

/** Why the full set can't be made yet. Empty means the owner has done all of it. Approval counts only for the words as they are now. */
export function notReady(spec: Spec, r: OwnerReview | null): string[] {
  if (!r) return ["The private review has not been started."];
  const out: string[] = [], drafts = [...new Set(clipsOf(spec).map((w) => w.scriptId))].map((id) => scriptById(id)!).filter((s) => s.draft);
  if (!r.voices.submittedAt) out.push("The recordings have not been handed in.");
  if (!r.plans.submittedAt) out.push("The interview questions have not been handed in.");
  const open = drafts.filter((s) => !r.scripts.answers.some((x) => x.scriptId === s.id && x.text === s.text && x.verdict === "right"));
  if (open.length) out.push(`These lines are not approved as they are written now: ${open.map((s) => s.id).join(", ")}.`);
  for (const language of new Set(drafts.map((s) => s.language)) as Set<Language>) if (!["me", "someone"].includes(r.scripts.readers[language] ?? "")) out.push(`Nobody fluent has read the ${languageName(language)} lines.`);
  return out;
}

/** Joins the answers to the key. Null until the recordings are handed in, so nothing can be learned early. */
export function openVoices(r: OwnerReview, key: CorpusKey): { scriptId: string; preferred: Voice | "none"; marks: Record<Voice, ReviewMarks> }[] | null {
  if (!r.voices.submittedAt || key.corpusChecksum !== r.corpus.checksum) return null;
  return r.voices.answers.map((a) => {
    const of = (id: string) => key.clips[id]!.condition.voice;
    return { scriptId: a.scriptId, preferred: a.preferred === "none" ? "none" : of(a[a.preferred]), marks: { [of(a.first)]: a.firstMarks, [of(a.second)]: a.secondMarks } as Record<Voice, ReviewMarks> };
  });
}

/** How many people's chosen questions came from this model. Null until the part is handed in. The rule that uses it is `verdict`, written before any request. */
export const openPlans = (r: OwnerReview, key: Record<string, Record<"A" | "B", string>>, model: string): number | null =>
  r.plans.submittedAt ? r.plans.answers.filter((a) => key[a.person]?.[a.chose] === model).length : null;
