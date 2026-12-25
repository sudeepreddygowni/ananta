import type { Language } from "@/schemas";
import type { Device, HeardAs, PairMarks } from "@/schemas/study";

/**
 * The one questionnaire. The study screen shows it, the export names its version, and the analysis reads its labels from here.
 * Changing a question, an option or a scale means a new version. Answers to an older version are kept, and reported apart.
 * Version 1 was the quick blind test of 25 December 2026, before attention checks. Nobody took part in a study with it.
 */
export const QUESTIONNAIRE = 2;

export type Which = "first" | "second" | null;
const the = (w: Which) => (w ? `the ${w} clip` : "this clip");
type Scale<T extends string> = { id: T; label: string; measures: string; ask: (w: Which) => string; low: string; high: string; /** Asked only for lines that mix Hindi and English. */ mixed?: true };

/** Asked about each clip of a pair. The words are on the screen. */
export const PAIR_SCALES: Scale<keyof PairMarks>[] = [
  { id: "natural", label: "Naturalness", measures: "naturalness", ask: (w) => `How natural did ${the(w)} sound?`, low: "Like a machine", high: "Like a person" },
  { id: "words", label: "Pronunciation", measures: "pronunciation", ask: (w) => `Were the words in ${the(w)} said correctly?`, low: "Many wrong", high: "All correct" },
  { id: "clarity", label: "Intelligibility", measures: "intelligibility", ask: (w) => `How easy was ${the(w)} to understand?`, low: "Hard", high: "Easy" },
  { id: "switching", label: "Code-switching", measures: "code-switching quality", ask: (w) => `How smoothly did ${the(w)} move between Hindi and English?`, low: "It broke", high: "Smoothly", mixed: true },
];
export const PREFER = { label: "Overall preference", ask: "Which clip do you prefer overall?", options: [["first", "First"], ["none", "No difference"], ["second", "Second"]] as const };

/** Asked about one clip on its own. The words are not on the screen, because this is about how it sounded. */
export const HEARD = { label: "Perceived delivery", ask: "How did this clip come across?", options: [["neutral", "Neutral"], ["warm", "Warm"], ["firm", "Firm"], ["curious", "Curious"], ["hesitant", "Hesitant"], ["unsure", "Can't tell"]] as const satisfies readonly (readonly [HeardAs, string])[] };
export const SINGLE_SCALES: Scale<"natural" | "warmth" | "firmness">[] = [
  { id: "natural", label: "Naturalness", measures: "naturalness", ask: (w) => `How natural did ${the(w)} sound?`, low: "Like a machine", high: "Like a person" },
  { id: "warmth", label: "Warmth", measures: "warmth", ask: (w) => `How warm did ${the(w)} sound?`, low: "Not warm", high: "Very warm" },
  { id: "firmness", label: "Firmness", measures: "firmness", ask: (w) => `How firm did ${the(w)} sound?`, low: "Not firm", high: "Very firm" },
];

/** Two checks with one right answer each. Neither asks what anybody likes. `right` is never shown. */
type Check = { ask: string; options: readonly (readonly [string, string])[]; right: string };
const UNSURE = ["unsure", "I couldn't tell"] as const;
const bonus: Check = { ask: "How much joining bonus did the clip mention?", options: [["15000", "₹15,000"], ["50000", "₹50,000"], ["90000", "₹90,000"], UNSURE], right: "50000" };
export const WORDS_CHECK: Partial<Record<Language, Check & { scriptId: string }>> = {
  "en-IN": { ...bonus, scriptId: "EN-2" }, "hi-IN": { ...bonus, scriptId: "HI-2" }, "te-IN": { ...bonus, scriptId: "TE-2" },
  "hi-en": { ask: "How much time did the speaker ask for?", options: [["day", "One day"], ["week", "One week"], ["month", "One month"], UNSURE], right: "day", scriptId: "MX-4" },
};
export const READING_CHECK: Check = { ask: "This one has no clip. To show that you are reading, choose “Four”.", options: [["two", "Two"], ["four", "Four"], ["six", "Six"]], right: "four" };
export const checkFor = (check: "words" | "reading", language: Language): Check => (check === "reading" ? READING_CHECK : WORDS_CHECK[language]!);
export const resultOf = (check: Check, chose: string) => (chose === check.right ? "passed" : chose === UNSURE[0] ? "unsure" : "failed");

export const DEVICES: readonly (readonly [Device, string])[] = [["headphones", "Headphones or earphones"], ["computer", "Computer speaker"], ["phone", "Phone speaker"]];

/** What a person agrees to before the first question. The page shows exactly these words, and docs/32 repeats them. New words mean a new version. */
export const AGREEMENT = {
  version: 1,
  terms: [
    "You will hear short lines spoken by AI voices, and say how they sounded to you. There are no right answers about taste.",
    "We save your answers, the kind of device you listened on, the languages you chose, and a random code. No name, email, or recording of you.",
    "You can stop at any time, without a reason. Unfinished answers are not counted.",
    "Your answers stay in this browser until you save them as a file and hand it over. After that nobody can tell which file is yours, so ask for it to be deleted before you leave.",
    "Counts, and comments without any name, may be published in a report about these voices.",
  ],
  adult: "I am 18 or older, I have read this, and I agree to take part",
} as const;

/** Fixed before anybody took part. docs/17 says the same, and the analysis applies exactly these. */
export const INCLUSION = [
  "A file is counted when it is complete, unchanged since it was saved, and made with this questionnaire and the same clips as the others.",
  "A file is counted only if the person confirmed that they are 18 or older, agreed to take part, and set the volume first.",
  "A rehearsal, or a run filled in by a program, is never counted.",
  "A second run by the same person is not counted. Its file is kept.",
  "Nobody is removed for failing an attention check. Results are given for everyone, and again for people who passed both checks.",
  "“I couldn't tell” is not a failed check. It is not a pass either.",
];
