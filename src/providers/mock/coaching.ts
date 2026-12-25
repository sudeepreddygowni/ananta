import type { Stage } from "@/features/assist/stage";
import type { ExplainedLanguage, PlayableLanguage } from "@/features/languages/registry";

/** Written by hand. Only the English has been checked. */

/** An order to say things in, for each kind of answer. */
export const STEPS: Record<ExplainedLanguage, Record<Stage, string[]>> = {
  "en-IN": {
    ownership: ["Name the project in a few words", "Say which part was yours", "Say one thing you did"], action: ["The problem", "Your first step", "Why you chose it"],
    result: ["How it was before", "How it is now", "How you know"], reflection: ["What you would change", "What taught you that"],
    reason: ["Thank them, briefly", "The figure you want", "One reason", "A question they can answer"], another: ["Accept what has moved", "A new reason", "Ask again"],
    terms: ["Say salary is understood", "One other thing you want", "Why it matters to you"], decide: ["Thank them", "Yes, no, or the day you'll decide"],
  },
  "hi-IN": {
    ownership: ["प्रोजेक्ट का नाम, कुछ ही शब्दों में", "उसमें आपका हिस्सा", "आपका किया हुआ एक काम"], action: ["समस्या क्या थी", "आपका पहला क़दम", "वही क़दम क्यों"],
    result: ["पहले कैसा था", "अब कैसा है", "आपको कैसे पता चला"], reflection: ["अगली बार क्या बदलेंगे", "यह किस बात से सीखा"],
    reason: ["छोटा सा धन्यवाद", "आपकी चाही हुई रक़म", "एक कारण", "एक सवाल"], another: ["जो बदला, उसे मानिए", "एक नया कारण", "फिर से पूछिए"],
    terms: ["कहिए कि वेतन की बात समझ आई", "एक और चीज़ जो आप चाहते हैं", "वह आपके लिए क्यों ज़रूरी है"], decide: ["धन्यवाद", "हाँ, ना, या जवाब देने का दिन"],
  },
  "te-IN": {
    ownership: ["ప్రాజెక్ట్ గురించి కొన్ని మాటలు", "అందులో మీ భాగం", "మీరు చేసిన ఒక పని"], action: ["సమస్య ఏమిటి", "మీ మొదటి అడుగు", "అదే ఎందుకు ఎంచుకున్నారు"],
    result: ["ముందు ఎలా ఉండేది", "ఇప్పుడు ఎలా ఉంది", "అది మీకు ఎలా తెలిసింది"], reflection: ["వచ్చేసారి ఏం మారుస్తారు", "అది దేని నుంచి నేర్చుకున్నారు"],
    reason: ["చిన్న ధన్యవాదం", "మీకు కావాల్సిన మొత్తం", "ఒక కారణం", "వాళ్లు జవాబివ్వగల ప్రశ్న"], another: ["మారినదాన్ని ఒప్పుకోండి", "కొత్త కారణం", "మళ్లీ అడగండి"],
    terms: ["జీతం విషయం అర్థమైందని చెప్పండి", "మీకు కావాల్సిన మరో విషయం", "అది మీకు ఎందుకు ముఖ్యం"], decide: ["ధన్యవాదం", "అవును, కాదు, లేదా చెప్పే రోజు"],
  },
};

type Phrase = { say: Record<PlayableLanguage, string>; means: Record<ExplainedLanguage, string> };
const PHRASES: Record<"interview" | "offer", Phrase[]> = {
  interview: [
    { say: { "en-IN": "My part was", "hi-IN": "मेरा हिस्सा था", "hi-en": "मेरा part था", "te-IN": "నా భాగం" }, means: { "en-IN": "Separates your work from the team's", "hi-IN": "आपके काम को टीम के काम से अलग करता है", "te-IN": "మీ పనిని టీమ్ పని నుంచి వేరు చేస్తుంది" } },
    { say: { "en-IN": "I chose this because", "hi-IN": "मैंने यह इसलिए चुना क्योंकि", "hi-en": "मैंने ये इसलिए choose किया क्योंकि", "te-IN": "నేను దీన్ని ఎంచుకున్నది ఎందుకంటే" }, means: { "en-IN": "Shows how you think", "hi-IN": "आपकी सोच दिखाता है", "te-IN": "మీరు ఎలా ఆలోచిస్తారో చూపిస్తుంది" } },
    { say: { "en-IN": "As a result", "hi-IN": "इसका नतीजा यह हुआ कि", "hi-en": "Result ये हुआ कि", "te-IN": "దాని ఫలితంగా" }, means: { "en-IN": "Leads into what changed", "hi-IN": "क्या बदला, यह बताने की शुरुआत", "te-IN": "ఏం మారిందో చెప్పడానికి ప్రారంభం" } },
  ],
  offer: [
    { say: { "en-IN": "I was hoping for", "hi-IN": "मुझे उम्मीद थी", "hi-en": "मेरी expectation थी", "te-IN": "నేను ఆశించింది" }, means: { "en-IN": "A polite way to name a figure", "hi-IN": "रक़म बताने का विनम्र तरीक़ा", "te-IN": "మొత్తాన్ని మర్యాదగా చెప్పే పద్ధతి" } },
    { say: { "en-IN": "Is there any flexibility on", "hi-IN": "क्या इसमें कुछ गुंजाइश है", "hi-en": "क्या इसमें थोड़ी flexibility है", "te-IN": "దీనిలో ఏమైనా వీలుందా" }, means: { "en-IN": "Asks without demanding", "hi-IN": "माँग किए बिना पूछना", "te-IN": "ఒత్తిడి చేయకుండా అడగడం" } },
    { say: { "en-IN": "Could I have until Friday?", "hi-IN": "क्या मैं शुक्रवार तक बता सकता/सकती हूँ?", "hi-en": "क्या मैं Friday तक बता सकता/सकती हूँ?", "te-IN": "శుక్రవారం వరకు సమయం ఇవ్వగలరా?" }, means: { "en-IN": "Asks for time to think", "hi-IN": "सोचने का समय माँगना", "te-IN": "ఆలోచించడానికి సమయం అడగడం" } },
  ],
};
export const phrasesFor = (scenarioId: "interview" | "offer", input: PlayableLanguage, explainIn: ExplainedLanguage) => PHRASES[scenarioId].map((p) => ({ phrase: p.say[input], meaning: p.means[explainIn] }));
