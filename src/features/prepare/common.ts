import type { Language, Speaker } from "@/schemas";
import type { PushKind, Topic } from "@/schemas/prepare";

/**
 * Lines that people often hear in these conversations, written by hand. They are not about the person's own situation, and the page says so.
 * English is final. Every other language is a draft that no fluent reader has checked. A line without a recording is shown and stays silent.
 */
type Text = Partial<Record<Language, string>> & { "en-IN": string };
export type CommonLine = { id: string; topic: Topic; kind: PushKind; text: Text; /** What the other languages say, where the English line is not the same sentence. */ means?: string };

export const KIND: Record<PushKind, string> = { refuses: "Says no", delays: "Puts it off", doubts: "Doubts it", presses: "Presses", opens: "Says maybe" };
export const HEADINGS: { id: Exclude<Topic, "other">; label: string; speaker: Speaker }[] = [
  { id: "raise", label: "Asking for a raise", speaker: "one" }, { id: "leaving", label: "Leaving early", speaker: "one" },
  { id: "more-work", label: "Saying no to more work", speaker: "one" }, { id: "late", label: "A date you'll miss", speaker: "one" },
];

const line = (id: string, topic: Topic, kind: PushKind, en: string, more: Omit<Text, "en-IN"> = {}, means?: string): CommonLine => ({ id, topic, kind, text: { "en-IN": en, ...more }, ...(means && { means }) });
export const COMMON_LINES: CommonLine[] = [
  line("raise-full", "raise", "refuses", "I've gone as far as I can on salary. Is there something else that would help?", { "hi-IN": "वेतन में अब और गुंजाइश नहीं है। क्या कोई और चीज़ मदद करेगी?", "hi-en": "Salary में अब और room नहीं है। कुछ और help करेगा?", "te-IN": "జీతంలో ఇక అవకాశం లేదు. ఇంకేదైనా సహాయపడుతుందా?" }, "There is no more room in the salary. Would something else help?"),
  line("raise-why", "raise", "doubts", "I hear that you want more. What should I tell finance when they ask why?", { "hi-IN": "आप ज़्यादा चाहते हैं, यह समझ आया। वित्त विभाग पूछेगा कि क्यों, तो क्या कहा जाए?", "hi-en": "आप ज़्यादा चाहते हैं, ये समझ आया। Finance पूछेगा why, तो क्या बोला जाए?", "te-IN": "మీకు ఎక్కువ కావాలని అర్థమైంది. ఎందుకని ఫైనాన్స్ అడిగితే ఏం చెప్పమంటారు?" }, "You want more, I understand that. Finance will ask why, so what should they be told?"),
  line("raise-proof", "raise", "opens", "Suppose I get you more. What will I see in six months that justifies it?", { "hi-IN": "मान लीजिए रक़म बढ़ जाए। छह महीने में ऐसा क्या दिखेगा जिससे यह सही लगे?", "hi-en": "मान लीजिए number बढ़ जाए। Six months में ऐसा क्या दिखेगा जो इसे justify करे?", "te-IN": "ఎక్కువ ఇప్పించాననుకోండి. దానికి తగ్గట్టు ఆరు నెలల్లో నాకు ఏం కనిపిస్తుంది?" }, "Suppose it goes up. What will show in six months that justifies it?"),
  line("raise-wait", "raise", "delays", "That's a fair point, but I need approval from the finance team. Give me one day.", { "hi-en": "That's a fair point, लेकिन मुझे finance team से approval लेना पड़ेगा, so give me one day." }),
  line("raise-basis", "raise", "doubts", "I can't take “higher” to anyone. What is the number based on?", { "hi-IN": "सिर्फ़ “ज़्यादा” से बात आगे नहीं बढ़ेगी। यह आँकड़ा किस आधार पर है?", "hi-en": "सिर्फ़ “higher” से बात नहीं बनेगी। ये number किस basis पर है?", "te-IN": "కేవలం “ఎక్కువ” అంటే ఎవరినీ ఒప్పించలేను. ఆ మొత్తానికి ఆధారం ఏమిటి?" }, "“Higher” alone won't do. What is this number based on?"),

  line("leaving-need", "leaving", "opens", "Let's be practical. What do you need from me today?", { "hi-en": "Practical बात करते हैं। आज आपको मुझसे क्या चाहिए?" }),
  line("leaving-project", "leaving", "refuses", "You can't leave in the middle of this project.", { "hi-en": "Project के बीच में आप ऐसे नहीं जा सकते।" }),
  line("leaving-ninety", "leaving", "delays", "We need the full ninety days.", { "hi-en": "हमें पूरे ninety days चाहिए।" }),
  line("leaving-money", "leaving", "doubts", "Is this about money?", { "hi-en": "क्या बात पैसों की है?" }),
  line("leaving-who", "leaving", "opens", "Fine. What's the earliest you can go, and who takes over?", { "hi-en": "ठीक है। आप जल्दी से जल्दी कब जा सकते हैं, और काम कौन संभालेगा?" }),

  line("work-offer", "more-work", "presses", "I can't go back with nothing. What can you offer me?"),
  line("work-everyone", "more-work", "presses", "Everyone else has said yes.", { "hi-en": "बाकी सबने हाँ कर दी है।" }),
  line("work-take", "more-work", "opens", "Fine. So what would it really take?"),
  line("work-small", "more-work", "presses", "It's only a small thing.", { "hi-en": "छोटा सा ही तो काम है।" }),
  line("work-cant", "more-work", "doubts", "So you're telling me it can't be done?", { "hi-en": "मतलब आप कह रहे हैं कि ये नहीं हो सकता?" }),
  line("work-drop", "more-work", "opens", "Okay. What would you drop, then?", { "hi-en": "ठीक है। तो फिर आप क्या छोड़ेंगे?" }),

  line("late-plan", "late", "presses", "Give me something I can plan with. How long, and how much?"),
  line("late-now", "late", "presses", "Why am I hearing this only now?", { "hi-en": "ये मुझे अभी क्यों पता चल रहा है?" }),
  line("late-smaller", "late", "opens", "Is there a smaller version we could have in time?"),
  line("late-track", "late", "doubts", "You told me this was on track.", { "hi-en": "आपने तो कहा था सब track पर है।" }),
  line("late-real", "late", "doubts", "How do I know the new date is real?", { "hi-en": "मैं कैसे मानूँ कि ये नई date पक्की है?" }),
  line("late-need", "late", "opens", "So what do you need from me?", { "hi-en": "तो आपको मुझसे क्या चाहिए?" }),
];

/** The common lines of one heading in one language. None where nobody has written them: another language never takes their place. */
export const commonFor = (topic: Topic, language: Language) => COMMON_LINES.flatMap((l) => { const text = l.topic === topic ? l.text[language] : undefined; return text ? [{ id: l.id, kind: l.kind, text, means: language === "en-IN" ? null : (l.means ?? l.text["en-IN"]) }] : []; });
/** Languages that have common lines for a heading. */
export const commonIn = (topic: Topic, language: Language) => commonFor(topic, language).length > 0;
