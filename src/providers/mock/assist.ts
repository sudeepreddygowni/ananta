import { placeholders } from "@/features/assist/placeholders";
import { stageOf, type Stage } from "@/features/assist/stage";
import { explainedInSample, isExplained, isPlayable, sampledIn, resolveLanguages, type ExplainedLanguage, type PlayableLanguage } from "@/features/languages/registry";
import { ProviderError } from "@/lib/http";
import { TOPICS } from "@/features/simulation/engine/reducer";
import { phrasesFor, STEPS } from "./coaching";
import { clientHint } from "./client";
import { isTalk, TALKS } from "./talks";
import type { AnswerAssistant } from "../types";

/** Written by hand. Hindi, mixed and Telugu lines are drafts that a fluent reader has not checked. */
type Note = [hint: string, why: string];
const HINTS: Record<ExplainedLanguage, Record<Stage, Note>> = {
  "en-IN": {
    ownership: ["Start with “I”, and name one thing you did yourself.", "They know what the project was. They are listening for your part in it."],
    action: ["Pick one moment. Say what you did first, and why you chose it.", "One real step shows how you think. A summary hides it."],
    result: ["Say what was different afterwards. Add a number if you have one.", "A before and an after is easy to remember, and easy to check."],
    reflection: ["Name one thing you would change next time.", "A small, real mistake is easier to believe than a perfect project."],
    reason: ["Say the figure you want, then give one reason straight away.", "A reason is something they can repeat to the person who approves the money."],
    another: ["Bring a new reason, one you haven't used yet.", "The same reason twice will not move the offer twice."],
    terms: ["Ask for one thing besides salary: leave, the joining date, or days at home.", "There is often room here when the salary has reached its limit."],
    decide: ["Say yes or no clearly, or give the day you will decide by.", "A clear ending tells both of you what happens next."],
  },
  "hi-IN": {
    ownership: ["“मैंने” से शुरू कीजिए और अपना किया हुआ एक काम बताइए।", "प्रोजेक्ट क्या था, यह वे जानते हैं। वे उसमें आपका हिस्सा सुनना चाहते हैं।"],
    action: ["कोई एक पल चुनिए। बताइए कि सबसे पहले क्या किया, और वही क्यों चुना।", "एक असली क़दम से आपकी सोच दिखती है। सारांश में वह छिप जाती है।"],
    result: ["बताइए कि उसके बाद क्या बदला। संख्या हो तो जोड़िए।", "पहले और बाद का फ़र्क़ याद रखना आसान होता है, और जाँचना भी।"],
    reflection: ["एक चीज़ बताइए जो आप अगली बार अलग करेंगे।", "एक छोटी, असली ग़लती पर भरोसा होता है। बिना कमी वाले प्रोजेक्ट पर नहीं।"],
    reason: ["जो रक़म चाहिए वह कहिए, और तुरंत एक कारण दीजिए।", "कारण हो तो वे आपकी बात मंज़ूरी देने वाले तक पहुँचा सकते हैं।"],
    another: ["कोई नया कारण दीजिए, जो अब तक नहीं बताया।", "वही कारण दोहराने से प्रस्ताव दोबारा नहीं बढ़ेगा।"],
    terms: ["वेतन के अलावा एक चीज़ माँगिए: छुट्टी, जॉइनिंग की तारीख़, या घर से काम।", "वेतन की सीमा आ जाने पर भी यहाँ अक्सर जगह होती है।"],
    decide: ["साफ़ हाँ या ना कहिए, या वह दिन बताइए जब तक आप तय करेंगे।", "साफ़ अंत से दोनों को पता रहता है कि आगे क्या होगा।"],
  },
  "te-IN": {
    ownership: ["“నేను” అని మొదలుపెట్టి, మీరు స్వయంగా చేసిన ఒక పని చెప్పండి.", "ప్రాజెక్ట్ ఏమిటో వాళ్లకు తెలుసు. అందులో మీ పాత్ర ఏమిటో వినాలనుకుంటున్నారు."],
    action: ["ఒక సందర్భాన్ని ఎంచుకోండి. మొదట ఏం చేశారో, ఎందుకు అలా చేశారో చెప్పండి.", "ఒక నిజమైన అడుగు మీ ఆలోచనను చూపిస్తుంది. సారాంశం చెబితే అది కనిపించదు."],
    result: ["ఆ తర్వాత ఏం మారిందో చెప్పండి. సంఖ్య ఉంటే చేర్చండి.", "ముందు ఎలా ఉంది, తర్వాత ఎలా ఉంది అని చెబితే గుర్తుంచుకోవడం సులభం."],
    reflection: ["మళ్లీ చేస్తే ఏం మార్చుకుంటారో ఒక్క విషయం చెప్పండి.", "చిన్నదైనా నిజమైన పొరపాటు చెబితే నమ్మకం కలుగుతుంది."],
    reason: ["మీకు ఎంత కావాలో చెప్పండి. వెంటనే ఒక కారణం చెప్పండి.", "కారణం ఉంటే, ఆమోదించే వ్యక్తికి వాళ్లు మీ మాట చెప్పగలరు."],
    another: ["ఇప్పటివరకు చెప్పని కొత్త కారణం చెప్పండి.", "అదే కారణం మళ్లీ చెబితే ఆఫర్ మళ్లీ పెరగదు."],
    terms: ["జీతం కాకుండా ఇంకొకటి అడగండి: సెలవులు, చేరే తేదీ, లేదా ఇంటి నుంచి పని.", "జీతం పెంచలేనప్పుడు కూడా వీటిలో అవకాశం ఉండవచ్చు."],
    decide: ["అవునో కాదో స్పష్టంగా చెప్పండి. లేదా ఏ రోజులోగా చెబుతారో చెప్పండి.", "స్పష్టంగా ముగిస్తే తర్వాత ఏం జరుగుతుందో ఇద్దరికీ తెలుస్తుంది."],
  },
};
const APPROACH: Record<ExplainedLanguage, [Note, Note]> = {
  "en-IN": [["Straight to the point", "Quick to follow. Best when they are short of time or have asked twice."], ["With a little context", "Warmer, and shows your thinking. Keep the first part to one sentence."]],
  "hi-IN": [["सीधे मुद्दे पर", "जल्दी समझ आता है। जब समय कम हो या सवाल दोबारा पूछा गया हो, तब सबसे अच्छा।"], ["थोड़े संदर्भ के साथ", "इसमें अपनापन है और आपकी सोच दिखती है। पहला हिस्सा एक ही वाक्य का रखिए।"]],
  "te-IN": [["సూటిగా", "త్వరగా అర్థమవుతుంది. సమయం తక్కువ ఉన్నప్పుడు, లేదా రెండోసారి అడిగినప్పుడు ఇది మంచిది."], ["కొంచెం నేపథ్యంతో", "ఆత్మీయంగా ఉంటుంది, మీ ఆలోచన కనిపిస్తుంది. మొదటి భాగం ఒక్క వాక్యంలో ముగించండి."]],
};
const EXAMPLES: Record<PlayableLanguage, Record<Stage, [string, string]>> = {
  "en-IN": {
    ownership: ["I was responsible for [your part]. I [what you did] myself.", "The team was working on [the project]. My part was [your part], and I [what you did]."],
    action: ["First I [first step]. I chose that because [your reason].", "We were stuck on [the problem]. I [first step], because [your reason]."],
    result: ["Afterwards, [what changed]. It went from [before] to [after].", "I checked by [how you measured it]. It had gone from [before] to [after]."],
    reflection: ["Next time I would [what you would change]. I learned that when [what happened].", "I was happy with [what went well]. Still, I would [what you would change] next time."],
    reason: ["I'm looking for [your figure]. My reason is [market rate, scope or another offer]. Could we get there?", "Thank you, I'd like to join. For this role I've seen [market rate, scope or another offer], so I'm hoping for [your figure]. Is that possible?"],
    another: ["There's one more thing. I'd also bring [a result or responsibility]. Could that move it further?", "I appreciate the change. I haven't mentioned [a result or responsibility] yet. Could the offer reflect that?"],
    terms: ["Could we also look at [leave, joining date or remote days]?", "I understand the salary is close to its limit. [Leave, joining date or remote days] matters to me too. Is there room there?"],
    decide: ["Thank you. I'll give you my answer by [day].", "Thank you for working on this with me. I want to think it through, and I'll reply by [day]."],
  },
  "hi-IN": {
    ownership: ["मेरी ज़िम्मेदारी [आपका हिस्सा] थी। मैंने ख़ुद [आपने क्या किया]।", "टीम [प्रोजेक्ट] पर काम कर रही थी। मेरा हिस्सा [आपका हिस्सा] था, और मैंने [आपने क्या किया]।"],
    action: ["सबसे पहले मैंने [पहला क़दम]। ऐसा इसलिए किया क्योंकि [कारण]।", "हम [समस्या] पर अटके थे। मैंने [पहला क़दम], क्योंकि [कारण]।"],
    result: ["उसके बाद [क्या बदला]। पहले [पहले की स्थिति] था, अब [बाद की स्थिति] है।", "मैंने [कैसे जाँचा] से जाँचा। पहले [पहले की स्थिति] था, अब [बाद की स्थिति] है।"],
    reflection: ["अगली बार मैं [क्या बदलेंगे]। यह मैंने तब सीखा जब [क्या हुआ]।", "[क्या अच्छा रहा] से मुझे खुशी थी। फिर भी अगली बार मैं [क्या बदलेंगे]।"],
    reason: ["मैं [आपकी रक़म] की उम्मीद कर रहा/रही हूँ। कारण है [बाज़ार, ज़िम्मेदारी या दूसरा प्रस्ताव]। क्या यह हो सकता है?", "धन्यवाद, मैं जुड़ना चाहता/चाहती हूँ। इस पद के लिए [बाज़ार, ज़िम्मेदारी या दूसरा प्रस्ताव] है, इसलिए [आपकी रक़म] की उम्मीद है। क्या यह संभव है?"],
    another: ["एक बात और। मैं [नतीजा या ज़िम्मेदारी] भी साथ लाऊँगा/लाऊँगी। क्या इससे कुछ और बढ़ सकता है?", "बदलाव के लिए धन्यवाद। मैंने अभी [नतीजा या ज़िम्मेदारी] का ज़िक्र नहीं किया था। क्या प्रस्ताव में वह दिख सकता है?"],
    terms: ["क्या हम [छुट्टी, जॉइनिंग की तारीख़ या घर से काम] पर भी बात कर सकते हैं?", "समझता/समझती हूँ कि वेतन की सीमा पास है। मेरे लिए [छुट्टी, जॉइनिंग की तारीख़ या घर से काम] भी ज़रूरी है। क्या वहाँ जगह है?"],
    decide: ["धन्यवाद। मैं [दिन] तक जवाब दूँगा/दूँगी।", "इस पर मेरे साथ काम करने के लिए धन्यवाद। मैं सोचकर [दिन] तक बताऊँगा/बताऊँगी।"],
  },
  "hi-en": {
    ownership: ["मेरी responsibility [आपका part] थी। मैंने ख़ुद [आपने क्या किया]।", "Team [project] पर काम कर रही थी। मेरा part [आपका part] था, और मैंने [आपने क्या किया]।"],
    action: ["सबसे पहले मैंने [first step]। Reason था [कारण]।", "हम [problem] पर stuck थे। मैंने [first step], क्योंकि [कारण]।"],
    result: ["उसके बाद [क्या change हुआ]। पहले [before] था, अब [after] है।", "मैंने [कैसे measure किया] से check किया। पहले [before] था, अब [after] है।"],
    reflection: ["Next time मैं [क्या बदलेंगे]। ये मैंने तब सीखा जब [क्या हुआ]।", "[क्या अच्छा रहा] से मैं happy था/थी। फिर भी next time मैं [क्या बदलेंगे]।"],
    reason: ["मैं [आपका figure] expect कर रहा/रही हूँ। Reason है [market rate, scope या दूसरा offer]। क्या ये possible है?", "Thank you, मैं join करना चाहता/चाहती हूँ। इस role के लिए [market rate, scope या दूसरा offer] है, इसलिए [आपका figure] सोच रहा/रही हूँ। क्या ये हो सकता है?"],
    another: ["एक बात और। मैं [result या responsibility] भी लाऊँगा/लाऊँगी। क्या इससे offer थोड़ा और बढ़ सकता है?", "Change के लिए thank you. मैंने अभी [result या responsibility] mention नहीं किया था। क्या offer में वो दिख सकता है?"],
    terms: ["क्या हम [leave, joining date या remote days] पर भी बात कर सकते हैं?", "समझ गया/गई, salary limit के पास है। मेरे लिए [leave, joining date या remote days] भी important है। क्या वहाँ room है?"],
    decide: ["Thank you. मैं [day] तक जवाब दूँगा/दूँगी।", "इस पर साथ काम करने के लिए thank you. मैं सोचकर [day] तक बताऊँगा/बताऊँगी।"],
  },
  "te-IN": {
    ownership: ["నా బాధ్యత [మీ భాగం]. నేను స్వయంగా [మీరు చేసిన పని].", "టీమ్ [ప్రాజెక్ట్] మీద పనిచేస్తోంది. అందులో నా భాగం [మీ భాగం]. నేను [మీరు చేసిన పని]."],
    action: ["మొదట నేను [మొదటి అడుగు]. ఎందుకంటే [కారణం].", "మేము [సమస్య] దగ్గర ఆగిపోయాం. అప్పుడు నేను [మొదటి అడుగు], ఎందుకంటే [కారణం]."],
    result: ["ఆ తర్వాత [ఏం మారింది]. ముందు [మునుపటి స్థితి], ఇప్పుడు [ఇప్పటి స్థితి].", "నేను [ఎలా కొలిచారు] ద్వారా సరిచూశాను. ముందు [మునుపటి స్థితి], ఇప్పుడు [ఇప్పటి స్థితి]."],
    reflection: ["వచ్చేసారి నేను [ఏం మారుస్తారు]. [ఏం జరిగింది] అప్పుడు ఇది నేర్చుకున్నాను.", "[ఏది బాగా జరిగింది] నాకు నచ్చింది. అయినా వచ్చేసారి [ఏం మారుస్తారు]."],
    reason: ["నేను [మీకు కావాల్సిన మొత్తం] ఆశిస్తున్నాను. కారణం [మార్కెట్, బాధ్యత లేదా మరో ఆఫర్]. ఇది సాధ్యమేనా?", "ధన్యవాదాలు, నాకు చేరాలని ఉంది. ఈ ఉద్యోగానికి [మార్కెట్, బాధ్యత లేదా మరో ఆఫర్] ఉంది, అందుకే [మీకు కావాల్సిన మొత్తం] ఆశిస్తున్నాను. వీలవుతుందా?"],
    another: ["ఇంకొక విషయం. నేను [ఫలితం లేదా బాధ్యత] కూడా తీసుకొస్తాను. దీనివల్ల ఆఫర్ ఇంకొంచెం పెరుగుతుందా?", "మార్చినందుకు ధన్యవాదాలు. [ఫలితం లేదా బాధ్యత] గురించి ఇంకా చెప్పలేదు. ఆఫర్‌లో అది కనిపించగలదా?"],
    terms: ["[సెలవులు, చేరే తేదీ లేదా ఇంటి నుంచి పని] గురించి కూడా మాట్లాడగలమా?", "జీతం పరిమితికి దగ్గరగా ఉందని అర్థమైంది. నాకు [సెలవులు, చేరే తేదీ లేదా ఇంటి నుంచి పని] కూడా ముఖ్యమే. అక్కడ వీలుందా?"],
    decide: ["ధన్యవాదాలు. [రోజు] లోగా నా నిర్ణయం చెబుతాను.", "నాతో కలిసి దీని మీద పనిచేసినందుకు ధన్యవాదాలు. ఆలోచించుకుని [రోజు] లోగా చెబుతాను."],
  },
};

