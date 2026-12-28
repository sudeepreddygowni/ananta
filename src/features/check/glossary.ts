import type { CheckLanguage } from "@/schemas/check";
import { clean, numbersIn, tokensOf } from "./numbers";

/**
 * A short list of everyday words that mean the same in three languages. It is not a dictionary and not complete.
 * A word that isn't here is never guessed: across languages it stays open until both people say it means the same.
 * Hindi and Telugu are drafts that no fluent reader has checked.
 */
type Kind = "colour" | "side" | "thing" | "day" | "action" | "use";
const c = (s: string) => new RegExp(`^(?:${s.normalize("NFC")})`, "iu");
const e = (s: string) => new RegExp(`^(?:${s})$`, "i");
/** English words are matched whole. Hindi and Telugu words are matched from their beginning, because their endings change. */
const LIST: [id: string, kind: Kind, en: RegExp, hi: RegExp, te: RegExp][] = ([
  ["blue", "colour", "blue", "नील[ेाी]", "నీల|నీలి"], ["red", "colour", "red", "लाल", "ఎర్ర|ఎరుపు"], ["green", "colour", "green", "हर[ेाी]$", "పచ్చ|ఆకుపచ్చ"], ["white", "colour", "white", "सफ़ेद|सफेद", "తెల్ల|తెలుపు"], ["black", "colour", "black", "काल[ेाी]", "నల్ల|నలుపు"], ["yellow", "colour", "yellow", "पील[ेाी]", "పసుపు"], ["brown", "colour", "brown", "भूर[ेाी]", "గోధుమ రంగు"], ["pink", "colour", "pink", "गुलाबी", "గులాబీ"],
  ["shirt", "thing", "shirts?", "कमीज़|कमीज|शर्ट", "చొక్కా|షర్ట్"], ["trouser", "thing", "trousers?|pants?", "पतलून|पैंट", "ప్యాంట్"], ["kurta", "thing", "kurtas?", "कुर्त", "కుర్తా"], ["cloth", "thing", "cloths?|fabrics?", "कपड़", "గుడ్డ|బట్ట"], ["roll", "thing", "rolls?", "रोल", "రోల్|రోలు"], ["thread", "thing", "threads?", "धाग", "దారం|దారా"], ["button", "thing", "buttons?", "बटन", "బటన్|గుండీ"], ["collar", "thing", "collars?", "कॉलर", "కాలర్"], ["sleeve", "thing", "sleeves?", "आस्तीन|बाजू", "చేతుల"],
  ["rice", "thing", "rice", "चावल", "బియ్య|అన్నం"], ["dal", "thing", "dal|daal|lentils?", "दाल", "పప్పు"], ["sugar", "thing", "sugar", "चीनी|शक्कर", "చక్కెర|పంచదార"], ["salt", "thing", "salt", "नमक", "ఉప్పు"], ["onion", "thing", "onions?", "प्याज़|प्याज", "ఉల్లి"], ["potato", "thing", "potato(?:es)?", "आलू", "బంగాళాదుంప|ఆలుగడ్డ"], ["vegetable", "thing", "vegetables?", "सब्ज़ी|सब्जी|सब्ज़ि|सब्जि", "కూరగాయ"], ["water", "thing", "water", "पानी", "నీళ్ల|నీరు|నీళ్లు|నీటి"], ["milk", "thing", "milk", "दूध", "పాలు|పాల$"],
  ["plate", "thing", "plates?", "प्लेट|थाली", "ప్లేట్|పళ్ళె|పళ్లె"], ["glass", "thing", "glass(?:es)?", "गिलास|ग्लास", "గ్లాస"], ["chair", "thing", "chairs?", "कुर्सी|कुर्सि", "కుర్చీ"], ["table", "thing", "tables?", "मेज़|मेज|टेबल", "బల్ల|టేబుల్"], ["file", "thing", "files?", "फ़ाइल|फाइल", "ఫైల్"], ["brick", "thing", "bricks?", "ईंट", "ఇటుక"], ["door", "thing", "doors?", "दरवाज़|दरवाज", "తలుపు"], ["window", "thing", "windows?", "खिड़की|खिड़कि", "కిటికీ"], ["order", "thing", "orders?", "ऑर्डर", "ఆర్డర్"],
  ["kitchen", "thing", "kitchens?", "रसोई", "వంటగది"], ["room", "thing", "rooms?", "कमर[ेाो]", "గది"], ["gate", "thing", "gates?", "गेट", "గేట"], ["floor", "thing", "floors?", "मंज़िल|मंजिल", "అంతస్తు"], ["store", "thing", "stores?|storeroom|godowns?|warehouses?", "गोदाम|स्टोर", "గోదాం|స్టోర్"], ["counter", "thing", "counters?", "काउंटर", "కౌంటర్"], ["hall", "thing", "halls?", "हॉल", "హాల"], ["shop", "thing", "shops?", "दुकान", "షాప|దుకాణ"], ["office", "thing", "offices?", "दफ़्तर|दफ्तर|ऑफ़िस|ऑफिस", "ఆఫీస|కార్యాలయ"], ["shelf", "thing", "shel(?:f|ves)", "शेल्फ़|शेल्फ|अलमारी", "అల్మారా|షెల్ఫ"], ["corner", "thing", "corners?", "कोन[ेाो]", "మూల"], ["yard", "thing", "yards?|courtyard", "आँगन|आंगन", "ప్రాంగణ|పెరడు|పెరట"], ["wall", "thing", "walls?", "दीवार", "గోడ"], ["road", "thing", "roads?|streets?", "सड़क", "రోడ్డు|వీధి"], ["market", "thing", "markets?", "बाज़ार|बाजार", "మార్కెట|బజార"], ["house", "thing", "houses?|home", "घर$|घरों", "ఇల్లు|ఇంటి|ఇంట్లో"], ["lift", "thing", "lifts?|elevators?", "लिफ़्ट|लिफ्ट", "లిఫ్ట"], ["entrance", "thing", "entrances?", "प्रवेश", "ప్రవేశ"],
  // Where, on or beside something. Two of these that differ never mean the same place.
  ["front", "side", "front", "सामने|आगे|अगल[ेाी]", "ముందు|ఎదురు|ఎదుట"], ["back", "side", "back|rear|behind", "पीछे|पिछल", "వెనక|వెనుక"], ["left", "side", "left", "बाएँ|बाएं|बायें|बाईं|बायीं|बाई", "ఎడమ"], ["right", "side", "right", "दाएँ|दाएं|दायें|दाईं|दायीं|दाहिन", "కుడి"], ["top", "side", "top|upper|above|upstairs", "ऊपर", "పైన|పై$|పైభాగ|పైకి"], ["bottom", "side", "bottom|lower|below|under|underneath|beneath|downstairs", "नीचे|निचल", "కింద|క్రింద|దిగువ"], ["inside", "side", "inside|indoors|inner", "अंदर|अन्दर|भीतर", "లోపల"], ["outside", "side", "outside|outdoors|outer", "बाहर", "బయట|వెలుపల"], ["middle", "side", "middle|cent(?:re|er)", "बीच", "మధ్యలో|నడుమ"],
  ["north", "side", "north(?:ern)?", "उत्तर", "ఉత్తర"], ["south", "side", "south(?:ern)?", "दक्षिण", "దక్షిణ"], ["east", "side", "east(?:ern)?", "पूर्व|पूरब", "తూర్పు"], ["west", "side", "west(?:ern)?", "पश्चिम", "పడమర|పశ్చిమ"],
  ["today", "day", "today", "आज", "ఈరోజు|నేడు"], ["tomorrow", "day", "tomorrow", "कल", "రేపు|రేపటి"], ["mon", "day", "monday", "सोमवार", "సోమవారం"], ["tue", "day", "tuesday", "मंगलवार", "మంగళవారం"], ["wed", "day", "wednesday", "बुधवार", "బుధవారం"], ["thu", "day", "thursday", "गुरुवार|बृहस्पतिवार", "గురువారం"], ["fri", "day", "friday", "शुक्रवार", "శుక్రవారం"], ["sat", "day", "saturday", "शनिवार", "శనివారం"], ["sun", "day", "sunday", "रविवार|इतवार", "ఆదివారం"],
  ["wash", "action", "wash(?:es|ed|ing)?", "धो", "కడ[గుి]"], ["cut", "action", "cut(?:s|ting)?", "काट", "కత్తిరి|కోయ|కోసి"], ["sew", "action", "sew(?:s|n|ed|ing)?|stitch(?:es|ed|ing)?", "सिल|सीन|सिए", "కుట్ట|కుట్టు"], ["open", "action", "open(?:s|ed|ing)?", "खोल", "తెర[వుి]"], ["close", "action", "clos(?:e|es|ed|ing)|shut", "बंद", "మూ[యస]"], ["mix", "action", "mix(?:es|ed|ing)?", "मिला", "కలప|కలుప"], ["pack", "action", "pack(?:s|ed|ing)?", "पैक", "ప్యాక్"], ["clean", "action", "clean(?:s|ed|ing)?", "साफ़|साफ", "శుభ్ర"],
  ["start", "action", "start(?:s|ed|ing)?|begin(?:s|ning)?", "शुरू", "మొదల|ప్రారంభ"], ["finish", "action", "finish(?:es|ed|ing)?|complete[ds]?|done|ready", "पूर[ेाी]$|ख़त्म|खत्म|तैयार", "పూర్తి|ముగి|సిద్ధ"], ["send", "action", "send(?:s|ing)?|deliver(?:s|ed|ing)?", "भेज|पहुँचा|पहुंचा", "పంప|పంపి"],
  ["bring", "action", "bring(?:s|ing)?|brought|fetch(?:es|ed|ing)?", "ला(?:इए|इये|ओ|ऊँ|ऊं|एँ|एं|ना|नी|ने|कर)|ले आ", "తీసుకుర|తీసుకొస|తీసుకొచ్చ|తెస్త|తెచ్చ|తేవ"], ["put", "action", "put(?:s|ting)?|leav(?:e|es|ing)|plac(?:e|es|ed|ing)|keep(?:s|ing)?|kept", "रख", "పెట్ట[^ె]|పెట్టం|పెడ|ఉంచ"], ["pay", "action", "pay(?:s|ing|ment)?|paid", "भुगतान", "చెల్లి"], ["check", "action", "check(?:s|ed|ing)?|inspect(?:s|ed|ing)?", "जाँच|जांच|चेक", "తనిఖీ|పరిశీలి"],
  // Said about a thing without adding what is done to it: “don't use the red roll” and “I won't touch the red roll”.
  ["use", "use", "us(?:e|es|ed|ing)|touch(?:es|ed|ing)?|tak(?:e|es|ing)|pick|handle", "इस्तेमाल|इस्तमाल|उपयोग|छू|छु|ले$|लेन|लीजि|लूँग|लूंग|लेंग", "వాడ|వాడు|వాడొ|ముట్టు|తాక|తీసుకో|తీసుకె|తీసుకువె|ఉపయోగి"],
] as [string, Kind, string, string, string][]).map(([id, kind, en, hi, te]) => [id, kind, e(en), c(hi), c(te)]);
const COLUMN: Record<CheckLanguage, 2 | 3 | 4> = { "en-IN": 2, "hi-IN": 3, "te-IN": 4 };
export const known = (word: string, l: CheckLanguage) => LIST.find((r) => r[COLUMN[l]].test(word)) ?? null;
/** Rooms, buildings and the like: where something is, unless a number stands before it. */
const PLACES = new Set(["kitchen", "room", "gate", "floor", "table", "store", "counter", "hall", "shop", "office", "shelf", "corner", "yard", "wall", "road", "market", "house", "lift", "entrance", "door", "window"]);
export const isPlace = (word: string, l: CheckLanguage) => PLACES.has(known(word, l)?.[0] ?? "");
export const isA = (word: string, l: CheckLanguage, ...kinds: Kind[]) => { const k = known(word, l); return !!k && kinds.includes(k[1]); };

