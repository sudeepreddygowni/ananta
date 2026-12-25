import type { PlayableLanguage } from "@/features/languages/registry";
import type { Reason } from "@/schemas";

/**
 * Hand-written fixture dialogue. Hindi, mixed and Telugu lines are drafts and need a fluent reader before any study uses them.
 * {n} is a figure the person said. {o} is the offer the engine approved.
 */
type Topic = "ownership" | "action" | "result" | "reflection";
export type InterviewLines = {
  echo: string[]; ack: Record<Topic, string[]>; ask: Record<Topic, string[]>; push: Record<Topic, string[]>; stall: string[];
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
    echo: ["You said {n}.", "{n}. That's a real figure."],
    ack: {
      ownership: ["Good, that part was yours.", "Now I can see where you come in."],
      action: ["That's clear.", "I can picture that."],
      result: ["That's something I can check.", "So it did make a difference."],
      reflection: ["That's an honest answer.", "I'm glad you can see that."],
    },
    ask: {
      ownership: ["Which part of that would not have happened without you?", "What did you do, and what did the others do?"],
      action: ["Take me through the hardest decision you made there.", "Pick one step and tell me exactly how you did it."],
      result: ["What changed because of it, and how do you know?", "How did you find out whether it worked?"],
      reflection: ["If you started again on Monday, what would you do differently?", "What did you get wrong the first time?"],
    },
    push: {
      ownership: ["That tells me about the project. I'm asking about you. What did you do yourself?", "I hear “the project”. I don't hear you in it yet. Which piece was yours?"],
      action: ["That's a summary. Give me one moment. What did you decide, and why?", "Slow down there. What was the first thing you did?"],
      result: ["“It went well” is hard for me to write down. What was different afterwards?", "How would I know it worked, if I had never met you?"],
      reflection: ["Everyone would change something. What's yours?", "Nothing at all? What surprised you, at least?"],
    },
    hard: {
      ownership: ["If I called your manager today, which part would they say was yours, and which part would they say wasn't?"],
      action: ["What option did you reject there, and who disagreed with you?"],
      result: ["What part of that result would have happened anyway, without you?"],
      reflection: ["What did that work cost somebody else, and did you see it at the time?"],
    },
    stall: ["Take a second. A short answer is fine, as long as it's specific.", "I'm still not sure what to take from that. Can you give me one example?", "Let me ask it more simply. What did you do on an ordinary day there?", "We have a few minutes left. What should I remember about your work?"],
    clarify: {
      ownership: "Of course. Forget the project for a moment. What was one thing you did yourself?",
      action: "Let me put it another way. What did you do first, and why that?",
      result: "Sure. I mean, what was different after your work was done?",
      reflection: "Of course. If you could do it again, what one thing would you change?",
    },
    completed: ["Thank you. I know what you did, what it changed and what you'd do next time. That's what I came for.", "That covers everything I wanted to ask. I have a clear picture of your part in it. Thank you."],
    early: ["I think we should stop here. I couldn't find your part in the work today. Thank you for your time.", "Let's leave it there. I needed specifics, and I don't have enough to go on."],
    limit: ["We're out of time. I got part of the picture, and I'd have liked more on what changed.", "That's all the time we have. Thank you for talking it through."],
  },
  "hi-IN": {
    echo: ["आपने कहा {n}।", "{n}, यह ठोस आँकड़ा है।"],
    ack: {
      ownership: ["अच्छा, यह हिस्सा आपका था।", "अब आपकी भूमिका दिख रही है।"],
      action: ["यह साफ़ है।", "अब बात समझ में आई।"],
      result: ["इसे जाँचा जा सकता है, अच्छा है।", "यानी सच में फ़र्क पड़ा।"],
      reflection: ["यह ईमानदार जवाब है।", "अच्छा है कि आप यह देख पाते हैं।"],
    },
    ask: {
      ownership: ["इसमें ऐसा क्या था जो आपके बिना नहीं हो पाता?", "आपने क्या किया, और बाकी लोगों ने क्या?"],
      action: ["वहाँ आपका सबसे मुश्किल फ़ैसला कौन सा था? उसके बारे में बताइए।", "कोई एक कदम चुनिए और बताइए कि आपने उसे ठीक-ठीक कैसे किया।"],
      result: ["इससे क्या बदला, और आपको कैसे पता चला?", "यह काम कर रहा है, इसकी जाँच आपने कैसे की?"],
      reflection: ["सोमवार से फिर शुरू करना हो, तो क्या अलग करेंगे?", "पहली बार में आपसे क्या छूट गया था?"],
    },
    push: {
      ownership: ["यह प्रोजेक्ट की बात हुई। मेरा सवाल आपके बारे में है। आपने खुद क्या किया?", "इसमें अभी आप नहीं दिख रहे। कौन सा हिस्सा आपका था?"],
      action: ["यह तो सार हुआ। एक पल बताइए। आपने क्या तय किया, और क्यों?", "ज़रा रुकिए। आपने सबसे पहले क्या किया?"],
      result: ["“अच्छा रहा” से मुझे कुछ पता नहीं चलता। बाद में क्या अलग था?", "अगर हम कभी न मिले होते, तो मुझे कैसे पता चलता कि यह सफल रहा?"],
      reflection: ["हर कोई कुछ न कुछ बदलना चाहता है। आप क्या बदलेंगे?", "कुछ भी नहीं? कम से कम हैरानी किस बात पर हुई?"],
    },
    hard: {
      ownership: ["अगर मैं आज आपके प्रबंधक से पूछूँ, तो वे किस हिस्से को आपका बताएँगे और किसे नहीं?"],
      action: ["आपने वहाँ कौन सा विकल्प छोड़ा, और आपसे असहमत कौन था?"],
      result: ["उस नतीजे का कौन सा हिस्सा आपके बिना भी हो जाता?"],
      reflection: ["उस काम का बोझ किसी और पर कितना पड़ा, और क्या तब आपको यह दिखा?"],
    },
    stall: ["आराम से सोच लीजिए। जवाब छोटा हो, पर ठोस हो।", "इससे मुझे क्या समझना चाहिए, यह साफ़ नहीं हुआ। एक उदाहरण दीजिए।", "सीधे पूछना ठीक रहेगा। वहाँ एक आम दिन में आप क्या करते थे?", "कुछ ही मिनट बचे हैं। आपके काम की कौन सी एक बात याद रखी जाए?"],
    clarify: {
      ownership: "ज़रूर। प्रोजेक्ट को थोड़ी देर भूल जाइए। वह एक काम बताइए जो आपने ख़ुद किया।",
      action: "दूसरे शब्दों में पूछना हो तो, सबसे पहले आपने क्या किया, और वही क्यों?",
      result: "ज़रूर। मतलब यह कि आपका काम पूरा होने के बाद क्या बदला?",
      reflection: "ज़रूर। वही काम फिर से करना हो, तो कौन सी एक चीज़ बदलेंगे?",
    },
    completed: ["धन्यवाद। आपने क्या किया, उससे क्या बदला और अगली बार क्या अलग होगा, यह सब साफ़ है।", "जो पूछना था, वह सब हो गया। आपकी भूमिका अब साफ़ है। धन्यवाद।"],
    early: ["यहीं रुकना ठीक रहेगा। काम में आपका हिस्सा आज साफ़ नहीं हो पाया। समय देने के लिए धन्यवाद।", "बात यहीं समाप्त करते हैं। ठोस जानकारी चाहिए थी, जो नहीं मिल पाई।"],
    limit: ["समय पूरा हो गया। कुछ बातें साफ़ हुईं, पर नतीजे पर और सुनना अच्छा रहता।", "आज के लिए इतना ही। बातचीत के लिए धन्यवाद।"],
  },
  "hi-en": {
    echo: ["आपने कहा {n}।", "{n}, ये solid figure है।"],
    ack: {
      ownership: ["अच्छा, ये part आपका था।", "अब आपका role दिख रहा है।"],
      action: ["ये clear है।", "अब picture बन रही है।"],
      result: ["इसे check किया जा सकता है, good।", "मतलब सच में difference आया।"],
      reflection: ["ये honest answer है।", "अच्छा है कि आप ये देख पाते हैं।"],
    },
    ask: {
      ownership: ["इसमें ऐसा क्या था जो आपके बिना नहीं होता?", "आपने क्या किया, और बाकी team ने क्या?"],
      action: ["वहाँ आपका सबसे tough decision कौन सा था? थोड़ा detail में बताइए।", "कोई एक step चुनिए और बताइए, exactly कैसे किया?"],
      result: ["इससे क्या change हुआ, और आपको कैसे पता चला?", "ये काम कर रहा है, ये आपने check कैसे किया?"],
      reflection: ["Monday से फिर start करना हो, तो क्या अलग करेंगे?", "पहली बार में आपसे क्या miss हुआ था?"],
    },
    push: {
      ownership: ["ये project की बात हुई। मेरा question आपके बारे में है। आपने खुद क्या किया?", "इसमें अभी आप नहीं दिख रहे। कौन सा part आपका था?"],
      action: ["ये तो summary है। एक moment बताइए। क्या decide किया, और क्यों?", "ज़रा slow करते हैं। सबसे पहला काम क्या किया था?"],
      result: ["“अच्छा रहा” से मुझे कुछ पता नहीं चलता। बाद में क्या different था?", "अगर हम कभी मिले ही न होते, तो मुझे कैसे पता चलता कि ये success था?"],
      reflection: ["सब लोग कुछ न कुछ change करते हैं। आप क्या करेंगे?", "कुछ भी नहीं? कम से कम surprise किस बात पर हुए?"],
    },
    hard: {
      ownership: ["अगर आज आपके manager को call किया जाए, तो वो किस part को आपका बताएँगे, और किसे नहीं?"],
      action: ["आपने वहाँ कौन सा option reject किया, और आपसे disagree किसने किया?"],
      result: ["उस result का कौन सा part आपके बिना भी हो जाता?"],
      reflection: ["उस काम की cost किसी और ने कितनी उठाई, और क्या तब आपको ये दिखा?"],
    },
    stall: ["आराम से सोच लीजिए। Answer छोटा चलेगा, बस specific हो।", "इससे क्या समझूँ, ये clear नहीं हुआ। एक example दीजिए।", "Simple करके पूछना ठीक रहेगा। वहाँ एक normal day में आप क्या करते थे?", "कुछ ही minutes बचे हैं। आपके काम की कौन सी एक चीज़ याद रखी जाए?"],
    clarify: {
      ownership: "Sure। Project को थोड़ी देर भूल जाइए। वो एक काम बताइए जो आपने ख़ुद किया।",
      action: "Simple words में: सबसे पहले आपने क्या किया, और वही क्यों?",
      result: "Sure। मतलब, आपका काम पूरा होने के बाद क्या change हुआ?",
      reflection: "Sure। वही काम फिर से करना हो, तो कौन सी एक चीज़ change करेंगे?",
    },
    completed: ["Thank you. आपने क्या किया, क्या बदला और next time क्या अलग होगा, सब clear है।", "जो पूछना था, सब हो गया। आपका part अब clear है। Thank you."],
    early: ["यहीं stop करना ठीक रहेगा। काम में आपका part आज clear नहीं हो पाया। Time देने के लिए thank you.", "बात यहीं wrap up करते हैं। Specifics चाहिए थे, जो नहीं मिल पाए।"],
    limit: ["Time पूरा हो गया। कुछ चीज़ें clear हुईं, पर result पर और सुनना अच्छा रहता।", "आज के लिए इतना ही। बात करने के लिए thank you."],
  },
  "te-IN": {
    echo: ["{n} అన్నారు.", "{n}, ఇది కచ్చితమైన సంఖ్య."],
    ack: {
      ownership: ["సరే, ఆ భాగం మీరే చేశారు.", "ఇప్పుడు మీ పాత్ర కనిపిస్తోంది."],
      action: ["అది స్పష్టంగా ఉంది.", "ఇప్పుడు నాకు అర్థమవుతోంది."],
      result: ["అది సరిచూడగల విషయం, బాగుంది.", "అంటే నిజంగానే మార్పు వచ్చింది."],
      reflection: ["ఇది నిజాయితీగల సమాధానం.", "మీరు దాన్ని గమనించడం బాగుంది."],
    },
    ask: {
      ownership: ["మీరు లేకపోతే అందులో ఏ భాగం జరిగేది కాదు?", "మీరు ఏం చేశారు, మిగతావాళ్లు ఏం చేశారు?"],
      action: ["అక్కడ మీరు తీసుకున్న అత్యంత కష్టమైన నిర్ణయం గురించి చెప్పండి.", "ఒక అడుగును ఎంచుకుని, దాన్ని ఎలా చేశారో వివరంగా చెప్పండి."],
      result: ["దానివల్ల ఏం మారింది, అది మీకు ఎలా తెలిసింది?", "అది పనిచేసిందో లేదో ఎలా తెలుసుకున్నారు?"],
      reflection: ["సోమవారం మళ్లీ మొదలుపెడితే, ఏం వేరుగా చేస్తారు?", "మొదటిసారి మీ వల్ల జరిగిన పొరపాటు ఏమిటి?"],
    },
    push: {
      ownership: ["ఇది ప్రాజెక్ట్ గురించి. నేను అడిగేది మీ గురించి. మీరు స్వయంగా ఏం చేశారు?", "ఇందులో ఇంకా మీరు కనిపించడం లేదు. మీ భాగం ఏది?"],
      action: ["ఇది సారాంశం. ఒక్క సందర్భం చెప్పండి. ఏం నిర్ణయించారు, ఎందుకు?", "కొంచెం నెమ్మదిగా. మొట్టమొదట మీరు ఏం చేశారు?"],
      result: ["“బాగా జరిగింది” అంటే నాకు ఏమీ తెలియదు. ఆ తర్వాత ఏం మారింది?", "మనం ఎప్పుడూ కలవకపోయి ఉంటే, అది పనిచేసిందని నాకు ఎలా తెలుస్తుంది?"],
      reflection: ["ప్రతి ఒక్కరూ ఏదో ఒకటి మారుస్తారు. మీరు ఏం మారుస్తారు?", "ఏమీ లేదా? కనీసం ఏ విషయం మిమ్మల్ని ఆశ్చర్యపరిచింది?"],
    },
    hard: {
      ownership: ["ఈరోజు మీ మేనేజర్‌ను అడిగితే, ఏ భాగం మీదని చెబుతారు, ఏది కాదని చెబుతారు?"],
      action: ["అక్కడ మీరు వదిలేసిన ప్రత్యామ్నాయం ఏది, మీతో ఎవరు విభేదించారు?"],
      result: ["ఆ ఫలితంలో ఏ భాగం మీరు లేకపోయినా వచ్చి ఉండేది?"],
      reflection: ["ఆ పని వల్ల మరొకరిపై ఎంత భారం పడింది, అది అప్పుడే గమనించారా?"],
    },
    stall: ["నిదానంగా ఆలోచించండి. సమాధానం చిన్నదైనా పర్వాలేదు, స్పష్టంగా ఉంటే చాలు.", "దీని నుంచి ఏం అర్థం చేసుకోవాలో తెలియడం లేదు. ఒక ఉదాహరణ చెప్పగలరా?", "ఇంకా సులభంగా అడుగుతాను. మామూలు రోజున అక్కడ మీరు చేసే పని ఏమిటి?", "మనకు ఇంకా కొంచెం సమయం ఉంది. మీకు బాగా గుర్తున్న ఒక్క విషయం చెప్పండి."],
    clarify: {
      ownership: "తప్పకుండా. ప్రాజెక్ట్‌ను కాసేపు పక్కన పెట్టండి. మీరు స్వయంగా చేసిన ఒక పని ఏమిటి?",
      action: "మరోలా అడుగుతాను. మొట్టమొదట మీరు ఏం చేశారు, అదే ఎందుకు?",
      result: "తప్పకుండా. అంటే, మీ పని పూర్తయ్యాక ఏం మారింది?",
      reflection: "తప్పకుండా. అదే పని మళ్లీ చేస్తే, ఏ ఒక్క విషయాన్ని మారుస్తారు?",
    },
    completed: ["ధన్యవాదాలు. మీరు ఏం చేశారో, దానివల్ల ఏం మారిందో, వచ్చేసారి ఏం మారుస్తారో తెలిసింది. నాకు కావాల్సింది అదే.", "అడగాల్సినవన్నీ అయిపోయాయి. మీ పాత్ర నాకు స్పష్టంగా అర్థమైంది. ధన్యవాదాలు."],
    early: ["ఇక్కడితో ఆపడం మంచిది. పనిలో మీ భాగం ఈరోజు స్పష్టం కాలేదు. సమయం ఇచ్చినందుకు ధన్యవాదాలు.", "ఇక్కడితో ముగిద్దాం. నాకు స్పష్టమైన వివరాలు కావాలి, అవి సరిపడా దొరకలేదు."],
    limit: ["సమయం అయిపోయింది. కొంత తెలిసింది, కానీ ఫలితం గురించి ఇంకొంచెం విని ఉంటే బాగుండేది.", "ఈరోజుకు ఇంతే సమయం. మాట్లాడినందుకు ధన్యవాదాలు."],
  },
};