/** Suggestions are in the language the person speaks. Everything about them is in the language they learn in. */
export const mockAssistant: AnswerAssistant = {
  suggest: async ({ settings, state, previousLine, explainIn }) => {
    const { input } = resolveLanguages(settings);
    if (settings.scenarioId === "own" || !isExplained(explainIn) || !isPlayable(input)) throw new ProviderError("unsupported_language");
    if (isTalk(settings.scenarioId)) {
      // Help with the question that was just asked. The character may have moved on while an earlier topic is still open.
      const id = settings.scenarioId, open = (n: number) => !state.topicsCovered.includes(TOPICS[id][n]!), asked = TALKS[id].topics.findIndex((t, n) => open(n) && [t.ask, t.push].some((q) => q && previousLine.endsWith(q)));
      const contextual = id === "scope" ? clientHint(previousLine) : -1;
      const at = contextual >= 0 ? contextual : asked >= 0 ? asked : TOPICS[id].findIndex((_, n) => open(n)), t = TALKS[id].topics.at(at)!;
      if (!explainedInSample(id).includes(explainIn) || !sampledIn(id).includes(input)) throw new ProviderError("unsupported_language");
      return {
        hint: t.hint, why: t.why, explainedIn: explainIn, steps: t.steps, phrases: TALKS[id].phrases.map(([phrase, meaning]) => ({ phrase, meaning })), rewrites: [],
        suggestions: t.ways.map((text, i) => ({ id: `${TOPICS[id].at(at)}-${i + 1}`, approach: APPROACH[explainIn][i]![0], text, why: APPROACH[explainIn][i]![1], needs: placeholders(text) })),
      };
    }
    const stage = stageOf(settings.scenarioId, state), [hint, why] = HINTS[explainIn][stage];
    return {
      hint, why, explainedIn: explainIn, steps: STEPS[explainIn][stage], phrases: phrasesFor(settings.scenarioId, input, explainIn),
      rewrites: [], // rules cannot reword someone's own sentence
      suggestions: EXAMPLES[input][stage].map((text, i) => ({ id: `${stage}-${i + 1}`, approach: APPROACH[explainIn][i]![0], text, why: APPROACH[explainIn][i]![1], needs: placeholders(text) })),
    };
  },
};
