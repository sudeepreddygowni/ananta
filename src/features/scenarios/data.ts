import type { Difficulty, Language, ScenarioId } from "@/schemas";

export type Character = { id: string; name: string; role: string; manner: string };
export type Question = { id: string; label: string; tip: string };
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
      { id: "own", label: "Did you say what you did yourself?", tip: "Swap one “we” for “I”, followed by what you did." },
      { id: "specific", label: "Did you give a concrete number?", tip: "Add one figure: time saved, people served, errors removed." },
      { id: "direct", label: "Did you answer the question asked?", tip: "Answer in your first sentence, then explain." },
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
      { id: "figure", label: "Did you name a figure?", tip: "Say the number you want. A range invites the lower end." },
      { id: "reason", label: "Did you give a reason?", tip: "Tie the number to market data, scope, results or another offer." },
      { id: "open", label: "Did you keep the conversation open?", tip: "End with a question they can say yes to." },
    ],
    hiddenGoals: ["Fill the role this month", "Stay under a fixed ceiling", "Move only for a reason, and never twice for the same one"],
  },
};

export const LANGUAGES: { id: Language; label: string; native: string; note: string }[] = [
  { id: "en-IN", label: "English", native: "English", note: "Indian English" },
  { id: "hi-IN", label: "Hindi", native: "हिन्दी", note: "Devanagari" },
  { id: "hi-en", label: "Hindi and English", native: "हिन्दी + English", note: "Mixed, as people speak" },
];

export const DIFFICULTIES: { id: Difficulty; label: string; note: string }[] = [
  { id: "steady", label: "Steady", note: "Patient with a vague answer" },
  { id: "firm", label: "Firm", note: "Asks again, and expects better" },
  { id: "tough", label: "Tough", note: "Loses patience quickly" },
];

const OPENINGS: Record<string, Record<Language, string>> = {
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
  const line = OPENINGS[s.characterId]?.[s.language];
  if (!line) throw new Error(`No opening for ${s.characterId}`);
  return line;
};

export const characterOf = (scenarioId: ScenarioId, id: string): Character => {
  const found = SCENARIOS[scenarioId].characters.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown character ${id}`);
  return found;
};

/** BCP 47 tag for the text itself, so browsers and screen readers pick the right font and voice. */
export const htmlLang = (l: Language) => (l === "en-IN" ? "en-IN" : "hi-IN");
