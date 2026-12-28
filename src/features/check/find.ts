import type { CheckLanguage, Fact } from "@/schemas/check";
import { checkFacts, clausesOf, finds, has, negationsIn, SIZEWORD, TIMEWORD, type Found } from "./facts";
import { isA, isPlace, isSmall, known, termsOf, unitOf } from "./glossary";
import { clean, numbersIn, tokensOf } from "./numbers";

/**
 * Finds the parts of a sentence without any model, for the sample version. It knows numbers, sizes, times, places and “don't” in general,
 * and the short word list in glossary.ts. What it can't place it leaves out, and the checks in facts.ts then show it as open.
 */
const CLOCKY: Record<CheckLanguage, RegExp> = {
  "en-IN": /^(?:before|by|until|till|at|after|around|about|in|the|this|morning|afternoon|evening|night|noon|am|pm|o'clock|today|tomorrow|tonight|\w+day)$/,
  "hi-IN": /^(?:सुबह|शाम|दोपहर|रात|बजे|से|पहले|तक|के|बाद|करीब|लगभग|आज|कल|\S+वार)$/u, "te-IN": /^(?:ఉదయం|సాయంత్రం|మధ్యాహ్నం|రాత్రి|గంట\S*|లోపు|లోగా|కల్లా|ముందు|తర్వాత|వరకు|సుమారు|దాదాపు|ఈరోజు|రేపు|\S+వారం)$/u,
};
const EN_TIME = /(?:before|by|until|till|at|after)\s*$/i, EN_HALF = /^\s*(?:o'clock|am\b|pm\b|a\.m|p\.m|in the (?:morning|afternoon|evening)|at night|tonight)/i;

export function findFacts(raw: string, l: CheckLanguage): { facts: Fact[]; dropped: number } {
  const text = clean(raw), t = tokensOf(text), nums = numbersIn(text, l), out: Found[] = [], clauses = clausesOf(text, l), clauseOf = (at: number) => clauses.find((c) => at >= c.start && at < c.end) ?? { start: 0, end: text.length };
  const cut = (a: number, b: number) => text.slice(t[a]!.start, t[b]!.end), spans: { start: number; end: number }[] = [];
  const add = (kind: string, a: number, b: number, about: string | null = null) => { out.push({ kind, quote: cut(a, b), about }); spans.push({ start: t[a]!.start, end: t[b]!.end }); };

  for (const no of negationsIn(text, l)) {
    const c = clauseOf(no.start), own = t.map((x, i) => ({ x, i })).filter(({ x }) => x.start >= c.start && x.end <= c.end), says = own.filter(({ x }) => !(x.start >= no.start && x.end <= no.end && !known(x.text, l)) && !isSmall(x.text, l) && !unitOf(x.text, l)), words = says.filter(({ x }) => !isA(x.text, l, "use"));
    const used = words.length ? words : says; if (!used.length || out.some((f) => f.kind === "dont" && f.quote === text.slice(c.start, c.end).trim())) continue;
    const about = cut(used[0]!.i, used.at(-1)!.i); if (!termsOf(about, l).size) continue;
    out.push({ kind: "dont", quote: text.slice(c.start, c.end).trim(), about }); spans.push(c);
  }
  for (const x of nums) {
    if (spans.some((s) => x.start >= s.start && x.end <= s.end)) continue;
    const first = t.findIndex((k) => k.start >= x.start), last = t.findIndex((k) => k.end >= x.end), c = clauseOf(x.start), here = (i: number) => i >= 0 && i < t.length && t[i]!.start >= c.start && t[i]!.end <= c.end, word = (i: number) => (here(i) ? t[i]!.text : ""), after = text.slice(x.end, c.end);
    const isTime = (x.clock && !unitOf(word(last + 1), l) && l === "en-IN") || (l === "en-IN" ? EN_HALF.test(after) || (EN_TIME.test(text.slice(c.start, x.start)) && x.value <= 24 && (!here(last + 1) || CLOCKY[l].test(word(last + 1)))) : finds(TIMEWORD, after.slice(0, 14), l).some((m) => m.start <= 2));
    if (isTime || (x.clock && has(TIMEWORD, after, l))) {
      let a = first, b = last; while (CLOCKY[l].test(word(a - 1)) && !/^(?:in|the)$/.test(word(a - 1))) a--; while (CLOCKY[l].test(word(b + 1))) b++; while (/^(?:in|the|by|at|के|से)$/.test(word(b)) && b > last) b--;
      const about = t.find((k) => k.start >= c.start && k.end <= c.end && ["start", "finish"].includes(known(k.text, l)?.[0] ?? "")); add("time", a, b, about ? text.slice(about.start, about.end) : null); continue;
    }
    const sized = (i: number) => word(i) !== "" && has(SIZEWORD, word(i), l);
    const back = l === "en-IN" ? (/^(?:is|of|to|be)$/.test(word(first - 1)) && sized(first - 2) ? 2 : sized(first - 1) ? 1 : 0) : sized(first - 1) ? 1 : 0;
    // “Size 38” before “40 shirts”: a size word belongs to the number after it, and to the one before it only when none follows.
    const next = nums.find((k) => k.start >= x.end), owned = next && t[last + 2] && next.start === t[last + 2]!.start;
    if (back) { add("size", first - back, last); continue; }
    if (sized(last + 1) && !owned) { add("size", first, last + 1); continue; }
    if (l === "hi-IN" && word(last + 1) === "नंबर" && !isPlace(word(first - 1), l)) { add("size", first, last + 1); continue; }
    const place = (i: number) => isPlace(word(i), l), label = /^(?:number|no|नंबर|నంబర్)$/.test(word(first - 1)) ? 2 : 1;
    if (place(first - label)) { add("place", first - label, last); continue; }
    // What is counted: a unit, then the words up to a thing we know, or else the very next word.
    let i = last + 1; const unit = unitOf(word(i), l); if (unit) i++; while (/^(?:of|the|వి)$/.test(word(i))) i++;
    // “6 rooms”: straight after a number, a room is what is counted.
    if (!unit && place(i) && !nums.some((n) => t[i + 1] && n.start === t[i + 1]!.start)) { add("quantity", first, i, cut(i, i)); continue; }
    let end = -1; for (let k = i; k < i + 3 && here(k); k++) { if (nums.some((n) => t[k]!.start >= n.start && t[k]!.end <= n.end)) break; if (isA(word(k), l, "thing") && !place(k)) { end = k; break; } if (isA(word(k), l, "action", "use") || isSmall(word(k), l)) break; }
    if (end < 0 && here(first - 1) && isA(word(first - 1), l, "thing") && !(first > 1 && nums.some((n) => t[first - 2]!.start >= n.start && t[first - 2]!.end <= n.end) && !spans.some((s) => t[first - 2]!.start >= s.start && t[first - 2]!.end <= s.end)) && l !== "en-IN") { add("quantity", first - 1, unit ? last + 1 : last, word(first - 1) && cut(first - 1, first - 1)); continue; }
    if (end < 0 && here(i) && !isSmall(word(i), l) && !isA(word(i), l, "action", "use", "side") && !place(i) && !nums.some((n) => t[i]!.start >= n.start && t[i]!.end <= n.end) && !has(SIZEWORD, word(i), l)) end = i;
    if (end >= 0) add("quantity", first, end, cut(i, end)); else if (unit) add("quantity", first, last + 1);
  }
  for (let i = 0; i + 1 < t.length; i++) if (isA(t[i]!.text, l, "colour") && !spans.some((s) => t[i]!.start >= s.start && t[i]!.end <= s.end)) { const j = isA(t[i + 1]!.text, l, "thing") ? i + 1 : t[i + 2] && isA(t[i + 2]!.text, l, "thing") ? i + 2 : -1; if (j > 0 && clauseOf(t[i]!.start).end >= t[j]!.end) add("item", i, j); }
  return checkFacts(text, l, out);
}
