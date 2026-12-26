import { isPlayable, type PlayableLanguage } from "@/features/languages/registry";
import type { Language, ScenarioId, ScenarioState } from "@/schemas";
import { sampledIn } from "@/features/languages/registry";
import { RULES } from "./rules";
import { REPLIES } from "./samplesMore";

/** Example replies. Also returned by the fixture transcriber, which does not listen to the recording. */
const INTERVIEW: Record<PlayableLanguage, Record<string, string>> = {
  "en-IN": {
    ownership: "It was a reporting tool for our support team. I rewrote the part that collected the data, because nobody else knew where it came from.",
    action: "I sat with two agents for a morning and wrote down every step. Then I dropped half the fields, because nobody ever read them.",
    result: "The weekly report went from 6 hours to 20 minutes. The team lead stopped asking for it by email.",
    reflection: "I would show people a rough version in the first week. I learned that late, and I had to rebuild one screen twice.",
  },
  "hi-IN": {
    ownership: "वह हमारी सहायता टीम के लिए रिपोर्ट बनाने का काम था। मैंने आँकड़े जुटाने वाला हिस्सा दोबारा लिखा।",
    action: "मैंने आधा दिन दो साथियों के साथ बैठकर हर कदम लिखा। फिर मैंने वे सारे खाने हटा दिए जिन्हें कोई पढ़ता ही नहीं था।",
    result: "साप्ताहिक रिपोर्ट में 6 घंटे लगते थे, अब 20 मिनट लगते हैं। किसी को ईमेल से माँगनी नहीं पड़ती।",
    reflection: "अगली बार पहले हफ़्ते में ही लोगों को कच्चा नमूना दिखाना है। यह मैंने देर से सीखा।",
  },
  "hi-en": {
    ownership: "वो हमारी support team के लिए reporting tool था। Data collect करने वाला part मैंने दोबारा लिखा।",
    action: "मैंने आधा दिन दो agents के साथ बैठकर हर step लिखा। फिर मैंने half fields हटा दिए, क्योंकि उन्हें कोई पढ़ता नहीं था।",
    result: "Weekly report में 6 घंटे लगते थे, अब 20 मिनट लगते हैं। Email से कोई नहीं माँगता।",
    reflection: "Next time पहले week में ही लोगों को rough version दिखाना है। ये मैंने late सीखा।",
  },
  "te-IN": {
    ownership: "అది మా సపోర్ట్ టీమ్ కోసం చేసిన రిపోర్టింగ్ టూల్. డేటా సేకరించే భాగాన్ని నేను మళ్లీ రాశాను.",
    action: "నేను ఒక పూట ఇద్దరు సహోద్యోగులతో కూర్చుని ప్రతి అడుగూ రాసుకున్నాను. తర్వాత ఎవరూ చదవని వివరాలన్నీ తీసేశాను.",
    result: "వారపు రిపోర్ట్‌కు 6 గంటలు పట్టేది, ఇప్పుడు 20 నిమిషాలే పడుతుంది. ఎవరూ ఈమెయిల్‌లో అడగాల్సిన పని లేదు.",
    reflection: "వచ్చేసారి మొదటి వారంలోనే అందరికీ నమూనా చూపిస్తాను. ఈ విషయం నేను ఆలస్యంగా నేర్చుకున్నాను.",
  },
};

const OFFER: Record<PlayableLanguage, string[]> = {
  "en-IN": [
    "Thank you, I'm excited about this. Similar roles in Pune are closer to 10.5 lakh. Could we look at that?",
    "In my last role I cut the reporting time by 80%. I'd bring that here. Is there room to go further?",
    "The role also includes leading two people, which wasn't in the first description. Could the offer reflect that?",
    "Could we talk about the joining date and leave as well?",
    "Thank you for working on this with me. I accept.",
  ],
  "hi-IN": [
    "धन्यवाद, मुझे यह काम पसंद है। बाज़ार में ऐसे पद के लिए 10.5 लाख तक मिलता है। क्या उस पर बात हो सकती है?",
    "पिछले साल मैंने रिपोर्ट का समय 80% घटाया था। क्या आप इसमें और बढ़ा सकते हैं?",
    "इस पद में दो लोगों की ज़िम्मेदारी भी है। क्या प्रस्ताव में यह दिख सकता है?",
    "क्या जॉइनिंग की तारीख और छुट्टियों पर भी बात हो सकती है?",
    "धन्यवाद। मुझे मंज़ूर है।",
  ],
  "hi-en": [
    "Thank you, मुझे ये role पसंद है। Market में similar roles के लिए 10.5 लाख तक मिलता है। क्या उस पर बात हो सकती है?",
    "Last year मैंने report का time 80% घटाया था। क्या इसमें और room है?",
    "Role में दो लोगों की ज़िम्मेदारी भी है। क्या offer में वो दिख सकता है?",
    "क्या joining date और leave पर भी बात हो सकती है?",
    "Thank you. मुझे मंज़ूर है।",
  ],
  "te-IN": [
    "ధన్యవాదాలు, ఈ ఉద్యోగం నాకు నచ్చింది. మార్కెట్‌లో ఇలాంటి ఉద్యోగానికి 10.5 లక్షల వరకు ఇస్తున్నారు. దాని గురించి మాట్లాడగలమా?",
    "గత సంవత్సరం నేను రిపోర్ట్ సమయాన్ని 80% తగ్గించాను. ఇంకొంచెం పెంచే అవకాశం ఉందా?",
    "ఈ ఉద్యోగంలో ఇద్దరిని నడిపించే బాధ్యత కూడా ఉంది. ఆఫర్‌లో అది కనిపించగలదా?",
    "చేరే తేదీ, సెలవుల గురించి కూడా మాట్లాడగలమా?",
    "ధన్యవాదాలు. నాకు సమ్మతమే.",
  ],
};

/** `language` is the one the person replies in, which need not be the character's. */
export function sampleReply(s: { scenarioId: ScenarioId; language: Language }, state: Pick<ScenarioState, "turn" | "topicsCovered">): string {
  if (s.scenarioId === "own" || !isPlayable(s.language) || !sampledIn(s.scenarioId).includes(s.language)) throw new Error("No sample in this language");
  if (s.scenarioId !== "offer" && s.scenarioId !== "interview") { const i = RULES[s.scenarioId].topics.findIndex((t) => !state.topicsCovered.includes(t)); return REPLIES[s.scenarioId].at(i)!; }
  if (s.scenarioId === "offer") return OFFER[s.language][Math.min(state.turn, OFFER[s.language].length - 1)]!;
  const next = ["ownership", "action", "result", "reflection"].find((t) => !state.topicsCovered.includes(t)) ?? "reflection";
  return INTERVIEW[s.language][next]!;
}
