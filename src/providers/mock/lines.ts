import type { PlayableLanguage } from "@/features/languages/registry";
import type { Reason } from "@/schemas";

/**
 * Hand-written fixture dialogue. Hindi, mixed and Telugu lines are drafts and need a fluent reader before any study uses them.
 * The sample version plays a real recording of every line, so changing a line here means recording it again (npm run record).
 * {o} is the offer the engine approved. It can only take the few values that have been recorded.
 */
type Topic = "ownership" | "action" | "result" | "reflection";
export type InterviewLines = {
  ack: Record<Topic, string[]>; ask: Record<Topic, string[]>; push: Record<Topic, string[]>; stall: string[];
  /** Challenge mode asks these first. */
  hard: Record<Topic, string[]>;
  /** The question again, in simpler words, for someone who asks to hear it another way. */
  clarify: Record<Topic, string>;
  completed: string[]; early: string[]; limit: string[];
};
export type OfferLines = {
  because: Record<Exclude<Reason, "none">, string[]>; raise: string[]; same: string[]; full: string[]; noReason: string[]; terms: string[]; time: string[];
  clarify: string; hard: string[]; probe: string[]; hostile: string[]; accepted: string[]; declined: string[]; early: string[]; limit: string[];
};

export const INTERVIEW: Record<PlayableLanguage, InterviewLines> = {
  "en-IN": {
    ack: {
      ownership: ["Good, that part was yours."],
      action: ["That's clear."],
      result: ["That's something I can check."],
      reflection: ["That's an honest answer."],
    },
    ask: {
      ownership: ["Which part of that would not have happened without you?"],
      action: ["Take me through the hardest decision you made there."],
      result: ["What changed because of it, and how do you know?"],
      reflection: ["If you started again on Monday, what would you do differently?"],
    },
    push: {
      ownership: ["That tells me about the project. I'm asking about you. What did you do yourself?"],
      action: ["That's a summary. Give me one moment. What did you decide, and why?"],
      result: ["“It went well” is hard for me to write down. What was different afterwards?"],
      reflection: ["Everyone would change something. What's yours?"],
    },
    hard: {
      ownership: ["If I called your manager today, which part would they say was yours, and which part would they say wasn't?"],
      action: ["What option did you reject there, and who disagreed with you?"],
      result: ["What part of that result would have happened anyway, without you?"],
      reflection: ["What did that work cost somebody else, and did you see it at the time?"],
    },
    stall: ["Take a second. A short answer is fine, as long as it's specific.", "I'm still not sure what to take from that. Can you give me one example?", "Let me ask it more simply. What did you do on an ordinary day there?"],
    clarify: {
      ownership: "Of course. Forget the project for a moment. What was one thing you did yourself?",
      action: "Let me put it another way. What did you do first, and why that?",
      result: "Sure. I mean, what was different after your work was done?",
      reflection: "Of course. If you could do it again, what one thing would you change?",
    },
    completed: ["Thank you. I know what you did, what it changed and what you'd do next time. That's what I came for."],
    early: ["I think we should stop here. I couldn't find your part in the work today. Thank you for your time."],
    limit: ["We're out of time. I got part of the picture, and I'd have liked more on what changed."],
  },
  "hi-IN": {
    ack: {
      ownership: ["अच्छा, यह हिस्सा आपका था।"],
      action: ["यह साफ़ है।"],
      result: ["इसे जाँचा जा सकता है, अच्छा है।"],
      reflection: ["यह ईमानदार जवाब है।"],
    },
    ask: {
      ownership: ["इसमें ऐसा क्या था जो आपके बिना नहीं हो पाता?"],
      action: ["वहाँ आपका सबसे मुश्किल फ़ैसला कौन सा था? उसके बारे में बताइए।"],
      result: ["इससे क्या बदला, और आपको कैसे पता चला?"],
      reflection: ["सोमवार से फिर शुरू करना हो, तो क्या अलग करेंगे?"],
    },
    push: {
      ownership: ["यह प्रोजेक्ट की बात हुई। मेरा सवाल आपके बारे में है। आपने खुद क्या किया?"],
      action: ["यह तो सार हुआ। एक पल बताइए। आपने क्या तय किया, और क्यों?"],
      result: ["“अच्छा रहा” से मुझे कुछ पता नहीं चलता। बाद में क्या अलग था?"],
      reflection: ["हर कोई कुछ न कुछ बदलना चाहता है। आप क्या बदलेंगे?"],
    },
    hard: {
      ownership: ["अगर मैं आज आपके प्रबंधक से पूछूँ, तो वे किस हिस्से को आपका बताएँगे और किसे नहीं?"],
      action: ["आपने वहाँ कौन सा विकल्प छोड़ा, और आपसे असहमत कौन था?"],
      result: ["उस नतीजे का कौन सा हिस्सा आपके बिना भी हो जाता?"],
      reflection: ["उस काम का बोझ किसी और पर कितना पड़ा, और क्या तब आपको यह दिखा?"],
    },
    stall: ["आराम से सोच लीजिए। जवाब छोटा हो, पर ठोस हो।", "इससे मुझे क्या समझना चाहिए, यह साफ़ नहीं हुआ। एक उदाहरण दीजिए।", "सीधे पूछना ठीक रहेगा। वहाँ एक आम दिन में आप क्या करते थे?"],
    clarify: {
      ownership: "ज़रूर। प्रोजेक्ट को थोड़ी देर भूल जाइए। वह एक काम बताइए जो आपने ख़ुद किया।",
      action: "दूसरे शब्दों में पूछना हो तो, सबसे पहले आपने क्या किया, और वही क्यों?",
      result: "ज़रूर। मतलब यह कि आपका काम पूरा होने के बाद क्या बदला?",
      reflection: "ज़रूर। वही काम फिर से करना हो, तो कौन सी एक चीज़ बदलेंगे?",
    },
    completed: ["धन्यवाद। आपने क्या किया, उससे क्या बदला और अगली बार क्या अलग होगा, यह सब साफ़ है।"],
    early: ["यहीं रुकना ठीक रहेगा। काम में आपका हिस्सा आज साफ़ नहीं हो पाया। समय देने के लिए धन्यवाद।"],
    limit: ["समय पूरा हो गया। कुछ बातें साफ़ हुईं, पर नतीजे पर और सुनना अच्छा रहता।"],
  },
  "hi-en": {
    ack: {
      ownership: ["अच्छा, ये part आपका था।"],
      action: ["ये clear है।"],
      result: ["इसे check किया जा सकता है, good।"],
      reflection: ["ये honest answer है।"],
    },
    ask: {
      ownership: ["इसमें ऐसा क्या था जो आपके बिना नहीं होता?"],
      action: ["वहाँ आपका सबसे tough decision कौन सा था? थोड़ा detail में बताइए।"],
      result: ["इससे क्या change हुआ, और आपको कैसे पता चला?"],
      reflection: ["Monday से फिर start करना हो, तो क्या अलग करेंगे?"],
    },
    push: {
      ownership: ["ये project की बात हुई। मेरा question आपके बारे में है। आपने खुद क्या किया?"],
      action: ["ये तो summary है। एक moment बताइए। क्या decide किया, और क्यों?"],
      result: ["“अच्छा रहा” से मुझे कुछ पता नहीं चलता। बाद में क्या different था?"],
      reflection: ["सब लोग कुछ न कुछ change करते हैं। आप क्या करेंगे?"],
    },
    hard: {
      ownership: ["अगर आज आपके manager को call किया जाए, तो वो किस part को आपका बताएँगे, और किसे नहीं?"],
      action: ["आपने वहाँ कौन सा option reject किया, और आपसे disagree किसने किया?"],
      result: ["उस result का कौन सा part आपके बिना भी हो जाता?"],
      reflection: ["उस काम की cost किसी और ने कितनी उठाई, और क्या तब आपको ये दिखा?"],
    },
    stall: ["आराम से सोच लीजिए। Answer छोटा चलेगा, बस specific हो।", "इससे क्या समझूँ, ये clear नहीं हुआ। एक example दीजिए।", "Simple करके पूछना ठीक रहेगा। वहाँ एक normal day में आप क्या करते थे?"],
    clarify: {
      ownership: "Sure। Project को थोड़ी देर भूल जाइए। वो एक काम बताइए जो आपने ख़ुद किया।",
      action: "Simple words में: सबसे पहले आपने क्या किया, और वही क्यों?",
      result: "Sure। मतलब, आपका काम पूरा होने के बाद क्या change हुआ?",
      reflection: "Sure। वही काम फिर से करना हो, तो कौन सी एक चीज़ change करेंगे?",
    },
    completed: ["Thank you. आपने क्या किया, क्या बदला और next time क्या अलग होगा, सब clear है।"],
    early: ["यहीं stop करना ठीक रहेगा। काम में आपका part आज clear नहीं हो पाया। Time देने के लिए thank you."],
    limit: ["Time पूरा हो गया। कुछ चीज़ें clear हुईं, पर result पर और सुनना अच्छा रहता।"],
  },
  "te-IN": {
    ack: {
      ownership: ["సరే, ఆ భాగం మీరే చేశారు."],
      action: ["అది స్పష్టంగా ఉంది."],
      result: ["అది సరిచూడగల విషయం, బాగుంది."],
      reflection: ["ఇది నిజాయితీగల సమాధానం."],
    },
    ask: {
      ownership: ["మీరు లేకపోతే అందులో ఏ భాగం జరిగేది కాదు?"],
      action: ["అక్కడ మీరు తీసుకున్న అత్యంత కష్టమైన నిర్ణయం గురించి చెప్పండి."],
      result: ["దానివల్ల ఏం మారింది, అది మీకు ఎలా తెలిసింది?"],
      reflection: ["సోమవారం మళ్లీ మొదలుపెడితే, ఏం వేరుగా చేస్తారు?"],
    },
    push: {
      ownership: ["ఇది ప్రాజెక్ట్ గురించి. నేను అడిగేది మీ గురించి. మీరు స్వయంగా ఏం చేశారు?"],
      action: ["ఇది సారాంశం. ఒక్క సందర్భం చెప్పండి. ఏం నిర్ణయించారు, ఎందుకు?"],
      result: ["“బాగా జరిగింది” అంటే నాకు ఏమీ తెలియదు. ఆ తర్వాత ఏం మారింది?"],
      reflection: ["ప్రతి ఒక్కరూ ఏదో ఒకటి మారుస్తారు. మీరు ఏం మారుస్తారు?"],
    },
    hard: {
      ownership: ["ఈరోజు మీ మేనేజర్‌ను అడిగితే, ఏ భాగం మీదని చెబుతారు, ఏది కాదని చెబుతారు?"],
      action: ["అక్కడ మీరు వదిలేసిన ప్రత్యామ్నాయం ఏది, మీతో ఎవరు విభేదించారు?"],
      result: ["ఆ ఫలితంలో ఏ భాగం మీరు లేకపోయినా వచ్చి ఉండేది?"],
      reflection: ["ఆ పని వల్ల మరొకరిపై ఎంత భారం పడింది, అది అప్పుడే గమనించారా?"],
    },
    stall: ["నిదానంగా ఆలోచించండి. సమాధానం చిన్నదైనా పర్వాలేదు, స్పష్టంగా ఉంటే చాలు.", "దీని నుంచి ఏం అర్థం చేసుకోవాలో తెలియడం లేదు. ఒక ఉదాహరణ చెప్పగలరా?", "ఇంకా సులభంగా అడుగుతాను. మామూలు రోజున అక్కడ మీరు చేసే పని ఏమిటి?"],
    clarify: {
      ownership: "తప్పకుండా. ప్రాజెక్ట్‌ను కాసేపు పక్కన పెట్టండి. మీరు స్వయంగా చేసిన ఒక పని ఏమిటి?",
      action: "మరోలా అడుగుతాను. మొట్టమొదట మీరు ఏం చేశారు, అదే ఎందుకు?",
      result: "తప్పకుండా. అంటే, మీ పని పూర్తయ్యాక ఏం మారింది?",
      reflection: "తప్పకుండా. అదే పని మళ్లీ చేస్తే, ఏ ఒక్క విషయాన్ని మారుస్తారు?",
    },
    completed: ["ధన్యవాదాలు. మీరు ఏం చేశారో, దానివల్ల ఏం మారిందో, వచ్చేసారి ఏం మారుస్తారో తెలిసింది. నాకు కావాల్సింది అదే."],
    early: ["ఇక్కడితో ఆపడం మంచిది. పనిలో మీ భాగం ఈరోజు స్పష్టం కాలేదు. సమయం ఇచ్చినందుకు ధన్యవాదాలు."],
    limit: ["సమయం అయిపోయింది. కొంత తెలిసింది, కానీ ఫలితం గురించి ఇంకొంచెం విని ఉంటే బాగుండేది."],
  },
};

