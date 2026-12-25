import type { DeliveryIntent, Language } from "@/schemas";

/** Original, fictional lines written for this study (docs/18). `draft` means a fluent speaker has not checked the wording yet. */
export type Script = { id: string; language: Language; tests: string; text: string; draft: boolean; /** The delivery its wording suggests. Written down before anybody heard it. */ intended: DeliveryIntent };
const INTENDED: Partial<Record<string, DeliveryIntent>> = { "EN-1": "firm", "EN-4": "hesitant", "HI-1": "firm", "HI-4": "warm", "MX-2": "firm", "MX-3": "curious", "MX-4": "hesitant", "TE-1": "firm", "TE-4": "warm" };
const make = (language: Language, draft: boolean) => ([id, tests, text]: [string, string, string]): Script => ({ id, language, tests, text, draft, intended: INTENDED[id] ?? "neutral" });

export const SCRIPTS: Script[] = [
  ...([
    ["EN-1", "Polite challenge", "You said the team improved the process. I'd like to know what you did yourself. Which part would not have happened without you?"],
    ["EN-2", "Numbers, currency", "The offer is ₹9,40,000 a year, with a joining bonus of ₹50,000. That is 8% above where we started this conversation."],
    ["EN-3", "Acronyms, names", "Ms. Raghunathan from HR will share the CTC breakup, including PF and ESOPs, by 4:30 PM on Friday."],
    ["EN-4", "Hesitation, bad news", "I hear you. Honestly, I'm not sure I can go higher. Let me think about what else might be possible."],
  ] as [string, string, string][]).map(make("en-IN", false)),
  ...([
    ["HI-1", "Polite challenge", "आपने कहा कि टीम ने काम समय पर पूरा किया। मैं जानना चाहती हूँ कि उसमें आपकी अपनी भूमिका क्या थी?"],
    ["HI-2", "Numbers, currency", "हमारा प्रस्ताव सालाना नौ लाख चालीस हज़ार रुपये का है। इसमें पचास हज़ार रुपये का जॉइनिंग बोनस अलग से है।"],
    ["HI-3", "Conjuncts, formal words", "आपका दृष्टिकोण स्पष्ट है, लेकिन निर्णय लेने से पहले मुझे आपके पिछले अनुभव का एक ठोस उदाहरण चाहिए।"],
    ["HI-4", "Warm reassurance", "घबराइए मत, आराम से सोचकर बताइए। गलत जवाब जैसा कुछ नहीं है, मैं बस आपकी सोच समझना चाहती हूँ।"],
  ] as [string, string, string][]).map(make("hi-IN", true)),
  ...([
    ["MX-1", "Mixed, everyday", "आपका resume अच्छा है, लेकिन इस project में आपने exactly क्या किया, वो थोड़ा detail में बताइए।"],
    ["MX-2", "Mixed, money", "देखिए, इस role के लिए budget fixed है। Salary में ज़्यादा flexibility नहीं है, पर joining bonus पर बात हो सकती है।"],
    ["MX-3", "Mixed, technical", "जब production में bug आया, तब आपने rollback किया या hotfix deploy किया? और customer को किसने inform किया?"],
    ["MX-4", "Mixed, switch mid-sentence", "That's a fair point, लेकिन मुझे finance team से approval लेना पड़ेगा, so give me one day."],
  ] as [string, string, string][]).map(make("hi-en" as Language, true)),
  ...([
    ["TE-1", "Polite challenge", "టీమ్ పనిని సమయానికి పూర్తి చేసిందని చెప్పారు. అందులో మీ సొంత పాత్ర ఏమిటో తెలుసుకోవాలనుకుంటున్నాను."],
    ["TE-2", "Numbers, currency", "మా ఆఫర్ ఏడాదికి తొమ్మిది లక్షల నలభై వేల రూపాయలు. జాయినింగ్ బోనస్ యాభై వేలు వేరుగా ఉంటుంది."],
    ["TE-3", "Conjuncts, formal words", "మీ దృక్పథం స్పష్టంగా ఉంది. నిర్ణయం తీసుకునే ముందు, మీ అనుభవం నుంచి ఒక కచ్చితమైన ఉదాహరణ కావాలి."],
    ["TE-4", "Warm reassurance", "కంగారు పడకండి, నిదానంగా ఆలోచించి చెప్పండి. తప్పు సమాధానం అంటూ ఏదీ లేదు."],
  ] as [string, string, string][]).map(make("te-IN", true)),
];
/** Short lines whose words suit any delivery, so what a listener hears can only come from the voice. Used only by the study of delivery. */
export const DELIVERY_SCRIPTS: Script[] = [
  ...([["D-1", "Delivery", "Tell me what happened after that."], ["D-2", "Delivery", "That is not the figure we discussed."]] as [string, string, string][]).map(make("en-IN", false)),
  ...([["D-3", "Delivery", "ठीक है, आगे बताइए।"], ["D-4", "Delivery", "आप यह फ़ैसला कब तक ले सकते हैं?"]] as [string, string, string][]).map(make("hi-IN", true)),
];
export const scriptById = (id: string) => [...SCRIPTS, ...DELIVERY_SCRIPTS].find((s) => s.id === id);
