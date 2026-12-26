import type { Language, Languages, ScenarioId, SessionSettings, Source, VoiceKey } from "@/schemas";

/**
 * One place that says what each language can do.
 * documented: Sarvam's public pages say so (read 25 December 2026). Nobody here has tried it.
 * undocumented: the public pages we read do not list it.
 * private: the documentation is not public, so this file does not say. The server reads the languages from its private configuration.
 * What has been tried is in SMOKE_TESTED and HUMAN_EVALUATED below, and nowhere else.
 */
export type Claim = "documented" | "undocumented" | "private";
type Entry = { code: string; name: string; native: string; html: string; speechToText: Claim; dialogue: Claim; stableVoice: Claim; latestVoice: Claim };

const full = (code: Language, name: string, native: string, html: string = code): Entry & { code: Language } =>
  ({ code, name, native, html, speechToText: "documented", dialogue: "documented", stableVoice: "documented", latestVoice: "private" });
const heardOnly = (code: string, name: string, native: string): Entry =>
  ({ code, name, native, html: code, speechToText: "documented", dialogue: "undocumented", stableVoice: "undocumented", latestVoice: "private" });

/** Dialogue: the model page says "10 most-spoken Indian languages + English" without naming them. We take them to be the ten the voices support. */
const CONVERSATIONAL = [
  full("en-IN", "English", "English"), full("hi-IN", "Hindi", "हिन्दी"), full("te-IN", "Telugu", "తెలుగు"), full("ta-IN", "Tamil", "தமிழ்"),
  full("kn-IN", "Kannada", "ಕನ್ನಡ"), full("ml-IN", "Malayalam", "മലയാളം"), full("bn-IN", "Bengali", "বাংলা"), full("mr-IN", "Marathi", "मराठी"),
  full("gu-IN", "Gujarati", "ગુજરાતી"), full("pa-IN", "Punjabi", "ਪੰਜਾਬੀ"), full("od-IN", "Odia", "ଓଡ଼ିଆ", "or-IN"),
];
export const INDIAN_LANGUAGES: Entry[] = [
  ...CONVERSATIONAL,
  heardOnly("as-IN", "Assamese", "অসমীয়া"), heardOnly("ur-IN", "Urdu", "اردو"), heardOnly("ne-IN", "Nepali", "नेपाली"), heardOnly("kok-IN", "Konkani", "कोंकणी"),
  heardOnly("ks-IN", "Kashmiri", "کٲشُر"), heardOnly("sd-IN", "Sindhi", "سنڌي"), heardOnly("sa-IN", "Sanskrit", "संस्कृतम्"), heardOnly("sat-IN", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ"),
  heardOnly("mni-IN", "Manipuri", "ꯃꯤꯇꯩꯂꯣꯟ"), heardOnly("brx-IN", "Bodo", "बड़ो"), heardOnly("mai-IN", "Maithili", "मैथिली"), heardOnly("doi-IN", "Dogri", "डोगरी"),
];
/** Mixed Hindi and English is a way of speaking, not a separate language. Sarvam documents it for all three steps. */
const MIXED = { ...full("hi-en", "Hindi and English", "हिन्दी + English", "hi-IN") };

const entryOf = (code: string) => (code === "hi-en" ? MIXED : INDIAN_LANGUAGES.find((l) => l.code === code));
export const languageName = (code: Language) => entryOf(code)!.name;
export const nativeName = (code: Language) => entryOf(code)!.native;
/** The tag browsers and screen readers need. Sarvam writes Odia as od-IN, the web writes or-IN. */
export const htmlLang = (code: Language) => entryOf(code)!.html;

/** Whether a voice is documented for a language. Documented is not the same as heard. `latest` is what the server's capabilities list. */
export const supports = (code: Language, voice: VoiceKey, latest: readonly Language[] = []) => (voice === "latest" ? latest.includes(code) : entryOf(code)!.stableVoice === "documented");

export function supportLevel(code: string): "voice" | "text" | "transcription-only" | "none" {
  const l = entryOf(code);
  if (!l) return "none";
  if (l.dialogue !== "documented") return l.speechToText === "documented" ? "transcription-only" : "none";
  return l.speechToText === "documented" && l.stableVoice === "documented" ? "voice" : "text";
}

/** Languages with hand-written fixture lines, so a conversation can run without a model. All but English are drafts. */
export const PLAYABLE = ["en-IN", "hi-IN", "hi-en", "te-IN"] as const satisfies readonly Language[];
/** Languages with written hints and feedback. Hindi and Telugu are drafts that a fluent reader has not checked. */
/** What one line can be translated into: not its own language, and none that we have written ourselves. The sample has only written lines. */
export const intoLanguages = (live: boolean, from: Language, written: readonly Language[] = []): Language[] => (live ? LANGUAGE_CODES : PLAYABLE).filter((l) => l !== from && !written.includes(l));
export const EXPLAINED_IN = ["en-IN", "hi-IN", "te-IN"] as const satisfies readonly Language[];
export type PlayableLanguage = (typeof PLAYABLE)[number];
export type ExplainedLanguage = (typeof EXPLAINED_IN)[number];
/** Every language a live conversation can use, in the order people see them. */
export const LANGUAGE_CODES: readonly Language[] = [...PLAYABLE, ...CONVERSATIONAL.map((l) => l.code).filter((c) => !(PLAYABLE as readonly Language[]).includes(c))];
export const isPlayable = (l: Language): l is PlayableLanguage => (PLAYABLE as readonly Language[]).includes(l);
export const isExplained = (l: Language): l is ExplainedLanguage => (EXPLAINED_IN as readonly Language[]).includes(l);

/** The first two scenarios have a sample conversation in four languages. The others have one in English, and need a live model for the rest. */
const inFour = (id?: ScenarioId) => !id || id === "interview" || id === "offer";
/** A conversation of the person's own has no sample: nobody could have written it before they told us about it. */
export const sampledIn = (id?: ScenarioId): readonly PlayableLanguage[] => (id === "own" ? [] : inFour(id) ? PLAYABLE : ["en-IN"]);
export const explainedInSample = (id?: ScenarioId): readonly ExplainedLanguage[] => (id === "own" ? [] : inFour(id) ? EXPLAINED_IN : ["en-IN"]);

/** Languages where one real request succeeded, per step. Add one only with its record named in docs/28-BUILD-LOG.md. */
export const SMOKE_TESTED: Partial<Record<Language, ("speech to text" | "conversation" | "released voice" | "latest voice")[]>> = Object.fromEntries(LANGUAGE_CODES.map((l) => [l, ["speech to text", "conversation", "released voice"]])); // experiments/integration/2026-12-25.md
/** Languages where a fluent person has judged the text or the voices. Add one only with evidence in experiments/. */
export const HUMAN_EVALUATED: Partial<Record<Language, string>> = {};
/** Documented by the provider, built here, tried once for real, judged by a person: four different claims. */
export const languageStatus = (code: Language) => ({
  documented: supportLevel(code) === "voice" || code === "hi-en",
  implemented: isPlayable(code) ? ("without a model" as const) : ("live only" as const),
  smokeTested: SMOKE_TESTED[code] ?? [],
  humanEvaluated: HUMAN_EVALUATED[code] ?? null,
});

type Preferences = Pick<SessionSettings, "language" | "inputLanguage" | "explanationLanguage" | "interfaceLanguage"> & { scenarioId?: ScenarioId };
/** `language` is what the character speaks. The other three stand on their own. */
export const resolveLanguages = (s: Preferences): Languages => ({
  interface: s.interfaceLanguage ?? "en-IN", input: s.inputLanguage ?? s.language, character: s.language, explanation: s.explanationLanguage ?? "en-IN",
});

export type Plan = { ok: true; voiceInput: boolean; voiceOutput: boolean; note?: string } | { ok: false; language: Language; reason: string };
/** Whether a conversation can run as asked. It refuses rather than quietly using another language. */
export function plan(s: Preferences, source: Source, voice: VoiceKey = "stable", latest: readonly Language[] = []): Plan {
  const l = resolveLanguages(s);
  const no = (language: Language, reason: string): Plan => ({ ok: false, language, reason });
  if (source === "fixture") {
    if (s.scenarioId === "own") return no(l.character, "A whole conversation about your own situation needs a live model, which this version does not use.");
    for (const code of [l.character, l.input]) if (!isPlayable(code)) return no(code, `${languageName(code)} conversations need a live model, which this version does not use.`);
    for (const code of [l.character, l.input]) if (!(sampledIn(s.scenarioId) as readonly Language[]).includes(code)) return no(code, `The sample of this scenario is in English only. ${languageName(code)} needs a live model.`);
    if (!isExplained(l.explanation)) return no(l.explanation, `Explanations are not written in ${languageName(l.explanation)} yet.`);
    if (!explainedInSample(s.scenarioId).includes(l.explanation)) return no(l.explanation, `The sample of this scenario has its hints in English only. ${languageName(l.explanation)} needs a live model.`);
    return { ok: true, voiceInput: true, voiceOutput: true };
  }
  for (const code of [l.character, l.input, l.explanation]) if (entryOf(code)?.dialogue !== "documented") return no(code, `Sarvam does not document conversation in ${languageName(code)}.`);
  const speaks = supports(l.character, voice, latest);
  return { ok: true, voiceInput: entryOf(l.input)!.speechToText === "documented", voiceOutput: speaks, ...(!speaks && { note: `You can read the replies. This voice is not confirmed for ${languageName(l.character)}.` }) };
}

/** One plain sentence for the person choosing a language. It says only what the two lists above say. */
export function whatWasTried(code: Language): string {
  const { smokeTested: done, humanEvaluated } = languageStatus(code), parts = done.map((x) => (x.endsWith("voice") ? `the ${x}` : x));
  if (!parts.length) return `${languageName(code)}: documented by Sarvam, not tried here yet.`;
  return `${languageName(code)}: ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)} have each` : `${parts[0]} has`} worked with real models. ${humanEvaluated ?? "No fluent speaker has checked it yet."}`;
}

const SCRIPT: Record<Language, RegExp> = {
  "en-IN": /\p{Script=Latin}/u, "hi-IN": /\p{Script=Devanagari}/u, "hi-en": /[\p{Script=Devanagari}\p{Script=Latin}]/u, "te-IN": /\p{Script=Telugu}/u, "ta-IN": /\p{Script=Tamil}/u, "kn-IN": /\p{Script=Kannada}/u,
  "ml-IN": /\p{Script=Malayalam}/u, "bn-IN": /\p{Script=Bengali}/u, "mr-IN": /\p{Script=Devanagari}/u, "gu-IN": /\p{Script=Gujarati}/u, "pa-IN": /\p{Script=Gurmukhi}/u, "od-IN": /\p{Script=Oriya}/u,
};
/** Whether most letters are in the language's own script. Borrowed English words and [gaps] are normal, so it asks only for half. */
export function writtenIn(text: string, language: Language): boolean {
  const letters = text.replace(/\[[^\][]*\]/g, "").match(/[\p{L}\p{M}]/gu) ?? [];
  return !letters.length || letters.filter((c) => SCRIPT[language].test(c)).length * 2 >= letters.length;
}
