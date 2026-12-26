/**
 * Work we don't check: a mistake there can hurt somebody, and words alone are not enough. A short list of plain cases in three languages.
 * It does not catch everything, so the page also says what this is not for. It runs before anything is saved or sent, here and on the server.
 */
const RISKY = [
  // Medicine and care.
  /\b(?:tablets?|pills?|capsules?|medicines?|medication|dos(?:e|es|age)|syrup|inject\w*|insulin|antibiotics?|paracetamol|oxygen|patients?|\d+ ?mg)\b|दवा|दवाई|गोली|गोलियाँ|गोलियां|टैबलेट|इंजेक्शन|ख़ुराक|खुराक|मरीज़|मरीज|మందు|మాత్ర|టాబ్లెట్|ఇంజెక్షన్|ఇంజక్షన్|మోతాదు|రోగి/iu,
  // Chemicals and gas.
  /\b(?:acid|chemicals?|pesticides?|insecticides?|fertili[sz]ers?|bleach|solvents?|ammonia|chlorine|kerosene|petrol|diesel|lpg|gas (?:cylinder|leak|line)|explosives?|toxic|poison\w*)\b|तेज़ाब|तेजाब|रसायन|केमिकल|कीटनाशक|ब्लीच|पेट्रोल|गैस सिलेंडर|ज़हर|जहर|యాసిడ్|ఆమ్లం|రసాయన|పురుగుల|పురుగుమందు|కిరోసిన్|పెట్రోల్|గ్యాస్ సిలిండర్|విష/iu,
  // Electrical work.
  /\b(?:electric\w*|live wires?|wiring|high voltage|volts?|transformers?|fuse ?box|circuit breakers?|switchboard)\b|बिजली|वायरिंग|करंट|ट्रांसफ़ॉर्मर|ट्रांसफार्मर|కరెంటు|కరెంట్|విద్యుత్|వైరింగ్|ట్రాన్స్‌ఫార్మర్/iu,
  // Height, digging, lifting machines.
  /\b(?:scaffold\w*|roof(?:top)?|ladders?|harness|at height|cranes?|forklifts?|trench\w*|excavat\w*|manholes?|sewers?|septic|confined space|furnaces?|boilers?|welding)\b|मचान|पाड़|छत पर|सीढ़ी|ऊँचाई|ऊंचाई|क्रेन|सीवर|मैनहोल|भट्ठी|भट्टी|वेल्डिंग|పరంజా|పైకప్పు|నిచ్చెన|ఎత్తులో|క్రేన్|మ్యాన్‌హోల్|మురుగు|బాయిలర్|కొలిమి|వెల్డింగ్/iu,
  // Guns, and people who can't look after themselves.
  /\b(?:guns?|rifles?|weapons?|bombs?)\b|बंदूक|हथियार|తుపాకీ|ఆయుధ/iu,
].map((r) => new RegExp(r.source.normalize("NFC"), r.flags));
export const refused = (text: string) => { const t = text.normalize("NFC").replace(/[’]/g, "'"); return RISKY.some((r) => r.test(t)); };
