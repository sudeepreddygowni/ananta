import type { Language, Speaker } from "@/schemas";

/**
 * The speakers people hear, by the names Sarvam publishes for its Bulbul voices. A test checks them against the names the server sends.
 * `listed` is set only where Sarvam's voice pages list that name as a male or a female voice (read 25 December 2026). Elsewhere the page gives the name alone.
 */
type Voice = { name: string; listed?: "female" | "male" };
const F = "female", M = "male";
export const SPEAKERS: Record<Language, readonly [one: Voice, two: Voice]> = {
  "en-IN": [{ name: "Roopa", listed: F }, { name: "Shubh", listed: M }], "hi-IN": [{ name: "Kavya", listed: F }, { name: "Mohit", listed: M }], "hi-en": [{ name: "Ishita", listed: F }, { name: "Shubh", listed: M }],
  "te-IN": [{ name: "Kavitha", listed: F }, { name: "Tarun", listed: M }], "ta-IN": [{ name: "Nila" }, { name: "Arun" }], "kn-IN": [{ name: "Chaitra" }, { name: "Chetan" }], "ml-IN": [{ name: "Anagha" }, { name: "Midhun" }],
  "bn-IN": [{ name: "Roopa", listed: F }, { name: "Arnab" }], "mr-IN": [{ name: "Ishita", listed: F }, { name: "Nilesh" }], "gu-IN": [{ name: "Pooja", listed: F }, { name: "Bhavik" }], "pa-IN": [{ name: "Harpreet" }, { name: "Anand", listed: M }],
  "od-IN": [{ name: "Rashmita" }, { name: "Niranjan" }],
};
export const speakerOf = (language: Language, speaker: Speaker = "one") => SPEAKERS[language][speaker === "two" ? 1 : 0];
/** “Shubh, male voice”, or only the name where Sarvam doesn't say. */
export const describeVoice = (language: Language, speaker?: Speaker) => { const v = speakerOf(language, speaker); return v.listed ? `${v.name}, ${v.listed} voice` : v.name; };