const set = (s: string) => new Set(s.normalize("NFC").split(" "));
/** Words that carry nothing to compare. */
const SMALL: Record<CheckLanguage, Set<string>> = {
  "en-IN": set("the a an of in on to for from with at by near beside next side yes ok okay sure sir madam thanks thank understood and or then i i'll i'm we we'll you your my me us it them they this that these those is are be am will shall would must should have has need please go going get do does doing not no don't won't make sure all any some just also now there here so as into up out before after until till o'clock before number no than but if only work"),
  "hi-IN": set("पास बगल तरफ़ तरफ ओर जी हाँ हां ठीक अच्छा का की के को से में पर है हैं हूँ हूं मुझे मैं हम हमें आप आपको यह ये वह वे इस उस इन उन और या फिर भी ही तो सब सारे सभी करना करनी करने करो करें कीजिए करूँगा करूँगी करूंगा करूंगी करेंगे कर है। होना होनी चाहिए लेना लेनी लेने लीजिए लूँगा लूँगी दीजिए देना देनी जाना जानी जाइए मत नहीं न ना बिना पहले बाद तक बजे वाला वाली वाले नंबर अपना अपनी एक काम"),
  "te-IN": set("దగ్గర పక్కన వైపు సరే అవును అండి ఈ ఆ నేను మేము మీరు నాకు మాకు మీకు అది ఇది అవి ఇవి మరియు కానీ లేదా కూడా అన్నీ అన్ని చేయండి చేయాలి చేస్తాను చేస్తాం చేయను ఉండాలి ఉంది ఉన్నాయి దయచేసి వద్దు కాదు లోపు ముందు తర్వాత గంటల గంటలు గంటలకు నంబర్ తో లో కి కు ను ఒక పని"),
};
/** Units of measure and of counting, in one form. */
const UNITS: [string, RegExp, RegExp, RegExp][] = ([
  ["kilo", "kilos?|kgs?|kilograms?", "किलो|किग्रा", "కిలో|కేజీ"], ["gram", "grams?|gms?", "ग्राम", "గ్రాము|గ్రాముల"], ["litre", "lit(?:re|er)s?", "लीटर", "లీటర"], ["metre", "met(?:re|er)s?", "मीटर", "మీటర"], ["inch", "inch(?:es)?", "इंच", "అంగుళ"], ["packet", "packets?|packs", "पैकेट", "ప్యాకెట"], ["bag", "bags?|sacks?", "बोरी|बोरि|बोरे|थैल", "బస్తా|సంచ"], ["box", "box(?:es)?|cartons?", "डिब्ब|पेटी|पेटि|बक्स", "పెట్టె|డబ్బా|బాక్స"], ["piece", "pieces?|pcs", "पीस|टुकड़", "ముక్క|పీస"], ["pair", "pairs?", "जोड़[ीेा]", "జత"], ["minute", "minutes?|mins?", "मिनट", "నిమిష"], ["hour", "hours?|hrs?", "घंट", "గంటసేపు"],
] as [string, string, string, string][]).map(([id, en, hi, te]) => [id, e(en), c(hi), c(te)]);
export const unitOf = (word: string, l: CheckLanguage) => UNITS.find((u) => u[(COLUMN[l] - 1) as 1 | 2 | 3].test(word))?.[0] ?? null;
export const isSmall = (word: string, l: CheckLanguage) => SMALL[l].has(word) || /^\d/.test(word);

