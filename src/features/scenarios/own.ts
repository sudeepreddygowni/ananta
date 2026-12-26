import type { Language } from "@/schemas";
import type { Scenario } from "./data";
import { ask } from "./questions";

/**
 * A conversation about the person's own situation. What it is about comes with the session, in `own`, and never stands here.
 * It has no sample and is not in the list: it opens from a preparation, with live models.
 */
export const OWN: Scenario = {
  id: "own", version: 1, category: "everyday", hidden: true, title: "Your own conversation",
  summary: "Practise the conversation you are preparing for.",
  setting: "A conversation about something you want from this person.",
  goal: "Say what you want and why, answer what they push back with, and agree on a next step.",
  topics: ["What you want", "Why", "Their objection", "The next step"],
  characters: [
    { id: "own-a", name: "Your counterpart", role: "the person you want to talk to", manner: "Busy, fair, and not easy to convince.", speaker: "one" },
    { id: "own-b", name: "Your counterpart", role: "the person you want to talk to", manner: "Busy, fair, and not easy to convince.", speaker: "two" },
  ],
  questions: [...ask("direct", "why", "heard", "ask")],
  hiddenGoals: ["Hear what you want, said plainly", "Hear one concrete reason", "Push back once and hear an answer", "End with a clear next step or a clear no"],
};

export const OWN_BRIEF = {
  topics: ["what they want, said plainly", "why, with something concrete", "an answer to an objection you raised", "a next step with a time"],
  aim: "Listen, push back fairly, and end with a clear next step or a clear no.",
  knows: ["Only what they told you about the situation."],
  never: ["Insult or threaten them.", "Invent a figure, a name or an event.", "Ask about age, health, family, religion, caste or politics.", "Tell them what they should have said."],
};

/** English is final. Every other language is a draft that no fluent reader has checked. */
export const OWN_OPENING: Record<Language, string> = {
  "en-IN": "Thanks for making time. What did you want to talk about?",
  "hi-IN": "समय निकालने के लिए धन्यवाद। आप किस बारे में बात करना चाहते थे?",
  "hi-en": "Time निकालने के लिए thank you. आप किस बारे में बात करना चाहते थे?",
  "te-IN": "సమయం కేటాయించినందుకు ధన్యవాదాలు. మీరు దేని గురించి మాట్లాడాలనుకున్నారు?",
  "ta-IN": "நேரம் ஒதுக்கியதற்கு நன்றி. நீங்கள் எதைப் பற்றிப் பேச விரும்பினீர்கள்?",
  "kn-IN": "ಸಮಯ ಮಾಡಿಕೊಂಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನೀವು ಯಾವುದರ ಬಗ್ಗೆ ಮಾತನಾಡಬೇಕೆಂದಿದ್ದಿರಿ?",
  "ml-IN": "സമയം കണ്ടെത്തിയതിന് നന്ദി. നിങ്ങൾ എന്തിനെക്കുറിച്ചാണ് സംസാരിക്കാൻ ആഗ്രഹിച്ചത്?",
  "bn-IN": "সময় দেওয়ার জন্য ধন্যবাদ। আপনি কী নিয়ে কথা বলতে চেয়েছিলেন?",
  "mr-IN": "वेळ काढल्याबद्दल धन्यवाद. तुम्हाला कशाबद्दल बोलायचं होतं?",
  "gu-IN": "સમય કાઢવા બદલ આભાર. તમે શેના વિશે વાત કરવા માંગતા હતા?",
  "pa-IN": "ਸਮਾਂ ਕੱਢਣ ਲਈ ਧੰਨਵਾਦ। ਤੁਸੀਂ ਕਿਸ ਬਾਰੇ ਗੱਲ ਕਰਨਾ ਚਾਹੁੰਦੇ ਸੀ?",
  "od-IN": "ସମୟ ଦେଇଥିବାରୁ ଧନ୍ୟବାଦ। ଆପଣ କେଉଁ ବିଷୟରେ କଥା ହେବାକୁ ଚାହୁଁଥିଲେ?",
};
