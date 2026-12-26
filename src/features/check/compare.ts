import { type Fact, type Line, type Side, type Why } from "@/schemas/check";
import { clausesOf, has, negationsIn, readSide, SIZEWORD, type Read, type Reading } from "./facts";
import { alike, isA, termsOf, type Likeness } from "./glossary";
import { numbersIn, tokensOf } from "./numbers";

/**
 * Compares what was said with what came back. Fixed rules only: no model decides here.
 * “Same” needs the same number and the same thing, unit, time of day and direction. Anything less is shown to both people.
 */
type Outcome = Pick<Line, "verdict" | "why">;
const same: Outcome = { verdict: "same", why: null }, different: Outcome = { verdict: "different", why: null }, missing: Outcome = { verdict: "missing", why: null }, unsure = (why: Why): Outcome => ({ verdict: "unsure", why });
/** Above this, a probability may ask both people whether two words mean the same. It never answers for them. A guess of ours, not a tested limit. */
export const LIKELY = 0.8;
export type Options = { /** The one part that was asked about, when it was only one. */ asked?: string[] | null; /** Probabilities that two phrases mean the same, by part. */ scores?: Readonly<Record<string, number>> };

const wording = (how: Likeness, score: number | undefined): Outcome => (how === "same" ? same : how === "other" ? different : how === "less" ? unsure("vague") : score === undefined || score >= LIKELY ? unsure("score") : unsure("vague"));
const doubt = (r: Reading): Outcome | null => (r.forget ? unsure("either") : r.rough ? unsure("rough") : r.numbers.length > 1 && r.fact.kind !== "item" && r.fact.kind !== "dont" ? unsure("two") : null);

function weigh(a: Reading, b: Reading, o: Options): Outcome {
  const kind = a.fact.kind, d = doubt(b) ?? doubt(a), score = o.scores?.[a.fact.id], alone = o.asked?.length === 1 && o.asked[0] === a.fact.id;
  if (d) return d;
  if (kind === "time") {
    if (a.clock && !b.clock) return { verdict: "missing", why: "nonumber" };
    if (a.clock && b.clock && (a.clock.h % 12 !== b.clock.h % 12 || a.clock.m !== b.clock.m)) return different;
    const night = [a.half, b.half].includes("night"), late = (a.clock?.h ?? 0) % 12 >= 7;
    if (a.half && b.half && a.half !== b.half) { if (!night) return different; if (!late || a.half === "am" || b.half === "am") return unsure("noday"); }
    if (a.clock && (!a.half || !b.half)) return unsure("noday");
    if (a.relation !== b.relation) return unsure("after");
    const days = (r: Reading) => new Map([...r.terms].filter(([, k]) => k === "day")), acts = (r: Reading) => new Map([...r.terms].filter(([, k]) => k === "action")), x = days(a), y = days(b);
    if (x.size || y.size) { const h = alike(x, y); if (h !== "same") return h === "other" ? different : unsure("vague"); }
    return acts(a).size && acts(b).size && alike(acts(a), acts(b)) === "other" ? different : same;
  }
  if (a.numbers.length || b.numbers.length) {
    if (!b.numbers.length) return kind === "item" || kind === "dont" ? wording(alike(a.terms, b.terms), score) : { verdict: "missing", why: "nonumber" };
    if (kind !== "item" && kind !== "dont" && a.numbers[0] !== b.numbers[0]) return a.numbers.length ? different : unsure("vague");
  }
  if (kind === "size") return a.numbers.length ? same : wording(alike(termsOf(a.quote, "en-IN"), termsOf(b.quote, "en-IN")), score);
  if (kind === "quantity") {
    if (a.unit !== b.unit) return !b.terms.size && !b.unit && alone ? unsure("nounit") : unsure(a.unit && !b.unit ? "nounit" : "unit");
    if (!b.terms.size) return alone || (!a.terms.size && a.unit) ? same : unsure("vague");
    if (!a.terms.size) return unsure("vague");
  }
  return wording(alike(a.terms, b.terms), score);
}

/** The clauses of an answer that talk about these words, and whether they forbid something. */
function mentions(r: Read, terms: Reading["terms"], partly = false) {
  const no = negationsIn(r.text, r.language);
  return clausesOf(r.text, r.language).flatMap((c) => {
    const part = r.text.slice(c.start, c.end), t = termsOf(part, r.language, { numbers: true }), hit = [...terms.keys()].filter((k) => t.has(k)).length;
    return terms.size && (partly ? hit > 0 : hit === terms.size) ? [{ negated: no.some((n) => n.start >= c.start && n.end <= c.end), does: tokensOf(part).some((x) => isA(x.text, r.language, "use", "action")) }] : [];
  });
}

/** A short answer to one question, such as “38”. It belongs to the only part that was asked about. */
function bare(heard: Read, a: Reading): Reading | null {
  const nums = numbersIn(heard.text, heard.language);
  if (nums.length !== 1 || !a.numbers.length || heard.readings.some((r) => r.fact.kind !== "quantity") || tokensOf(heard.text).length > 3) return null;
  const quote = heard.text.replace(/[.।!]+$/, ""), fact: Fact = { ...a.fact, id: "f1", quote, about: null }, [r] = readSide({ text: heard.text, language: heard.language, facts: [fact] }).readings;
  return r ?? null;
}

