import type { PlayableLanguage } from "@/features/languages/registry";
import { MORE } from "./more";
import { OWN } from "./own";
import type { Difficulty, InterviewKind, Mode, ScenarioId, Session, Speaker, VoiceKey } from "@/schemas";

export { htmlLang } from "@/features/languages/registry";
export { openingLine } from "./openings";

export type Character = { id: string; name: string; role: string; manner: string; /** Which of a language's two voices speaks for them. */ speaker: Speaker };
/** What feedback looks at. None of these is about feelings, confidence or personality, and nothing is judged from the voice. */
export type Dimension = "clarity" | "relevance" | "specificity" | "professional" | "reasoning";
export const DIMENSIONS: Record<Dimension, string> = { clarity: "Clarity", relevance: "Relevance", specificity: "Specificity", professional: "Professional tone", reasoning: "Reasoning" };
/** `test` is the exact yes-or-no question put to the judge, and is shown to the person. */
export type Question = { id: string; dimension: Dimension; label: string; test: string; tip: string };
export const CATEGORIES = [
  { id: "career", label: "Career and interviews" }, { id: "negotiation", label: "Negotiation" }, { id: "education", label: "Education" },
  { id: "business", label: "Business and freelancing" }, { id: "everyday", label: "Everyday conversation" }, { id: "speaking", label: "Public speaking" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export type Scenario = {
  id: ScenarioId; version: number; category: Category; /** A name for each topic in rules.ts, in the same order. Shown once the person has covered it, and in the review. */ topics: string[]; title: string; summary: string; setting: string; goal: string;
  characters: Character[]; questions: Question[];
  /** Shown in review, after the conversation. */
  hiddenGoals: string[];
  /** Not in the list of conversations. It opens only from a preparation. */
  hidden?: true;
};

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  interview: {
    id: "interview", version: 1, category: "career", topics: ["Your part", "One step in detail", "The result", "What you learned"], title: "Job interview",
    summary: "Talk about one project. They will keep asking until your own part in it is clear.",
    setting: "A first-round interview for a role you want.",
    goal: "Show what you did, what changed, and what you learned.",
    characters: [
      { id: "meera", name: "Meera Raghunathan", role: "Engineering manager", manner: "Direct. Short questions, little small talk.", speaker: "one" },
      { id: "arvind", name: "Arvind Rao", role: "Product lead", manner: "Friendly, and hard to distract from the point.", speaker: "two" },
    ],
    questions: [
      { id: "own", dimension: "reasoning", label: "Did you say what you did yourself?", test: "Does the reply name something the speaker did personally, not only what a team did?", tip: "Swap one “we” for “I”, followed by what you did." },
      { id: "specific", dimension: "specificity", label: "Did you give a concrete number?", test: "Does the reply contain a figure with a unit, such as a time, amount or count?", tip: "Add one number: time saved, people helped, errors removed." },
      { id: "direct", dimension: "relevance", label: "Did you answer the question asked?", test: "Does the reply answer what was just asked?", tip: "Answer in your first sentence, then explain." },
      { id: "clear", dimension: "clarity", label: "Was it easy to follow?", test: "Is every sentence short enough to follow in one hearing, at about 22 words or fewer?", tip: "Keep one idea in each sentence. Stop, then start the next." },
      { id: "polite", dimension: "professional", label: "Was it professional?", test: "Is the reply free of insults and blame aimed at a person?", tip: "Describe the problem, not the person." },
    ],
    hiddenGoals: ["Hear what you did yourself, apart from the team", "Hear one action in detail", "Hear a result that can be checked", "Hear what you would do differently"],
  },
  offer: {
    id: "offer", version: 1, category: "negotiation", topics: ["The figure", "Your reason", "Other terms", "Timing"], title: "Salary offer",
    summary: "You have an offer. It can move, but only if you give a reason.",
    setting: "A call about a written offer of ₹9 lakh a year.",
    goal: "Improve the offer without closing the conversation.",
    characters: [
      { id: "kavya", name: "Kavya Menon", role: "HR partner", manner: "Polite, careful, goes by the process.", speaker: "one" },
      { id: "rohan", name: "Rohan Bhatia", role: "Hiring manager", manner: "Wants you to join, and guards the budget.", speaker: "two" },
    ],
    questions: [
      { id: "figure", dimension: "specificity", label: "Did you name a figure?", test: "Does the reply state an amount of money?", tip: "Say the number you want. A range invites the lower end." },
      { id: "reason", dimension: "reasoning", label: "Did you give a reason?", test: "Does the reply support the request with market data, scope, results or another offer?", tip: "Tie the number to market data, scope, results or another offer." },
      { id: "open", dimension: "professional", label: "Did you keep the conversation open?", test: "Is the reply polite, and does it leave the other person something to answer?", tip: "End with a question they can say yes to." },
      { id: "direct", dimension: "relevance", label: "Did you respond to what they said?", test: "Does the reply respond to what was just said?", tip: "Pick up one thing they said before you ask for yours." },
      { id: "clear", dimension: "clarity", label: "Was it easy to follow?", test: "Is every sentence short enough to follow in one hearing, at about 22 words or fewer?", tip: "Make one request at a time." },
    ],
    hiddenGoals: ["Fill the role this month", "Stay under a fixed ceiling", "Move only for a reason, and never twice for the same one"],
  },
  ...MORE,
  own: OWN,
};
/** Every scenario in the order people see it, grouped by category. */
export const CATALOGUE = CATEGORIES.map((c) => ({ ...c, scenarios: Object.values(SCENARIOS).filter((s) => s.category === c.id && !s.hidden) }));
/** The word for what just ended. */
export const nounOf = (id: ScenarioId) => (SCENARIOS[id].title.toLowerCase().includes("interview") ? "interview" : id === "offer" ? "call" : "conversation");

export const LANGUAGES: { id: PlayableLanguage; label: string; native: string; note: string }[] = [
  { id: "en-IN", label: "English", native: "English", note: "Indian English" },
  { id: "hi-IN", label: "Hindi", native: "हिन्दी", note: "Devanagari" },
  { id: "hi-en", label: "Hindi and English", native: "हिन्दी + English", note: "Mixed, as people speak" },
  { id: "te-IN", label: "Telugu", native: "తెలుగు", note: "Telugu script" },
];

/** Which voice model speaks for the character. Both can be changed during a conversation. */
export const VOICE_MODES: { id: VoiceKey; label: string; note: string }[] = [
  { id: "stable", label: "Fast conversation", note: "Bulbul. Made for quick back and forth" },
  { id: "latest", label: "Expressive simulation", note: "The latest checkpoint of Sarvam's TTS model. You may wait longer for each line" },
];

/** How much help there is. The difficulty is where each one starts; it can still be changed for Guided and Practice. */
export const MODES: { id: Mode; label: string; note: string; difficulty: Difficulty }[] = [
  { id: "guided", label: "Guided", note: "A hint and an example with every question. Good for a first try", difficulty: "steady" },
  { id: "practice", label: "Practice", note: "On your own, with help if you ask", difficulty: "firm" },
  { id: "challenge", label: "Challenge", note: "Harder questions, and no help until the review", difficulty: "tough" },
];
export const modeOf = (s: { mode?: Mode }): Mode => s.mode ?? "practice";

export const DIFFICULTIES: { id: Difficulty; label: string; note: string }[] = [
  { id: "steady", label: "Steady", note: "Patient with a vague answer" },
  { id: "firm", label: "Firm", note: "Asks again, and expects better" },
  { id: "tough", label: "Tough", note: "Loses patience quickly" },
];

/** What kind of interview it is. The four topics are the same in each, so review and branches work the same way. */
export const INTERVIEW_KINDS: { id: InterviewKind; label: string; note: string; brief: string }[] = [
  { id: "general", label: "General", note: "Any role. One project, in depth", brief: "" },
  { id: "first-job", label: "First job", note: "No work experience needed", brief: "The candidate is applying for a first job. Treat college work, clubs, family work and volunteering as real experience, and never ask for past employers." },
  { id: "internship", label: "Internship", note: "What you've learned, and how", brief: "This is for a three-month internship. Ask about learning, coursework and curiosity more than job history." },
  { id: "behavioural", label: "Behavioural", note: "Tell me about a time when", brief: "Ask about real situations: a mistake, a disagreement, a deadline. Ask for the situation, what the candidate did, and how it ended." },
];
export const kindOf = (s: { scenarioId: ScenarioId; kind?: InterviewKind }) => INTERVIEW_KINDS.find((k) => k.id === (s.scenarioId === "interview" ? s.kind : undefined)) ?? INTERVIEW_KINDS[0]!;

/** What a person reads above a conversation. */
export const titleOf = (s: Pick<Session, "scenarioId">) => SCENARIOS[s.scenarioId].title;
/** Who the other person is. In somebody's own conversation it is the role they wrote, and always a made-up character. */
export function nameOf(s: Pick<Session, "scenarioId" | "characterId"> & Partial<Pick<Session, "own">>): { name: string; first: string; role: string } {
  if (s.own) { const name = s.own.who.replace(/^my /i, "your "); return { name, first: name.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), role: "a made-up character" }; }
  const { name, role } = characterOf(s.scenarioId, s.characterId);
  return { name, first: name.split(" ")[0]!, role };
}
export const characterOf = (scenarioId: ScenarioId, id: string): Character => {
  const found = SCENARIOS[scenarioId].characters.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown character ${id}`);
  return found;
};

