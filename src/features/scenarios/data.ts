import { isPlayable, type PlayableLanguage } from "@/features/languages/registry";
import type { Difficulty, Language, Mode, ScenarioId } from "@/schemas";

export { htmlLang } from "@/features/languages/registry";

export type Character = { id: string; name: string; role: string; manner: string };
/** What feedback looks at. None of these is about feelings, confidence or personality, and nothing is judged from the voice. */
export type Dimension = "clarity" | "relevance" | "specificity" | "professional" | "reasoning";
export const DIMENSIONS: Record<Dimension, string> = { clarity: "Clarity", relevance: "Relevance", specificity: "Specificity", professional: "Professional tone", reasoning: "Reasoning" };
/** `test` is the exact yes-or-no question put to the judge, and is shown to the person. */
export type Question = { id: string; dimension: Dimension; label: string; test: string; tip: string };
export type Scenario = {
  id: ScenarioId; version: number; title: string; summary: string; setting: string; goal: string;
  characters: Character[]; questions: Question[];
  /** Shown in review, after the conversation. */
  hiddenGoals: string[];
};

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  interview: {
    id: "interview", version: 1, title: "Job interview",
    summary: "Talk about one project. They will keep asking until your own part in it is clear.",
    setting: "A first-round interview for a role you want.",
    goal: "Show what you did, what changed, and what you learned.",
    characters: [
      { id: "meera", name: "Meera Raghunathan", role: "Engineering manager", manner: "Direct. Short questions, little small talk." },
      { id: "arvind", name: "Arvind Rao", role: "Product lead", manner: "Friendly, and hard to distract from the point." },
    ],
    questions: [
      { id: "own", dimension: "reasoning", label: "Did you say what you did yourself?", test: "Does the reply name something the speaker did personally, not only what a team did?", tip: "Swap one “we” for “I”, followed by what you did." },
      { id: "specific", dimension: "specificity", label: "Did you give a concrete number?", test: "Does the reply contain a figure with a unit, such as a time, amount or count?", tip: "Add one figure: time saved, people served, errors removed." },
      { id: "direct", dimension: "relevance", label: "Did you answer the question asked?", test: "Does the reply answer what was just asked?", tip: "Answer in your first sentence, then explain." },
      { id: "clear", dimension: "clarity", label: "Was it easy to follow?", test: "Is every sentence short enough to follow in one hearing, at about 22 words or fewer?", tip: "Keep one idea in each sentence. Stop, then start the next." },
      { id: "polite", dimension: "professional", label: "Was it professional?", test: "Is the reply free of insults and blame aimed at a person?", tip: "Describe the problem, not the person." },
    ],
    hiddenGoals: ["Hear what you did yourself, apart from the team", "Hear one action in detail", "Hear a result that can be checked", "Hear what you would do differently"],
  },
  offer: {
    id: "offer", version: 1, title: "Salary offer",
    summary: "You have an offer. It can move, but only if you give a reason.",
    setting: "A call about a written offer of ₹9 lakh a year.",
    goal: "Improve the offer without closing the conversation.",
    characters: [
      { id: "kavya", name: "Kavya Menon", role: "HR partner", manner: "Polite, careful, goes by the process." },
      { id: "rohan", name: "Rohan Bhatia", role: "Hiring manager", manner: "Wants you to join, and guards the budget." },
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
};

export const LANGUAGES: { id: PlayableLanguage; label: string; native: string; note: string }[] = [
  { id: "en-IN", label: "English", native: "English", note: "Indian English" },
  { id: "hi-IN", label: "Hindi", native: "हिन्दी", note: "Devanagari" },
  { id: "hi-en", label: "Hindi and English", native: "हिन्दी + English", note: "Mixed, as people speak" },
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

const OPENINGS: Record<string, Record<PlayableLanguage, string>> = {
  meera: {
    "en-IN": "Thanks for joining. Let's skip your résumé. Pick one project you worked on and tell me what it was for.",
    "hi-IN": "आने के लिए धन्यवाद। बायोडेटा को अभी रहने देते हैं। अपना कोई एक प्रोजेक्ट चुनिए और बताइए कि वह किसलिए था।",
    "hi-en": "Thanks for joining. Résumé को अभी side में रखते हैं। कोई एक project चुनिए और बताइए, वो किसलिए था?",
  },
  arvind: {
    "en-IN": "Good to meet you. I like starting with something real. What's a project you'd happily talk about for an hour?",
    "hi-IN": "आपसे मिलकर अच्छा लगा। किसी असली काम से शुरू करते हैं। ऐसा कौन सा प्रोजेक्ट है जिस पर आप देर तक बात कर सकते हैं?",
    "hi-en": "आपसे मिलकर अच्छा लगा। किसी real काम से start करते हैं। ऐसा कौन सा project है जिस पर आप एक घंटा बात कर सकते हैं?",
  },
  kavya: {
    "en-IN": "Hi, congratulations again. You've seen the letter: ₹9 lakh a year, starting next month. How does that sound to you?",
    "hi-IN": "नमस्ते, आपको फिर से बधाई। पत्र आपने देख लिया होगा: सालाना ₹9 लाख, अगले महीने से। आपको यह प्रस्ताव कैसा लगा?",
    "hi-en": "Hi, फिर से congratulations। Letter आपने देख लिया होगा: ₹9 लाख a year, अगले महीने से। कैसा लगा आपको offer?",
  },
  rohan: {
    "en-IN": "I'm glad we got here. The team wants you. The offer is ₹9 lakh a year. Tell me honestly, where are you on it?",
    "hi-IN": "अच्छा लगा कि बात यहाँ तक पहुँची। टीम आपको चाहती है। प्रस्ताव सालाना ₹9 लाख का है। सच बताइए, आप क्या सोच रहे हैं?",
    "hi-en": "अच्छा लगा कि बात यहाँ तक पहुँची। Team आपको चाहती है। Offer ₹9 लाख a year का है। Honestly बताइए, क्या सोच रहे हैं?",
  },
};

export const openingLine = (s: { characterId: string; language: Language }): string => {
  const line = isPlayable(s.language) ? OPENINGS[s.characterId]?.[s.language] : undefined;
  if (!line) throw new Error(`No opening for ${s.characterId}`);
  return line;
};

export const characterOf = (scenarioId: ScenarioId, id: string): Character => {
  const found = SCENARIOS[scenarioId].characters.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown character ${id}`);
  return found;
};