export function compare(said: Pick<Side, "text" | "language" | "facts">, answer: Pick<Side, "text" | "language" | "facts">, o: Options = {}): Pick<Line, "id" | "said" | "heard" | "verdict" | "why">[] {
  const S = readSide(said), H = readSide(answer), free = new Set(H.readings), pairs = new Map<Reading, Reading>(), take = (a: Reading, b: Reading) => { pairs.set(a, b); free.delete(b); };
  const only = o.asked?.length === 1 ? S.readings.find((r) => r.fact.id === o.asked![0]) : undefined, short = only && bare(H, only);
  if (only && short) { free.clear(); pairs.set(only, short); }
  const likeness = (a: Reading, b: Reading): Likeness => (a.fact.kind === "size" ? "same" : a.fact.kind === "time" ? alike(a.terms, b.terms) : alike(a.terms, b.terms)), of = (a: Reading) => [...free].filter((b) => b.fact.kind === a.fact.kind);
  const value = (r: Reading) => (r.fact.kind === "time" ? `${r.clock?.h}:${r.clock?.m}:${r.half}` : r.numbers.join());
  // First what is surely about the same thing, and of those the ones with the same value.
  for (const exact of [true, false]) for (const a of S.readings) { if (pairs.has(a)) continue; const b = of(a).find((x) => likeness(a, x) === "same" && (!exact || value(x) === value(a))); if (b) take(a, b); }
  // Then what is left over on both sides, when there is only one way to pair it.
  for (const a of S.readings) {
    if (pairs.has(a)) continue;
    const left = S.readings.filter((x) => x.fact.kind === a.fact.kind && !pairs.has(x)), rest = of(a).filter((b) => likeness(a, b) !== "other" || ["size", "time", "place", "item"].includes(a.fact.kind));
    const best = rest.length === 1 && left.length === 1 ? rest[0] : rest.length > 1 || left.length > 1 ? rest.find((b) => likeness(a, b) === "less" && left.filter((x) => likeness(x, b) === "less").length === 1) : undefined;
    if (best) take(a, best);
  }
  const lines: ReturnType<typeof compare> = S.readings.map((a) => {
    const b = pairs.get(a), line = (x: Outcome, heard: Reading | null = b ?? null) => ({ id: a.fact.id, said: a.fact, heard: heard && { ...heard.fact, quote: heard.quote.slice(0, 120) }, ...x });
    if (b) {
      const again = [...free].filter((x) => x.fact.kind === a.fact.kind && (a.fact.kind === "size" || a.fact.kind === "time" || a.fact.kind === "place" || likeness(a, x) === "same") && !S.readings.some((s) => s !== a && s.fact.kind === a.fact.kind && likeness(s, x) === "same" && a.fact.kind !== "size"));
      if (S.readings.filter((s) => s.fact.kind === a.fact.kind).length === 1 && again.length) { for (const x of again) free.delete(x); if (again.some((x) => value(x) !== value(b))) return { ...line(unsure("two")), heard: { ...b.fact, quote: [b, ...again].map((x) => x.quote).join(" / ").slice(0, 120) } }; }
      return line(weigh(a, b, o));
    }
    if (a.fact.kind === "dont") {
      const m = mentions(H, a.terms);
      // “I will wash the rice”: every word is there, and nothing forbids it.
      const quoted = H.readings.find((r) => [...a.terms.keys()].every((k) => r.terms.has(k))) ?? null;
      if (m.some((x) => !x.negated && x.does)) return line(m.some((x) => x.negated) ? unsure("either") : different, quoted);
      if (m.length) return line(unsure("either"), quoted);
      const near = of(a).filter((x) => likeness(a, x) !== "other"); if (near.length === 1) { free.delete(near[0]!); return line(wording(likeness(a, near[0]!), o.scores?.[a.fact.id]), near[0]); }
      return line(missing);
    }
    if (a.fact.kind === "item" || a.fact.kind === "place") {
      const no = [...free].find((x) => x.fact.kind === "dont" && ["same", "less", "more"].includes(alike(a.terms, x.terms))); if (no) { free.delete(no); return line(unsure("either"), no); }
      if (mentions(H, a.terms, true).length) return line(unsure("vague"));
      return line(missing);
    }
    const spoke = a.fact.kind === "size" ? has(SIZEWORD, H.text, H.language) : a.terms.size > 0 && mentions(H, a.terms).length > 0;
    return line(spoke ? { verdict: "missing", why: "nonumber" } : missing);
  });
  const extra = (heard: Fact, why: Why) => lines.push({ id: `x${lines.length + 1}`, said: null, heard, ...unsure(why) });
  for (const b of free) {
    const numeric = ["quantity", "size", "time"].includes(b.fact.kind) || (b.fact.kind === "place" && b.nums.length > 0);
    const repeats = !numeric && S.readings.some((a) => (a.fact.kind === "dont") === (b.fact.kind === "dont") && ["same", "less"].includes(alike(a.terms, b.terms))), within = !numeric && b.fact.kind !== "dont" && S.readings.some((a) => a.fact.kind === "dont" && ["same", "less"].includes(alike(a.terms, b.terms)));
    if (!repeats && !within) extra({ ...b.fact, quote: b.quote.slice(0, 120) }, "extra");
  }
  if (!short) for (const s of H.stray) extra({ id: "f0", kind: s.why === "loose" ? "quantity" : "dont", quote: s.quote.slice(0, 120), about: null }, s.why);
  // An answer from which nothing can be read never counts as agreement.
  if (!S.readings.length) extra({ id: "f0", kind: "item", quote: H.text.slice(0, 120), about: null }, "nothing");
  return lines;
}

/** The phrases that a probability may be asked about: only things and places, never a number, a unit, a time or a “don't” itself. */
export const phrases = (lines: Pick<Line, "id" | "said" | "heard" | "why">[]) => lines.flatMap((l) => (l.why === "score" && l.said && l.heard ? [{ id: l.id, a: l.said.about ?? l.said.quote, b: l.heard.about ?? l.heard.quote }] : []));
