import { MAX_FACTS, type CheckLanguage, type Fact, type FactKind, type Why } from "@/schemas/check";
import { isA, isPlace, isSmall, known, termsOf, unitOf, type Term } from "./glossary";
import { clean, numbersIn, tokensOf, type Num } from "./numbers";

/**
 * Reads what a part says from the sentence it was copied from, and finds what no part covers.
 * Whoever found the parts, a model or our own rules, these checks are the same, and they decide.
 */
type By<T> = Record<CheckLanguage, T>;
const words = (en: string, hi: string, te: string): By<RegExp> => {
  const other = (s: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${s.normalize("NFC")})(?![\\p{L}\\p{M}])`, "giu");
  return { "en-IN": new RegExp(`(?<![\\w'])(?:${en})(?![\\w'])`, "gi"), "hi-IN": other(hi), "te-IN": other(te) };
};
const ROUGH = words("about|around|roughly|nearly|almost|approximately|some|maybe|perhaps|half|at least|at most|more than|less than|up to|minimum|maximum|or so|few|several|a couple(?: of)?", "करीब|क़रीब|लगभग|तकरीबन|शायद|आधा|आधी|आधे|कम से कम|ज़्यादा से ज़्यादा|से ज़्यादा|से कम|कुछ|थोड़ा|थोड़ी|थोड़े", "సుమారు|సుమారుగా|దాదాపు|దగ్గర దగ్గర|బహుశా|సగం|కనీసం|కొన్ని|కొంచెం|కొద్దిగా|గరిష్టంగా|కంటే ఎక్కువ|కంటే తక్కువ|అర");
const either = (en: string, hi: string, te: string, make: (s: string) => string): By<RegExp> => ({ "en-IN": new RegExp(make(en), "giu"), "hi-IN": new RegExp(make(hi.normalize("NFC")), "giu"), "te-IN": new RegExp(make(te.normalize("NFC")), "giu") });
const CUT = either("and|but|then", "और|लेकिन|मगर|पर|फिर", "మరియు|కానీ|అయితే", (s) => `[.!?।;\\n]+(?!\\d)|,(?!\\d)|\\s(?:${s})\\s`);
const FIXED = "no|sorry|i mean|wait|actually|rather|not", FIXED_HI = "नहीं|माफ़ कीजिए|माफ़|मतलब|बल्कि|सॉरी", FIXED_TE = "కాదు|సారీ|అంటే|క్షమించండి";
/** Only words that put something right, between two numbers or on their own. */
const FIX = either(FIXED, FIXED_HI, FIXED_TE, (s) => `^[\\s,.…-]*(?:(?:${s})[\\s,.…-]*)+$`), ALONE = either(FIXED, FIXED_HI, FIXED_TE, (s) => `^(?:${s})$`), is = (r: By<RegExp>, text: string, l: CheckLanguage) => text.search(r[l]) >= 0;
const NEG = words("don't|dont|do not|does not|doesn't|won't|wont|will not|not|never|without|avoid|can't|cannot|can not|shouldn't|mustn't|no|nobody|nothing|neither|nor", "मत|नहीं|न|ना|बिना|नही", "వద్దు|వద్దని|కాదు|కూడదు|లేకుండా|లేదు|[\\p{L}\\p{M}]+(?:కూడదు|వద్దు|ొద్దు|గొద్దు)");
const FORGET = words("forget|fail|miss", "भूल\\S*|भूलना|भूलिए", "మర్చిపో\\S*|మరిచిపో\\S*|మరచిపో\\S*");
/** Words with which an instruction goes no further until it is said more clearly: two ways to do it, an exception, or an “if”. */
const STOP = words("if|unless|except|otherwise|in case|or else", "अगर|यदि|वरना|नहीं तो|सिवाय|को छोड़कर|के अलावा", "ఒకవేళ|తప్ప|లేకపోతే|లేదంటే|అయితే|మినహా");
const ELSE = words("except|otherwise|or else", "वरना|नहीं तो|सिवाय|को छोड़कर|के अलावा", "తప్ప|లేకపోతే|లేదంటే|మినహా");
/** What comes first, or what it depends on. The words follow the marker here … */
const WHEN = words("(?:only |but )?(?:if|when|whenever|after|once(?=\\s+(?:the|you|i|we|he|she|they|it|all|every\\w*|my|your|this|that|these|those|\\w+\\s+(?:is|are|has|have))\\b))|only then|unless|provided(?: that)?|providing(?: that)?|on (?:the )?condition(?: that)?|as long as|so long as|as soon as|depending on|subject to|in case|while|until|till|before", "अगर|यदि|जब तक|जब भी|जब|बशर्ते|शर्त", "ఒకవేళ");
/** … and stand before it here. In Telugu it is often only the ending of the verb. */
const DONE = words("(?!)", "के बाद|बाद|से पहले|तभी|तब|[\\p{L}\\p{M}]+ने पर|[\\p{L}\\p{M}]+ते ही", "తర్వాతే|తర్వాతనే|తర్వాత|తరువాతే|తరువాతనే|తరువాత|అప్పుడే|అప్పుడు|షరతు[\\p{L}\\p{M}]*|అయితే|[\\p{L}\\p{M}]+(?:స్తే|ితే|య్యాక|య్యాకే|ినప్పుడు|ినప్పుడే|గానే|ేవరకు|ేదాకా)|(?!అంటే|కంటే)[\\p{L}\\p{M}]+ంటే|(?:[\\p{L}\\p{M}]+ే )(?:ముందు|వరకు|దాకా)");
const BEFORE = words("before|by|until|till|no later than", "से पहले|पहले|तक", "లోపు|లోగా|లోపల|కల్లా|ముందు|వరకు"), AFTER = words("after|later than|from", "के बाद|बाद", "తర్వాతే|తర్వాత|తరువాత|నుంచి|నుండి");
const NIGHT = words("night|tonight", "रात", "రాత్రి"), AM = words("morning|am|a\\.m", "सुबह|सवेरे", "ఉదయం|పొద్దున|తెల్లవారుజామున"), PM = words("afternoon|evening|pm|p\\.m|noon", "शाम|दोपहर", "సాయంత్రం|మధ్యాహ్నం");
const NOON = words("noon|midday", "दोपहर", "మధ్యాహ్నం");
const JOINED = /^\s*(?:-|–|to|से|నుంచి|నుండి|or|या|లేదా)\s*$/iu;
export const TIMEWORD = words("o'clock|am|pm|a\\.m|p\\.m", "बजे|बजकर", "గంట[\\p{L}\\p{M}]*");
export const SIZEWORD = words("sizes?", "साइज़|साइज|नाप", "సైజు|సైజ్|సైజులో|కొలత");

// `search` and a fresh start for `matchAll`: these expressions are shared, and must never remember where the last text ended.
export const has = (r: By<RegExp>, text: string, l: CheckLanguage) => is(r, text, l);
export const finds = (r: By<RegExp>, text: string, l: CheckLanguage) => [...text.matchAll(r[l])].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));

/** Pieces of a sentence that stand on their own. A point inside a number doesn't end one. */
export function clausesOf(text: string, l: CheckLanguage): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let at = 0;
  for (const m of [...text.matchAll(CUT[l]), { index: text.length, 0: "" }]) { if (text.slice(at, m.index).trim()) { let s = at; while (text[s] === " ") s++; out.push({ start: s, end: m.index }); } at = m.index + m[0].length; }
  return out;
}

const TE_POSITIVE = /^(?:తాక|వెతక|నరక|పలక|దూక|ఎక్క|మొక్క|నొక్క)/u, TE_NO = /^(?:వాడ|కడగ|చేయ|తీసుకో|ముట్టుకో|తాక|కత్తిరించ|పెట్ట|వేయ|తీసుకెళ్ల|తీసుకెళ్ళ|పంప|కలప|తెరవ|మూయ|కుట్ట|ఉపయోగించ)(?:ం|ము|రు|దు)$/u;
/** Every “don't” in the sentence. In Telugu it is often only the ending of the verb. */
export function negationsIn(text: string, l: CheckLanguage) {
  const out = finds(NEG, text, l);
  if (l === "te-IN") for (const c of clausesOf(text, l)) {
    const t = tokensOf(text.slice(c.start, c.end)).map((x) => ({ ...x, start: x.start + c.start, end: x.end + c.start }));
    t.forEach((x, i) => {
      const w = x.text, last = i === t.length - 1, no = (/కండి$/u.test(w) && !/[ోొ]కండి$/u.test(w) && !TE_POSITIVE.test(w)) || (last && /ను$/u.test(w) && !/[ాే]ను$/u.test(w) && !known(w, l)?.[1].match(/thing/)) || (last && TE_NO.test(w));
      if (no && !out.some((o) => o.start <= x.start && o.end >= x.end)) out.push({ text: w, start: x.start, end: x.end });
    });
  }
  // “36, no, 38” and “no, …” put something right. They don't forbid anything.
  const own = clausesOf(text, l).filter((c) => is(ALONE, text.slice(c.start, c.end).trim(), l));
  return out.filter((o) => !own.some((c) => o.start >= c.start && o.end <= c.end)).sort((a, b) => a.start - b.start);
}

export type Reading = {
  fact: Fact; /** Its words in the sentence, with the small words beside them that change what they say. */ quote: string; start: number; end: number;
  nums: Num[]; numbers: number[]; rough: boolean; unit: string | null; relation: "before" | "after" | null; half: "am" | "pm" | "night" | null; clock: { h: number; m: number } | null;
  terms: Map<string, Term["kind"]>; forget: boolean;
};
const inside = (x: { start: number; end: number }, r: { start: number; end: number }) => x.start >= r.start && x.end <= r.end;
const NUMERIC: FactKind[] = ["quantity", "size", "time"];
const plainAt = (text: string, part: string, from = 0) => { const i = text.indexOf(part, from); return i >= 0 ? i : text.toLowerCase().indexOf(part.toLowerCase(), from); };

/** The nearest words that change a number: “about”, “before”, “no, 38”. A model may leave them out of its quote, and then we put them back. */
function widen(text: string, l: CheckLanguage, start: number, end: number, kind: FactKind) {
  const c = clausesOf(text, l).find((x) => start >= x.start && start < x.end) ?? { start: 0, end: text.length }, mods = [...finds(ROUGH, text, l), ...(kind === "time" ? [BEFORE, AFTER, AM, PM, NIGHT, TIMEWORD].flatMap((r) => finds(r, text, l)) : [])];
  const nums = numbersIn(text, l);
  for (let again = true; again; ) {
    again = false;
    for (const m of mods) {
      if (!inside(m, c) || inside(m, { start, end })) continue;
      const left = m.end <= start, gap = left ? text.slice(m.end, start) : text.slice(end, m.start), between = left ? { start: m.end, end: start } : { start: end, end: m.start };
      if (gap.length <= (kind === "time" ? 14 : 8) && tokensOf(gap).length <= (kind === "time" ? 2 : 1) && !nums.some((x) => inside(x, between)) && !(kind !== "time" && !left && !/^(?:or so)/i.test(m.text) && l === "en-IN")) { start = Math.min(start, m.start); end = Math.max(end, m.end); again = true; }
    }
    // “30 to 40”, “36, no, 38”, “40, I mean 14”.
    if (kind !== "item" && kind !== "dont") {
      const own = nums.filter((x) => x.start >= start && x.end <= end);
      for (const x of nums) {
        if (inside(x, { start, end }) || !own.length) continue;
        const near = x.start >= end ? own.at(-1)! : own[0]!, gap = x.start >= end ? text.slice(near.end, x.start) : text.slice(x.end, near.start);
        if (JOINED.test(gap) || is(FIX, gap, l) || is(FIX, x.start >= end ? text.slice(end, x.start) : text.slice(x.end, start), l)) { start = Math.min(start, x.start); end = Math.max(end, x.end); again = true; }
      }
    }
  }
  return { start, end };
}

export function readFact(fact: Fact, text: string, l: CheckLanguage, taken: { start: number; end: number }[] = []): Reading | null {
  let at = plainAt(text, fact.quote); while (at >= 0 && taken.some((t) => t.start === at)) at = plainAt(text, fact.quote, at + 1);
  if (at < 0) at = plainAt(text, fact.quote); if (at < 0) return null;
  const { start, end } = fact.kind === "dont" || fact.kind === "item" || fact.kind === "condition" ? { start: at, end: at + fact.quote.length } : widen(text, l, at, at + fact.quote.length, fact.kind), quote = text.slice(start, end), nums = numbersIn(text, l).filter((x) => inside(x, { start, end }));
  const near = nums[0] ? tokensOf(text.slice(nums.at(-1)!.end, nums.at(-1)!.end + 24)).slice(0, 1) : [], units = tokensOf(quote).map((t) => unitOf(t.text, l)).filter(Boolean);
  let clock: Reading["clock"] = null, half: Reading["half"] = null;
  if (fact.kind === "time") {
    half = has(NIGHT, quote, l) ? "night" : has(AM, quote, l) ? "am" : has(PM, quote, l) ? "pm" : null;
    const x = nums[0]; clock = x ? (x.clock ?? (Number.isInteger(x.value) && x.value <= 24 ? { h: x.value, m: 0 } : null)) : has(NOON, quote, l) ? { h: 12, m: 0 } : null;
    if (clock && clock.h > 12) { clock = { h: clock.h - 12, m: clock.m }; half = "pm"; }
  }
  const about = fact.about ?? "", terms = fact.kind === "item" || fact.kind === "condition" ? termsOf(quote, l, { numbers: true }) : fact.kind === "dont" ? termsOf(about || quote, l, { numbers: true }) : fact.kind === "place" ? termsOf(quote, l) : fact.kind === "time" ? new Map([...termsOf(`${about} ${quote}`, l)].filter(([k, v]) => v === "day" || k === "@start" || k === "@finish")) : fact.kind === "size" ? termsOf(about, l) : termsOf(about, l);
  return { fact, quote, start, end, nums, numbers: [...new Set(nums.map((x) => x.value))], rough: fact.kind !== "item" && fact.kind !== "dont" && fact.kind !== "condition" && has(ROUGH, quote, l), unit: units[0] ?? (fact.kind === "quantity" ? unitOf(near[0]?.text ?? "", l) : null), relation: has(AFTER, quote, l) ? "after" : has(BEFORE, quote, l) ? "before" : null, half, clock, terms, forget: fact.kind === "dont" && has(FORGET, text.slice(clausesOf(text, l).find((c) => at >= c.start && at < c.end)?.start ?? start, end), l) };
}

/** The words of every condition in the sentence, from its marker to where that thought ends. A clock time or a day with “before” is a time, not a condition. */
export function conditionsIn(text: string, l: CheckLanguage, times: { start: number; end: number }[] = []) {
  const clauses = clausesOf(text, l), out: { start: number; end: number }[] = [], says = (a: number, b: number, m: { start: number; end: number }) => termsOf(`${text.slice(a, Math.max(a, m.start))} ${text.slice(Math.min(b, m.end), b)}`, l, { numbers: true }).size > 0;
  const t = tokensOf(text), nums = numbersIn(text, l), timed = (s: string) => [AM, PM, NIGHT, NOON, TIMEWORD].some((r) => has(r, s, l)) || isA(s, l, "day");
  // “Before 4 in the afternoon”, “4 बजे के बाद”: a clock time or a day right beside the word, whoever found it or didn't.
  const clock = (m: { start: number; end: number }) => {
    if (l !== "en-IN") { const p = t.filter((x) => x.end <= m.start).at(-1); return !!p && (timed(p.text) || nums.some((n) => n.end === p.end)); }
    const next = t.find((x) => x.start >= m.end && x.text !== "the"), n = next && nums.find((x) => x.start === next.start), then = n ? t.find((x) => x.start >= n.end && !/^(?:in|the|at|on)$/.test(x.text)) : undefined;
    return !!next && (timed(next.text) || (!!n && (!!n.clock || !then || timed(then.text) || isSmall(then.text, l) || !clauses.some((c) => inside(n, c) && inside(then, c)))));
  };
  // “Later” and “after that” only say what comes next. “Only then” (तभी, అప్పుడే) still ties it to what was said before.
  const next = (m: { text: string; start: number; end: number }) => (l === "hi-IN" && /^बाद$/u.test(m.text) && /^\s*में(?![\p{L}\p{M}])/u.test(text.slice(m.end))) || (/^(?:बाद|तब|తర్వాత|తరువాత|అప్పుడు)$/u.test(m.text) && !text.slice(clauses.find((c) => m.start >= c.start && m.start < c.end)?.start ?? 0, m.start).trim());
  for (const [marks, first] of [[finds(WHEN, text, l), true], [finds(DONE, text, l), false]] as const) for (const m of marks) {
    if (clock(m) || (!first && next(m)) || times.some((t) => m.start < t.end && m.end > t.start)) continue;
    let i = clauses.findIndex((c) => m.start >= c.start && m.start < c.end); if (i < 0) i = clauses.findLastIndex((c) => c.end <= m.start);
    const c = clauses[i] ?? { start: 0, end: text.length }; let start = first ? m.start : Math.min(c.start, m.start), end = first ? Math.max(c.end, m.end) : m.end;
    // “I check it, and only then …”: what it depends on was said just before.
    if (!says(start, end, m) || (first && /then$/i.test(m.text))) { start = says(c.start, m.start, m) ? c.start : (clauses[i - 1]?.start ?? c.start); if (first && /then$/i.test(m.text)) end = m.end; }
    if (end - start > 120) { if (first) end = start + 120; else start = end - 120; }
    const over = out.find((x) => start < x.end && end > x.start && Math.max(end, x.end) - Math.min(start, x.start) <= 120); if (over) { over.start = Math.min(start, over.start); over.end = Math.max(end, over.end); } else out.push({ start, end });
  }
  return out;
}
/** Where, as far as our own words know it: a place, a side, or both. “The back gate”, “गेट के पीछे”, “on the left”. */
export function placesIn(text: string, l: CheckLanguage) {
  const t = tokensOf(text), out: { start: number; end: number }[] = [], clauses = clausesOf(text, l), side = (i: number) => !!t[i] && isA(t[i]!.text, l, "side") && !(l === "en-IN" && ((t[i]!.text === "right" && /^(?:away|now|after|before)$/.test(t[i + 1]?.text ?? "")) || (t[i]!.text === "left" && /^(?:is|are|was|over)$/.test(t[i - 1]?.text ?? "")))), nums = numbersIn(text, l), counted = (i: number) => nums.some((n) => i > 0 && n.end === t[i - 1]!.end && n.end <= t[i]!.start) && !nums.some((n) => t[i + 1] && n.start === t[i + 1]!.start);
  // “4 windows”: straight after a number it is counted, and says nothing about where.
  const where = (i: number) => !!t[i] && ((isPlace(t[i]!.text, l) && !counted(i)) || side(i));
  const near = (a: number, b: number) => clauses.some((c) => inside(t[a]!, c) && inside(t[b]!, c)) && !nums.some((x) => x.start >= t[a]!.end && x.end <= t[b]!.start);
  for (let i = 0; i < t.length; i++) {
    if (!where(i)) continue; const from = i; let last = i;
    for (let k = i + 1; k < t.length && k <= last + 3 && near(i, k); k++) { if (where(k)) last = k; else if (!isSmall(t[k]!.text, l)) break; }
    // “The back verandah”: a side of something we don't know by name.
    if (![...Array(last - from + 1).keys()].some((k) => isPlace(t[from + k]!.text, l))) for (let k = last + 1; k <= last + 2 && t[k] && near(i, k); k++) if (!isSmall(t[k]!.text, l)) { if (!isA(t[k]!.text, l, "action", "use") && !unitOf(t[k]!.text, l)) last = k; break; }
    out.push({ start: t[from]!.start, end: t[last]!.end }); i = last;
  }
  return out;
}

export type Found = { kind: string; quote: string; about: string | null };
/** Keeps only parts that are really in the sentence, each one once, and adds a condition or a known place that nobody listed. What is dropped leaves its number or its “don't” without an owner, and that shows. */
export function checkFacts(text: string, l: CheckLanguage, found: Found[]): { facts: Fact[]; dropped: number } {
  const facts: Fact[] = [], used: (Reading & { claims: string })[] = []; let dropped = 0;
  const trim = (s: string) => clean(s).replace(/^[\s"“”,.;:]+|[\s"“”,.;:।]+$/g, "");
  // Conditions are always cut by our own rules, so that one side never holds more of the sentence than the other.
  for (const f of found.filter((x) => x.kind !== "condition").slice(0, 24)) {
    const kind = (["quantity", "item", "size", "place", "time", "dont", "condition"] as const).find((k) => k === f.kind), quote = trim(f.quote), at = quote ? plainAt(text, quote) : -1, drop = () => { dropped++; };
    if (!kind || at < 0 || quote.length > 120 || facts.length >= MAX_FACTS) { drop(); continue; }
    let about = f.about ? trim(f.about) : null;
    const c = clausesOf(text, l).filter((x) => x.end > at && x.start < at + quote.length), sentence = { start: c[0]?.start ?? 0, end: c.at(-1)?.end ?? text.length }, a = about ? plainAt(text, about, sentence.start) : -1;
    if (about && (a < 0 || a + about.length > sentence.end || about.length > 80)) { drop(); continue; }
    if (about && kind === "quantity") {
      // The thing counted must stand beside its number, with no other number in between.
      const nums = numbersIn(text, l), mine = nums.filter((x) => x.start >= at && x.end <= at + quote.length), other = nums.filter((x) => !mine.includes(x) && inside(x, sentence)), end = a + about.length;
      if (!mine.length || other.some((x) => (x.start >= mine.at(-1)!.end && x.end <= a) || (x.end <= mine[0]!.start && x.start >= end) || (end <= mine[0]!.start && x.end <= a && l !== "te-IN"))) { drop(); continue; }
    }
    if (kind !== "quantity" && kind !== "dont" && kind !== "time") about = null;
    const r = readFact({ id: `f${facts.length + 1}`, kind, quote: text.slice(at, at + quote.length), about }, text, l, used.filter((u) => u.fact.kind === kind));
    const negated = kind !== "dont" || negationsIn(text, l).some((n) => r && inside(n, r));
    if (!r || !negated || (kind === "quantity" && !r.nums.length) || (kind === "time" && !r.clock && !r.terms.size) || (kind === "dont" && !r.terms.size) || ((kind === "item" || kind === "place") && !r.terms.size && !r.nums.length)) { drop(); continue; }
    // One number has one owner. A size, a time or a place says more about it than a plain count.
    const rank = (k: FactKind) => (k === "quantity" ? 1 : k === "item" || k === "dont" ? 0 : 2), clash = used.findIndex((u) => rank(u.fact.kind) > 0 && rank(kind) > 0 && u.nums.some((x) => r.nums.some((y) => x.start === y.start)));
    const twin = used.some((u) => u.fact.kind === kind && u.start === r.start && u.end === r.end);
    if (twin) continue;
    if (clash >= 0) { if (rank(kind) <= rank(used[clash]!.fact.kind)) { drop(); continue; } facts.splice(clash, 1); used.splice(clash, 1); dropped++; }
    facts.push(r.fact); used.push({ ...r, claims: kind });
  }
  const add = (kind: FactKind, x: { start: number; end: number }) => { if (facts.length >= MAX_FACTS) { dropped++; return; } const r = readFact({ id: `f${facts.length + 1}`, kind, quote: text.slice(x.start, x.end), about: null }, text, l); if (r) { facts.push(r.fact); used.push({ ...r, claims: kind }); } };
  for (const x of conditionsIn(text, l, used.filter((u) => u.fact.kind === "time"))) add("condition", x);
  for (const x of placesIn(text, l)) if (!used.some((u) => (x.start < u.end && x.end > u.start) || (u.fact.about && u.fact.about.includes(text.slice(x.start, x.end))))) add("place", x);
  return { facts: facts.map((f, i) => ({ ...f, id: `f${i + 1}` })), dropped };
}

export type Read = { text: string; language: CheckLanguage; readings: Reading[]; /** What no part explains. */ stray: { why: Why; quote: string }[] };
export function readSide(side: { text: string; language: CheckLanguage; facts: Fact[] }): Read {
  const text = clean(side.text), l = side.language, readings: Reading[] = [];
  for (const f of side.facts) { const r = readFact(f, text, l, readings.filter((x) => x.fact.kind === f.kind)); if (r) readings.push(r); }
  const stray: Read["stray"] = [], around = (x: { start: number; end: number }) => { const c = clausesOf(text, l).find((k) => inside(x, k)); return (c && c.end - c.start <= 60 ? text.slice(c.start, c.end) : text.slice(x.start, x.end)).trim(); };
  for (const x of numbersIn(text, l)) if (!readings.some((r) => inside(x, r))) stray.push({ why: "loose", quote: text.slice(x.start, x.end) });
  for (const x of negationsIn(text, l)) if (!readings.some((r) => r.fact.kind === "dont" && inside(x, r))) stray.push({ why: "extrano", quote: around(x) });
  for (const x of finds(ELSE, text, l)) stray.push({ why: "condition", quote: around(x) });
  // Found by nobody, or no room left for it.
  for (const x of conditionsIn(text, l, readings.filter((r) => r.fact.kind === "time"))) if (!readings.some((r) => r.fact.kind === "condition" && x.start < r.end && x.end > r.start)) stray.push({ why: "condition", quote: text.slice(x.start, x.end) });
  return { text, language: l, readings, stray };
}

/** Words of the sentence that no part covers, in their order. */
export const leftOver = (r: Read) => tokensOf(r.text).filter((t) => !isSmall(t.text, r.language) && !isA(t.text, r.language, "use") && !r.readings.some((x) => inside(t, x) || (x.fact.about && x.fact.about.toLowerCase().includes(t.text))) && !numbersIn(r.text, r.language).some((n) => inside(t, n)));
/** The same, as they were written. They are shown, so nobody thinks a rule checked them. */
export const unread = (r: Read): string[] => leftOver(r).filter((t) => !isA(t.text, r.language, "action")).map((t) => r.text.slice(t.start, t.end)).filter((w, i, all) => all.indexOf(w) === i);

export type Blocker = { id: string | null; why: Why; quote: string };
/** What the person who gives the instruction has to make clearer before it goes any further. */
export function blockers(r: Read): Blocker[] {
  const out: Blocker[] = r.readings.flatMap((x): Blocker[] => {
    const add = (why: Why) => [{ id: x.fact.id, why, quote: x.quote }];
    if (x.fact.kind === "condition") return has(STOP, x.quote, r.language) ? add("condition") : [];
    if (x.forget) return add("either"); if (x.numbers.length > 1 && NUMERIC.concat("place").includes(x.fact.kind)) return add(x.rough || JOINED.test(r.text.slice(x.nums[0]!.end, x.nums[1]!.start)) ? "rough" : "two");
    if (x.rough) return add("rough"); if (x.fact.kind === "time" && x.clock && !x.half) return add("noday"); if (x.fact.kind === "size" && !x.numbers.length && !termsOf(x.quote, r.language).size) return add("nonumber");
    if (x.fact.kind === "quantity" && !x.terms.size && !x.unit) return add("loose");
    return [];
  });
  out.push(...r.stray.map((s) => ({ id: null, ...s })));
  return out.length || r.readings.length ? out : [{ id: null, why: "nothing", quote: "" }];
}