/** What an unknown word is without its ending, so that “crates” and “crate” are one word. It never joins two different words into one meaning. */
const stem = (w: string, l: CheckLanguage) => (l === "en-IN" ? w.replace(/'s$/, "").replace(/(?<=[a-z]{3})(?:es|s)$/, "") : l === "hi-IN" ? w.replace(/(?<=.{2})[ािीुूेैोौंँ]+$/u, "") : w.replace(/(?<=.{3})(?:లను|లు|ల|ను|ని|తో|లో|కి|కు)$/u, "").replace(/(?<=.{2})[ాిీుూెేైొోౌ]+$/u, ""));

/** “Behind the gate” is not “the back gate”. In Hindi and Telugu the word is the same, and only its place in the phrase tells them apart. */
const beyond = (t: { text: string }[], i: number, l: CheckLanguage) => (l === "en-IN" ? t[i]!.text === "behind" || (t[i]!.text === "front" && t[i - 1]?.text === "in" && t[i + 1]?.text === "of") : l === "hi-IN" ? /^(?:के|से|की)$/.test(t[i - 1]?.text ?? "") : i > 0 && isPlace(t[i - 1]!.text, l) && !(t[i + 1] && isPlace(t[i + 1]!.text, l)));

export type Term = { key: string; kind: Kind | "word" | "number" };
/** The words that matter in a phrase. Known ones by meaning, the others as they are. */
export function termsOf(phrase: string, l: CheckLanguage, options: { numbers?: boolean; use?: boolean } = {}): Map<string, Term["kind"]> {
  const text = clean(phrase), nums = numbersIn(text, l), out = new Map<string, Term["kind"]>();
  for (const x of options.numbers ? nums : []) out.set(`#${x.value}`, "number");
  const all = tokensOf(text);
  for (const [i, t] of all.entries()) {
    if (nums.some((x) => t.start >= x.start && t.end <= x.end)) continue;
    const k = known(t.text, l);
    if (k) { if (k[1] !== "use" || options.use) out.set(`@${k[0]}${k[1] === "side" && beyond(all, i, l) ? "~" : ""}`, k[1]); continue; }
    const u = unitOf(t.text, l);
    if (u) { if (u !== "piece") out.set(`@${u}`, "thing"); } else if (!isSmall(t.text, l)) out.set(stem(t.text, l), "word");
  }
  return out;
}
export type Likeness = "same" | "less" | "more" | "other" | "unknown";
/** Whether two phrases name the same thing. “Other” only when both use known words that can't both be meant. */
export function alike(a: Map<string, Term["kind"]>, b: Map<string, Term["kind"]>): Likeness {
  const inB = [...a.keys()].filter((k) => b.has(k)).length;
  if (inB === a.size && inB === b.size) return a.size ? "same" : "unknown";
  if (!b.size) return "less";
  for (const kind of ["side", "colour", "day", "number", "thing", "action"] as const) {
    const x = [...a].filter(([, k]) => k === kind).map(([k]) => k), y = [...b].filter(([, k]) => k === kind).map(([k]) => k);
    if (x.length && y.length && !x.some((k) => y.includes(k))) return "other";
  }
  if (inB === b.size) return "less";
  if (inB === a.size && a.size) return "more";
  return "unknown";
}
