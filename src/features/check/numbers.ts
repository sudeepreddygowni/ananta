import type { CheckLanguage } from "@/schemas/check";

/** Numbers and words, with the place each one stands. Fixed rules only. A number word it doesn't know is left alone, and that part then stays open. */
export type Token = { text: string; start: number; end: number };
export type Num = { value: number; /** Set when it can only be, or could be, a time of day. */ clock: { h: number; m: number } | null; start: number; end: number };

/** One spelling for the same letters. Digits of Indian scripts become ordinary ones, each in its own place. */
export const clean = (text: string) => text.normalize("NFC").replace(/[’‘`]/g, "'").replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0xc66)).replace(/\s+/g, " ").trim();
export const tokensOf = (text: string): Token[] => [...text.matchAll(/\d+(?:[.:,]\d+)*|[\p{L}\p{M}\u200c\u200d']+/gu)].map((m) => ({ text: m[0].toLowerCase().replace(/[\u200c\u200d]/g, "").replace(/^'+|'+$/g, ""), start: m.index, end: m.index + m[0].length }));

const n = (s: string) => s.normalize("NFC");
/** 0 to 99. Hindi has a word of its own for every one of them. */
export const HINDI = n("शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे").split(" ");
const TE_ONES = n("సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది").split(" "), TE_TENS = n("ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై").split(" ");
export const telugu = (x: number) => (x < 20 ? TE_ONES[x]! : [TE_TENS[Math.floor(x / 10) - 2]!, ...(x % 10 ? [TE_ONES[x % 10]!] : [])].join(" "));
const EN = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), EN_TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const table = (...lists: [string[], (i: number) => number][]) => new Map(lists.flatMap(([l, f]) => l.map((w, i) => [w, f(i)] as [string, number])));
const more = (m: Map<string, number>, words: Record<string, number>) => { for (const [w, v] of Object.entries(words)) m.set(n(w), v); return m; };
const WORDS: Record<CheckLanguage, Map<string, number>> = {
  "en-IN": more(table([EN, (i) => i], [EN_TENS, (i) => (i + 2) * 10]), { fourty: 40 }),
  "hi-IN": more(table([HINDI, (i) => i]), { "पांच": 5, "छः": 6, "छे": 6, "छ": 6, "पन्द्रह": 15, "पंद्रा": 15, "सतरह": 17, "अट्ठारह": 18, "अठाईस": 28, "उन्तीस": 29, "इकत्तीस": 31, "चौतीस": 34, "पैतीस": 35, "सैतीस": 37, "उन्तालीस": 39, "चौवालीस": 44, "अठावन": 58, "छाछठ": 66 }),
  "te-IN": more(table([TE_ONES, (i) => i], [TE_TENS, (i) => (i + 2) * 10]), { "ఒక": 1, "అయిదు": 5, "పధ్నాలుగు": 14, "పదునాలుగు": 14, "పదునారు": 16, "పదిహేడూ": 17, "పద్దెనిమిదీ": 18, "పందొమ్మిది": 19, "యాబై": 50, "డెభై": 70, "తొంబై": 90 }),
};
const TIMES: Record<CheckLanguage, Map<string, number>> = {
  "en-IN": new Map([["hundred", 100], ["thousand", 1000], ["dozen", 12]]), "hi-IN": more(new Map(), { "सौ": 100, "हज़ार": 1000, "हजार": 1000, "दर्जन": 12 }),
  "te-IN": more(new Map(), { "వంద": 100, "వందల": 100, "వందలు": 100, "నూట": 100, "నూరు": 100, "వెయ్యి": 1000, "వేలు": 1000, "వేల": 1000, "డజను": 12, "డజన్": 12, "డజన్ల": 12, "డజన్లు": 12 }),
};
/** “Give” in Hindi is spelled like “two”, and “one” in English often stands for a thing. */
const GIVING = new Set(n("कर दे काट रख ला भेज लगा बना धो बाँध बांध पैक छोड़ डाल हटा बता निकाल पहुँचा पहुंचा ले हो उठा सिल मोड़ जोड़ गिन बंद खोल").split(" ")), NUMBERED = new Set(n("नंबर रसोई साइज़ साइज कमरा कमरे गेट मंज़िल मंजिल लाइन मेज़").split(" "));
const NOT_COUNTING = new Set("the this that no any each every which another some red blue green white black big small other last next right wrong old new".split(" ")), AFTER_ONE = new Set("is was i we you will in on at of and or by for with to from".split(" "));
const FRACTION: Record<string, (x: number) => number> = { [n("साढ़े")]: (x) => x + 0.5, [n("सवा")]: (x) => x + 0.25, [n("पौने")]: (x) => x - 0.25 };
const toClock = (x: number) => ({ h: Math.floor(x), m: Math.round((x % 1) * 60) });
const TE_HALF = n("న్నర"), TE_AT = n("ింటి");
/** “Half past four” and “at four” are single words in Telugu, made from the number. */
const TE_CLOCK = [...WORDS["te-IN"]].filter(([, v]) => v > 0 && v <= 12).flatMap(([k, v]): [string, number][] => { const cut = k.slice(0, -1); return k.endsWith("ు") ? [[k + TE_HALF, v], [cut + n("ున్నర"), v], [cut + TE_AT, v]] : [[k + TE_HALF, v], [cut + TE_AT, v]]; });

export function numbersIn(text: string, language: CheckLanguage): Num[] {
  const t = tokensOf(text), words = WORDS[language], times = TIMES[language], out: Num[] = [];
  const near = (i: number, only = /^[\s-]$/) => i > 0 && i < t.length && only.test(text.slice(t[i - 1]!.end, t[i]!.start));
  const small = (i: number): number | null => {
    const w = t[i]?.text; if (w === undefined) return null;
    const v = words.get(w); if (v === undefined) return null;
    if (language === "en-IN" && v === 1) return near(i + 1, /^ $/) && !NOT_COUNTING.has(t[i - 1]?.text ?? "") && !AFTER_ONE.has(t[i + 1]!.text) ? 1 : null;
    if (language === "hi-IN" && v === 2 && w === "दो") return NUMBERED.has(t[i - 1]?.text ?? "") || (near(i + 1, /^ $/) && !(near(i, /^ $/) && GIVING.has(t[i - 1]!.text))) ? 2 : null;
    return v;
  };
  for (let i = 0; i < t.length; i++) {
    const w = t[i]!, from = w.start;
    // Times that are said as a fraction of an hour.
    if (language === "hi-IN" && FRACTION[w.text] && near(i + 1)) { const x = small(i + 1) ?? (/^\d+$/.test(t[i + 1]!.text) ? Number(t[i + 1]!.text) : null); if (x !== null) { const v = FRACTION[w.text]!(x); out.push({ value: v, clock: toClock(v), start: from, end: t[++i]!.end }); continue; } }
    if (language === "hi-IN" && (w.text === n("डेढ़") || w.text === n("ढाई"))) { const v = w.text === n("ढाई") ? 2.5 : 1.5; out.push({ value: v, clock: toClock(v), start: from, end: w.end }); continue; }
    if (language === "en-IN" && (w.text === "half" || w.text === "quarter") && /^(past|to)$/.test(t[i + 1]?.text ?? "")) {
      const x = words.get(t[i + 2]?.text ?? "") ?? (/^\d+$/.test(t[i + 2]?.text ?? "") ? Number(t[i + 2]!.text) : null), part = w.text === "half" ? 0.5 : 0.25;
      if (x !== null) { const v = t[i + 1]!.text === "past" ? x + part : x - part; out.push({ value: v, clock: toClock(v), start: from, end: t[i + 2]!.end }); i += 2; continue; }
    }
    if (language === "te-IN") {
      const stem = TE_CLOCK.find(([k]) => w.text.startsWith(k));
      if (stem) { const v = stem[1] + (w.text.includes("న్నర") ? 0.5 : 0); out.push({ value: v, clock: toClock(v), start: from, end: w.end }); continue; }
    }
    let value: number, clock: Num["clock"] = null, last = i, spoken = false;
    if (/^\d/.test(w.text)) {
      const time = /^(\d{1,2})[:.](\d{2})$/.exec(w.text); value = Number(/^\d{1,3}(,\d{2,3})+$/.test(w.text) ? w.text.replaceAll(",", "") : w.text.replace(/[:,].*$/, ""));
      if (Number.isNaN(value)) continue;
      if (time && Number(time[2]) < 60 && Number(time[1]) < 24) { clock = { h: Number(time[1]), m: Number(time[2]) }; if (w.text.includes(":")) value = clock.h + clock.m / 60; }
    } else {
      const v = small(i) ?? (times.has(w.text) ? 0 : null); if (v === null) continue;
      value = v; spoken = true;
      if (times.has(w.text)) last = i - 1;
    }
    // “Two dozen”, “one hundred and twenty”, “thirty-eight”.
    let total = 0, part = value, started = last === i;
    for (let j = last + 1; j < t.length; j++) {
      const joined = j === i || near(j), k = t[j]!.text, by = times.get(k);
      if (joined && by !== undefined) { part = (started && part ? part : 1) * by; total += part; part = 0; started = true; last = j; spoken = true; continue; }
      const and = language === "en-IN" && k === "and" && total > 0 && near(j) && near(j + 1), next = and ? j + 1 : j, x = (joined || and) && (spoken || total) ? small(next) : null;
      if (x === null || x === 0) break;
      if (part === 0 && total > 0 && x < total) { part = x; last = next; j = next; continue; }
      if (part >= 20 && part % 10 === 0 && x < 10 && language !== "hi-IN") { part += x; last = next; j = next; continue; }
      break;
    }
    out.push({ value: total + part, clock, start: from, end: t[last]!.end }); i = last;
  }
  // “Four thirty”: an hour and its minutes, said one after the other.
  for (let i = 0; i + 1 < out.length; i++) { const a = out[i]!, b = out[i + 1]!; if (language === "en-IN" && a.value >= 1 && a.value <= 12 && [15, 30, 45].includes(b.value) && /^ $/.test(text.slice(a.end, b.start)) && !/\d/.test(text.slice(a.start, b.end))) out.splice(i, 2, { value: a.value + b.value / 60, clock: { h: a.value, m: b.value }, start: a.start, end: b.end }); }
  return out;
}