export const OFFER: Record<PlayableLanguage, OfferLines> = {
  "en-IN": {
    because: {
      market: ["That matches what we see for this role."],
      "competing-offer": ["Thank you for telling me about the other offer."],
      scope: ["You're right, the role has grown since we wrote it."],
      evidence: ["That's a result I can take to finance."],
    },
    raise: ["I can move to ₹{o} lakh. Does that get us closer?"],
    same: ["You've made that point, and I did act on it. Is there anything else I should know?"],
    full: ["I've gone as far as I can on salary. Is there something else that would help?"],
    noReason: ["I hear that you want more. What should I tell finance when they ask why?", "I can't take “higher” to anyone. What is the number based on?"],
    terms: ["I have some room on the joining date and on leave. Which one matters more to you?"],
    time: ["Of course. Take until Friday. What would help you decide?"],
    clarify: "Of course. I'm asking what would make you say yes.",
    hard: ["Suppose I get you more. What will I see in six months that justifies it?"],
    probe: ["Tell me more about that. What would make this an easy yes?", "Okay. What's the one thing you'd change in this offer?", "I'd rather know now than guess. What's holding you back?", "Let's be practical. What do you need from me today?"],
    hostile: ["Let's stay with the offer. What would you like to change?"],
    accepted: ["Wonderful. I'll send the letter this evening. Welcome aboard."],
    declined: ["I understand. Thank you for telling me clearly."],
    early: ["I think we should pause here. The offer stays open until Friday. Do write to me if something changes."],
    limit: ["I have to go to my next call. The offer is open until Friday. Let me know."],
  },
  "hi-IN": {
    because: {
      market: ["इस पद के लिए बाज़ार में यही दिख रहा है।"],
      "competing-offer": ["दूसरे प्रस्ताव के बारे में बताने के लिए धन्यवाद।"],
      scope: ["सही बात है, इस पद की ज़िम्मेदारी बढ़ी है।"],
      evidence: ["यह नतीजा वित्त विभाग के सामने रखा जा सकता है।"],
    },
    raise: ["₹{o} लाख तक जाना संभव है। क्या यह आपके लिए ठीक रहेगा?"],
    same: ["यह बात आप बता चुके हैं, और उस पर बदलाव भी हुआ। कोई और बात है?"],
    full: ["वेतन में अब और गुंजाइश नहीं है। क्या कोई और चीज़ मदद करेगी?"],
    noReason: ["आप ज़्यादा चाहते हैं, यह समझ आया। वित्त विभाग पूछेगा कि क्यों, तो क्या कहा जाए?", "सिर्फ़ “ज़्यादा” से बात आगे नहीं बढ़ेगी। यह आँकड़ा किस आधार पर है?"],
    terms: ["जॉइनिंग की तारीख और छुट्टियों में थोड़ी गुंजाइश है। आपके लिए क्या ज़्यादा ज़रूरी है?"],
    time: ["बिल्कुल, शुक्रवार तक समय लीजिए। फ़ैसले में क्या मदद करेगा?"],
    clarify: "ज़रूर। सवाल यह है कि किस बात पर आप हाँ कहेंगे?",
    hard: ["मान लीजिए रक़म बढ़ जाए। छह महीने में ऐसा क्या दिखेगा जिससे यह सही लगे?"],
    probe: ["इसके बारे में और बताइए। किस बात पर आप तुरंत हाँ कहेंगे?", "ठीक है। इस प्रस्ताव में एक चीज़ बदलनी हो, तो क्या?", "अंदाज़ा लगाने से बेहतर है पूछ लेना। क्या बात रोक रही है?", "सीधी बात करते हैं। आज आपको मुझसे क्या चाहिए?"],
    hostile: ["प्रस्ताव पर ही बात करते हैं। आप क्या बदलना चाहेंगे?"],
    accepted: ["बहुत बढ़िया। पत्र आज शाम तक मिल जाएगा। स्वागत है।"],
    declined: ["समझ गए। साफ़ बताने के लिए धन्यवाद।"],
    early: ["यहीं रुकते हैं। प्रस्ताव शुक्रवार तक है। कुछ बदले तो लिखिएगा।"],
    limit: ["अगली कॉल का समय हो गया। प्रस्ताव शुक्रवार तक है। बताइएगा।"],
  },
  "hi-en": {
    because: {
      market: ["इस role के लिए market में यही दिख रहा है।"],
      "competing-offer": ["दूसरे offer के बारे में बताने के लिए thanks."],
      scope: ["सही बात है, role का scope बढ़ा है।"],
      evidence: ["ये result finance को दिखाया जा सकता है।"],
    },
    raise: ["₹{o} लाख तक जाना possible है। क्या इससे बात बनती है?"],
    same: ["ये point आप बता चुके हैं, और उस पर change भी हुआ। कुछ और है?"],
    full: ["Salary में अब और room नहीं है। कुछ और help करेगा?"],
    noReason: ["आप ज़्यादा चाहते हैं, ये समझ आया। Finance पूछेगा why, तो क्या बोला जाए?", "सिर्फ़ “higher” से बात नहीं बनेगी। ये number किस basis पर है?"],
    terms: ["Joining date और leave में थोड़ा room है। आपके लिए क्या ज़्यादा important है?"],
    time: ["Of course, Friday तक time लीजिए। Decide करने में क्या help करेगा?"],
    clarify: "Sure। Question ये है कि किस बात पर आप yes कहेंगे?",
    hard: ["मान लीजिए number बढ़ जाए। Six months में ऐसा क्या दिखेगा जो इसे justify करे?"],
    probe: ["इसके बारे में और बताइए। किस बात पर easy yes होगा?", "Okay. Offer में एक चीज़ change करनी हो, तो क्या?", "Guess करने से better है पूछ लेना। क्या चीज़ रोक रही है?", "Practical बात करते हैं। आज आपको मुझसे क्या चाहिए?"],
    hostile: ["Offer पर ही रहते हैं। आप क्या change करना चाहेंगे?"],
    accepted: ["Wonderful. Letter आज शाम तक मिल जाएगा। Welcome aboard."],
    declined: ["समझ गए। Clearly बताने के लिए thanks."],
    early: ["यहीं pause करते हैं। Offer Friday तक है। कुछ change हो तो लिखिएगा।"],
    limit: ["Next call का time हो गया। Offer Friday तक है। बताइएगा।"],
  },
  "te-IN": {
    because: {
      market: ["ఈ ఉద్యోగానికి మార్కెట్‌లో మేము కూడా అదే చూస్తున్నాం."],
      "competing-offer": ["మరో ఆఫర్ గురించి చెప్పినందుకు ధన్యవాదాలు."],
      scope: ["నిజమే, మేము రాసినప్పటి కంటే బాధ్యత పెరిగింది."],
      evidence: ["ఈ ఫలితాన్ని నేను ఫైనాన్స్‌కు చూపించగలను."],
    },
    raise: ["₹{o} లక్షల వరకు వెళ్లగలను. ఇది మీకు దగ్గరగా ఉందా?"],
    same: ["ఈ విషయం ఇదివరకే చెప్పారు, దానికి తగ్గట్టు మార్చాం కూడా. ఇంకేమైనా ఉందా?"],
    full: ["జీతంలో ఇక అవకాశం లేదు. ఇంకేదైనా సహాయపడుతుందా?"],
    noReason: ["మీకు ఎక్కువ కావాలని అర్థమైంది. ఎందుకని ఫైనాన్స్ అడిగితే ఏం చెప్పమంటారు?", "కేవలం “ఎక్కువ” అంటే ఎవరినీ ఒప్పించలేను. ఆ మొత్తానికి ఆధారం ఏమిటి?"],
    terms: ["చేరే తేదీలో, సెలవుల్లో కొంత వీలుంది. మీకు ఏది ముఖ్యం?"],
    time: ["తప్పకుండా, శుక్రవారం వరకు తీసుకోండి. నిర్ణయానికి ఏది సహాయపడుతుంది?"],
    clarify: "తప్పకుండా. ఏ మార్పు చేస్తే మీరు సరే అంటారని అడుగుతున్నాను.",
    hard: ["ఎక్కువ ఇప్పించాననుకోండి. దానికి తగ్గట్టు ఆరు నెలల్లో నాకు ఏం కనిపిస్తుంది?"],
    probe: ["దాని గురించి ఇంకా చెప్పండి. ఏం ఉంటే వెంటనే సరే అంటారు?", "సరే. ఈ ఆఫర్‌లో ఒక్కటి మార్చమంటే, ఏది మారుస్తారు?", "ఊహించడం కంటే తెలుసుకోవడం మంచిది. మిమ్మల్ని ఆపుతున్నది ఏమిటి?", "సూటిగా మాట్లాడుకుందాం. నిర్ణయించడానికి నా నుంచి ఏం కావాలి?"],
    hostile: ["ఆఫర్ గురించే మాట్లాడుకుందాం. ఏం మార్చాలనుకుంటున్నారు?"],
    accepted: ["చాలా సంతోషం. లేఖ ఈ సాయంత్రం పంపిస్తాను. మా టీమ్‌కు స్వాగతం."],
    declined: ["అర్థమైంది. స్పష్టంగా చెప్పినందుకు ధన్యవాదాలు."],
    early: ["ఇక్కడితో ఆపుదాం. ఆఫర్ శుక్రవారం వరకు ఉంటుంది. ఏదైనా మారితే నాకు రాయండి."],
    limit: ["నాకు మరో కాల్ ఉంది. ఆఫర్ శుక్రవారం వరకు ఉంటుంది. మీ నిర్ణయం చెప్పండి."],
  },
};