export const OFFER: Record<PlayableLanguage, OfferLines> = {
  "en-IN": {
    because: { market: ["That matches what we see for this role."], "competing-offer": ["Thank you for telling me about the other offer."], scope: ["You're right, the role has grown since we wrote it."], evidence: ["That's a result I can take to finance."] },
    raise: ["I can move to ₹{o} lakh. Does that get us closer?", "With that, I can go to ₹{o} lakh. What do you think?", "I can put ₹{o} lakh in writing today. How does that sit with you?"],
    same: ["You've made that point, and I did act on it. Is there anything else I should know?", "I've already used that argument with finance once. I'd need a different one."],
    full: ["I've gone as far as I can on salary. ₹{o} lakh is where it stays. Is there something else that would help?", "That's a fair point, and the number is still ₹{o} lakh. There's no room left in the band."],
    noReason: ["I hear that you want more. What should I tell finance when they ask why?", "I can't take “higher” to anyone. What is the number based on?", "Help me make the case. What makes this role worth more than ₹{o} lakh to you?", "Without a reason I have to hold at ₹{o} lakh."],
    terms: ["I have some room on the joining date and on leave. Which one matters more to you?", "That's easier for me than salary. Tell me what you need, and I'll check it today."],
    time: ["Of course. Take until Friday. What would help you decide?", "That's reasonable. Is it the number you're thinking about, or something else?"],
    clarify: "Of course. The offer is ₹{o} lakh a year. I'm asking what would make you say yes.",
    hard: ["Two other people would take ₹{o} lakh today. Why should I go back to finance for you?", "Suppose I get you more. What will I see in six months that justifies it?"],
    probe: ["Tell me more about that. What would make this an easy yes?", "Okay. What's the one thing you'd change in this offer?", "I'd rather know now than guess. What's holding you back?", "Let's be practical. What do you need from me today?"],
    hostile: ["I'd like us both to leave this call able to work together. What are you asking for?", "Let's stay with the offer. What would you like to change?"],
    accepted: ["Wonderful. ₹{o} lakh it is. I'll send the revised letter this evening. Welcome aboard.", "I'm really pleased. You'll have the letter at ₹{o} lakh today."],
    declined: ["I'm sorry it didn't work out, and thank you for being straightforward. The door stays open.", "I understand. Thank you for telling me clearly."],
    early: ["I think we should pause here. The offer stays at ₹{o} lakh until Friday. Do write to me if something changes.", "We're going in circles, so let me stop there. ₹{o} lakh is open until Friday."],
    limit: ["I have to go to my next call. ₹{o} lakh is open until Friday. Let me know.", "Let's stop there for today. The offer is ₹{o} lakh, and you have until Friday."],
  },
  "hi-IN": {
    because: { market: ["इस पद के लिए बाज़ार में यही दिख रहा है।"], "competing-offer": ["दूसरे प्रस्ताव के बारे में बताने के लिए धन्यवाद।"], scope: ["सही बात है, इस पद की ज़िम्मेदारी बढ़ी है।"], evidence: ["यह नतीजा वित्त विभाग के सामने रखा जा सकता है।"] },
    raise: ["₹{o} लाख तक जाना संभव है। क्या यह आपके लिए ठीक रहेगा?", "इस आधार पर ₹{o} लाख हो सकता है। आपका क्या विचार है?", "₹{o} लाख आज ही लिखित में दिया जा सकता है। कैसा रहेगा?"],
    same: ["यह बात आप बता चुके हैं, और उस पर बदलाव भी हुआ। कोई और बात है?", "यह तर्क एक बार वित्त विभाग को दिया जा चुका है। अब कोई नया आधार चाहिए।"],
    full: ["वेतन में अब और गुंजाइश नहीं है। ₹{o} लाख ही रहेगा। क्या कोई और चीज़ मदद करेगी?", "बात सही है, फिर भी आँकड़ा ₹{o} लाख ही है। सीमा पूरी हो चुकी है।"],
    noReason: ["आप ज़्यादा चाहते हैं, यह समझ आया। वित्त विभाग पूछेगा कि क्यों, तो क्या कहा जाए?", "सिर्फ़ “ज़्यादा” से बात आगे नहीं बढ़ेगी। यह आँकड़ा किस आधार पर है?", "मेरी मदद कीजिए। यह काम ₹{o} लाख से ज़्यादा का क्यों है?", "बिना कारण के ₹{o} लाख पर ही रुकना होगा।"],
    terms: ["जॉइनिंग की तारीख और छुट्टियों में थोड़ी गुंजाइश है। आपके लिए क्या ज़्यादा ज़रूरी है?", "यह वेतन से आसान है। बताइए क्या चाहिए, आज ही पता किया जाएगा।"],
    time: ["बिल्कुल, शुक्रवार तक समय लीजिए। फ़ैसले में क्या मदद करेगा?", "यह ठीक है। सोचना आँकड़े पर है, या किसी और बात पर?"],
    clarify: "ज़रूर। प्रस्ताव सालाना ₹{o} लाख का है। सवाल यह है कि किस बात पर आप हाँ कहेंगे?",
    hard: ["दो और लोग ₹{o} लाख पर आज ही तैयार हैं। आपके लिए वित्त विभाग के पास दोबारा क्यों जाया जाए?", "मान लीजिए रक़म बढ़ जाए। छह महीने में ऐसा क्या दिखेगा जिससे यह सही लगे?"],
    probe: ["इसके बारे में और बताइए। किस बात पर आप तुरंत हाँ कहेंगे?", "ठीक है। इस प्रस्ताव में एक चीज़ बदलनी हो, तो क्या?", "अंदाज़ा लगाने से बेहतर है पूछ लेना। क्या बात रोक रही है?", "सीधी बात करते हैं। आज आपको मुझसे क्या चाहिए?"],
    hostile: ["अच्छा रहेगा कि इस बातचीत के बाद भी हम साथ काम कर सकें। आप क्या चाहते हैं?", "प्रस्ताव पर ही बात करते हैं। आप क्या बदलना चाहेंगे?"],
    accepted: ["बहुत बढ़िया। ₹{o} लाख तय रहा। नया पत्र आज शाम तक मिल जाएगा। स्वागत है।", "बहुत खुशी हुई। ₹{o} लाख का पत्र आज ही पहुँच जाएगा।"],
    declined: ["अफ़सोस है कि बात नहीं बनी। साफ़ बताने के लिए धन्यवाद। दरवाज़ा खुला है।", "समझ गए। साफ़ बताने के लिए धन्यवाद।"],
    early: ["यहीं रुकते हैं। ₹{o} लाख का प्रस्ताव शुक्रवार तक है। कुछ बदले तो लिखिएगा।", "बात घूम-फिरकर वहीं आ रही है। ₹{o} लाख शुक्रवार तक खुला है।"],
    limit: ["अगली कॉल का समय हो गया। ₹{o} लाख का प्रस्ताव शुक्रवार तक है। बताइएगा।", "आज यहीं तक। प्रस्ताव ₹{o} लाख का है, और समय शुक्रवार तक।"],
  },
  "hi-en": {
    because: { market: ["इस role के लिए market में यही दिख रहा है।"], "competing-offer": ["दूसरे offer के बारे में बताने के लिए thanks."], scope: ["सही बात है, role का scope बढ़ा है।"], evidence: ["ये result finance को दिखाया जा सकता है।"] },
    raise: ["₹{o} लाख तक जाना possible है। क्या इससे बात बनती है?", "इस basis पर ₹{o} लाख हो सकता है। क्या लगता है आपको?", "₹{o} लाख आज ही in writing मिल सकता है। कैसा रहेगा?"],
    same: ["ये point आप बता चुके हैं, और उस पर change भी हुआ। कुछ और है?", "ये argument एक बार finance को दिया जा चुका है। अब कोई new reason चाहिए।"],
    full: ["Salary में अब और room नहीं है। ₹{o} लाख final है। कुछ और help करेगा?", "Point fair है, लेकिन number ₹{o} लाख ही है। Band पूरा हो चुका है।"],
    noReason: ["आप ज़्यादा चाहते हैं, ये समझ आया। Finance पूछेगा why, तो क्या बोला जाए?", "सिर्फ़ “higher” से बात नहीं बनेगी। ये number किस basis पर है?", "Case बनाने में help कीजिए। ये role ₹{o} लाख से ज़्यादा का क्यों है?", "Reason के बिना ₹{o} लाख पर ही hold करना होगा।"],
    terms: ["Joining date और leave में थोड़ा room है। आपके लिए क्या ज़्यादा important है?", "ये salary से easy है। बताइए क्या चाहिए, आज ही check होगा।"],
    time: ["Of course, Friday तक time लीजिए। Decide करने में क्या help करेगा?", "ये reasonable है। Number पर सोचना है, या किसी और चीज़ पर?"],
    clarify: "Sure। Offer ₹{o} लाख a year का है। Question ये है कि किस बात पर आप yes कहेंगे?",
    hard: ["दो और लोग ₹{o} लाख पर आज ही ready हैं। आपके लिए finance के पास दोबारा क्यों जाया जाए?", "मान लीजिए number बढ़ जाए। Six months में ऐसा क्या दिखेगा जो इसे justify करे?"],
    probe: ["इसके बारे में और बताइए। किस बात पर easy yes होगा?", "Okay. Offer में एक चीज़ change करनी हो, तो क्या?", "Guess करने से better है पूछ लेना। क्या चीज़ रोक रही है?", "Practical बात करते हैं। आज आपको मुझसे क्या चाहिए?"],
    hostile: ["अच्छा रहेगा कि इस call के बाद भी हम साथ काम कर सकें। आप क्या चाहते हैं?", "Offer पर ही रहते हैं। आप क्या change करना चाहेंगे?"],
    accepted: ["Wonderful. ₹{o} लाख done. Revised letter आज शाम तक मिल जाएगा। Welcome aboard.", "बहुत खुशी हुई। ₹{o} लाख का letter आज ही पहुँच जाएगा।"],
    declined: ["Sorry कि बात नहीं बनी। Straight बताने के लिए thanks. Door open है।", "समझ गए। Clearly बताने के लिए thanks."],
    early: ["यहीं pause करते हैं। ₹{o} लाख का offer Friday तक है। कुछ change हो तो लिखिएगा।", "बात घूमकर वहीं आ रही है। ₹{o} लाख Friday तक open है।"],
    limit: ["Next call का time हो गया। ₹{o} लाख का offer Friday तक है। बताइएगा।", "आज यहीं तक। Offer ₹{o} लाख का है, और time Friday तक।"],
  },
  "te-IN": {
    because: { market: ["ఈ ఉద్యోగానికి మార్కెట్‌లో మేము కూడా అదే చూస్తున్నాం."], "competing-offer": ["మరో ఆఫర్ గురించి చెప్పినందుకు ధన్యవాదాలు."], scope: ["నిజమే, మేము రాసినప్పటి కంటే బాధ్యత పెరిగింది."], evidence: ["ఈ ఫలితాన్ని నేను ఫైనాన్స్‌కు చూపించగలను."] },
    raise: ["₹{o} లక్షల వరకు వెళ్లగలను. ఇది మీకు దగ్గరగా ఉందా?", "ఈ కారణంతో ₹{o} లక్షలు సాధ్యమే. మీరేమంటారు?", "ఈరోజే ₹{o} లక్షలని రాసి ఇవ్వగలను. మీకు ఎలా అనిపిస్తోంది?"],
    same: ["ఈ విషయం ఇదివరకే చెప్పారు, దానికి తగ్గట్టు మార్చాం కూడా. ఇంకేమైనా ఉందా?", "ఆ కారణాన్ని ఫైనాన్స్‌కు ఒకసారి చెప్పేశాం. ఇప్పుడు వేరే కారణం కావాలి."],
    full: ["జీతంలో ఇక అవకాశం లేదు. ₹{o} లక్షలే ఉంటుంది. ఇంకేదైనా సహాయపడుతుందా?", "మీరు చెప్పింది సరైనదే, కానీ మొత్తం ₹{o} లక్షలే. ఈ స్థాయిలో ఇక వీలు లేదు."],
    noReason: ["మీకు ఎక్కువ కావాలని అర్థమైంది. ఎందుకని ఫైనాన్స్ అడిగితే ఏం చెప్పమంటారు?", "కేవలం “ఎక్కువ” అంటే ఎవరినీ ఒప్పించలేను. ఆ మొత్తానికి ఆధారం ఏమిటి?", "నాకు సహాయం చేయండి. ఈ ఉద్యోగం ₹{o} లక్షల కంటే ఎక్కువ విలువైనదని మీరు ఎందుకు అనుకుంటున్నారు?"],
    terms: ["చేరే తేదీలో, సెలవుల్లో కొంత వీలుంది. మీకు ఏది ముఖ్యం?", "జీతం కంటే ఇది నాకు సులభం. ఏం కావాలో చెప్పండి, ఈరోజే కనుక్కుంటాను."],
    time: ["తప్పకుండా, శుక్రవారం వరకు తీసుకోండి. నిర్ణయానికి ఏది సహాయపడుతుంది?", "సరే. మీరు ఆలోచిస్తున్నది మొత్తం గురించా, మరేదైనా విషయమా?"],
    clarify: "తప్పకుండా. ఆఫర్ ఏడాదికి ₹{o} లక్షలు. ఏ మార్పు చేస్తే మీరు సరే అంటారని అడుగుతున్నాను.",
    hard: ["ఇద్దరు వ్యక్తులు ₹{o} లక్షలకు ఈరోజే సిద్ధంగా ఉన్నారు. మీ కోసం ఫైనాన్స్ దగ్గరకు మళ్లీ ఎందుకు వెళ్లాలి?", "ఎక్కువ ఇప్పించాననుకోండి. దానికి తగ్గట్టు ఆరు నెలల్లో నాకు ఏం కనిపిస్తుంది?"],
    probe: ["దాని గురించి ఇంకా చెప్పండి. ఏం ఉంటే వెంటనే సరే అంటారు?", "సరే. ఈ ఆఫర్‌లో ఒక్కటి మార్చమంటే, ఏది మారుస్తారు?", "ఊహించడం కంటే తెలుసుకోవడం మంచిది. మిమ్మల్ని ఆపుతున్నది ఏమిటి?", "సూటిగా మాట్లాడుకుందాం. నిర్ణయించడానికి నా నుంచి ఏం కావాలి?"],
    hostile: ["ఈ సంభాషణ తర్వాత కూడా మనం కలిసి పనిచేయగలగాలి. మీరు ఏం అడుగుతున్నారు?", "ఆఫర్ గురించే మాట్లాడుకుందాం. ఏం మార్చాలనుకుంటున్నారు?"],
    accepted: ["చాలా సంతోషం. ₹{o} లక్షలు ఖాయం. మార్చిన లేఖ ఈ సాయంత్రం పంపిస్తాను. మా టీమ్‌కు స్వాగతం.", "నాకు చాలా ఆనందంగా ఉంది. ₹{o} లక్షల లేఖ ఈరోజే అందుతుంది."],
    declined: ["కుదరకపోవడం బాధగా ఉంది. సూటిగా చెప్పినందుకు ధన్యవాదాలు. ఎప్పుడైనా మళ్లీ మాట్లాడవచ్చు.", "అర్థమైంది. స్పష్టంగా చెప్పినందుకు ధన్యవాదాలు."],
    early: ["ఇక్కడితో ఆపుదాం. ₹{o} లక్షల ఆఫర్ శుక్రవారం వరకు ఉంటుంది. ఏదైనా మారితే నాకు రాయండి.", "మళ్లీ అక్కడికే వస్తున్నాం, అందుకే ఆపుతున్నాను. ₹{o} లక్షల ఆఫర్ శుక్రవారం వరకు ఉంది."],
    limit: ["నాకు మరో కాల్ ఉంది. ₹{o} లక్షల ఆఫర్ శుక్రవారం వరకు ఉంటుంది. మీ నిర్ణయం చెప్పండి.", "ఈరోజుకు ఇక్కడితో ఆపుదాం. ఆఫర్ ₹{o} లక్షలు, శుక్రవారం వరకు సమయం ఉంది."],
  },
};
