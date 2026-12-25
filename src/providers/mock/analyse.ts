import type { Reason } from "@/schemas";

/**
 * Reads a reply with plain pattern rules. This is what the fixtures use in place of a language model.
 * It is deliberately simple, and the interface says so wherever its output appears.
 */
export type Analysis = {
  words: number; vague: boolean; owns: boolean; team: boolean; number: string | null; result: boolean; reflects: boolean;
  reason: Reason; reasons: Reason[]; money: string | null; terms: boolean; time: boolean; decision: "none" | "accepted" | "declined"; asks: boolean; hostile: boolean; /** They want the question again, or in simpler words. */ unclear: boolean;
};

const OWN = /\bI(?:'ve| have| also| then| personally)?\s+(?:built|wrote|rewrote|led|made|designed|fixed|created|cut|ran|set|took|did|found|chose|taught|owned|planned|spoke|sat|drew|shipped|broke|kept|brought|\w{3,}ed)\b|\bmy (?:part|role|job|idea)\b|मैंने|मेरी भूमिका|मेरा काम|मेरी ज़िम्मेदारी|నేను[^.!?।]*\u0C3Eను(?![\p{L}\p{M}])|నా (?:పాత్ర|బాధ్యత|పని)/iu;
const TEAM = /\b(?:we|our|us|team|everyone)\b|हमने|हम |टीम|మేము|మేం |మనం |టీమ్|బృందం/i;
const RESULT = /\b(?:cut|saved|reduced|increased|grew|faster|dropped|fell|fewer|doubled|halved|from \d)\b|घट|बढ़|बचत|बचे|तेज़|कम हो|తగ్గ|పెరిగ|ఆదా|వేగం/i;
const REFLECT = /\b(?:learn(?:ed|t)|differently|next time|mistake|would have|should have|in hindsight|wish)\b|सीख|अगली बार|अलग तरीके|ग़लती|गलती|నేర్చుకు|వచ్చేసారి|మరోసారి|పొరపాటు/i;
const TERMS = /\b(?:bonus|remote|leave|joining|start date|notice|benefits?|insurance|relocation|learning|wfh|hybrid)\b|बोनस|छुट्टी|जॉइनिंग|బోనస్|సెలవు|చేరే తేదీ|ఇంటి నుంచి/i;
const TIME = /\b(?:tomorrow|days?|think about|think it over|deadline|by friday|time to decide|get back)\b|कल तक|सोचने|समय चाहिए|एक दिन|రేపటి|ఆలోచించ|ఆలోచించు|సమయం కావాలి/i;
const HOSTILE = /\b(?:ridiculous|stupid|insult(?:ing)?|joke|useless|pathetic)\b|बकवास|बेकार|చెత్త|పనికిరాని|తెలివితక్కువ/i;
const UNCLEAR = /\b(?:repeat (?:that|the question)|say (?:that|it) again|(?:didn't|don't) (?:quite )?(?:understand|follow|get) (?:that|the question|what you)|what do you mean|rephrase|clarify (?:that|the question))\b|(?:दोबारा|फिर से) (?:बताइए|कहिए|पूछिए)|(?:सवाल|मतलब|question) (?:clear )?(?:समझ )?नहीं|क्या मतलब|మళ్లీ (?:చెప్పండి|అడగండి|చెప్పగలరా)|అర్థం కాలేదు|అంటే ఏమిటి/i;
const UNIT = "%|percent|per cent|lakhs?|LPA|crores?|hours?|minutes?|days?|weeks?|months?|users?|people|orders?|students?|times|x\\b|लाख|घंटे|मिनट|दिन|हफ़्ते|लोग|प्रतिशत|छात्र|లక్షల?|గంట|నిమిష|రోజు|వార|నెల|మంది|శాతం|విద్యార్థ";
const NUMBER = new RegExp(`(?:₹\\s?)?\\d[\\d,]{0,20}(?:\\.\\d{1,9})?\\s?(?:${UNIT})`, "i");
const MONEY = /(?:₹\s?)?\d[\d,]{0,20}(?:\.\d{1,9})?\s?(?:lakhs?|LPA|crores?|लाख|లక్షల?)|₹\s?\d[\d,.]{0,20}\d/i;

const REASONS: [Reason, RegExp][] = [
  ["competing-offer", /\b(?:another|other|second|competing)\s+(?:written\s+)?offer|\boffer from\b|दूसरा offer|दूसरा प्रस्ताव|दूसरी कंपनी|दूसरी company|మరో ఆఫర్|ఇంకో ఆఫర్|వేరే ఆఫర్|మరో కంపెనీ/i],
  ["market", /\b(?:market|average|benchmark|survey|industry|going rate|similar roles?)\b|बाज़ार|बाजार|మార్కెట్/i],
  ["scope", /\b(?:leading|lead|manag(?:e|ing)|responsib\w+|on-call|scope|extra|two people|bigger)\b|ज़िम्मेदारी|जिम्मेदारी|బాధ్యత/i],
  ["evidence", /\b(?:delivered|shipped|results?|revenue|last year|last role)\b|पिछले साल|पिछली कंपनी|पिछली company|గత సంవత్సరం|గత కంపెనీ|గత ఉద్యోగం/i],
];

const ACCEPT = /\bI(?:'ll| will| am happy to|'m happy to| would love to|'d love to)?\s+(?:accept|take it|sign)\b|\bit's a deal\b|\blet's go ahead\b|मुझे मंज़ूर है|स्वीकार है|accept करता|accept करती|accept है|నాకు సమ్మతమే|ఒప్పుకుంటున్నాను|అంగీకరిస్తున్నాను/i;
const DECLINE = /\b(?:decline|turn (?:it|this|the offer) down|walk away|not going to take|withdraw)\b|मना कर|स्वीकार नहीं|मंज़ूर नहीं|తిరస్కరిస్తున్నాను|ఒప్పుకోలేను|అంగీకరించలేను/i;
const NEGATED = /\b(?:can't|cannot|can not|won't|don't|not|unless|if|before i)\b|नहीं|अगर|లేదు|కాదు|కానీ/i;

const matches = (text: string, pattern: RegExp) => sentences(text).find((s) => pattern.test(s)) ?? null;

export const sentences = (text: string): string[] => text.match(/[^.!?।]+(?:\.\d+[^.!?।]*)*[.!?।]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];

/** The sentence that contains the evidence, or the whole reply. */
export const quoteFor = (text: string, kind: "own" | "team" | "number" | "money" | "reason"): string => {
  const patterns = { own: OWN, team: TEAM, number: NUMBER, money: MONEY };
  const hit = kind === "reason" ? REASONS.map(([, r]) => matches(text, r)).find(Boolean) : matches(text, patterns[kind]);
  return (hit ?? text).trim();
};

export function analyse(text: string): Analysis {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const number = text.match(NUMBER)?.[0].trim() ?? null;
  const reasons = REASONS.filter(([, r]) => r.test(text)).map(([k]) => k);
  if (!reasons.length && number && RESULT.test(text)) reasons.push("evidence");
  const accept = matches(text, ACCEPT);
  const decline = matches(text, DECLINE);
  return {
    words, number, reasons, reason: reasons[0] ?? "none", vague: words < 7 && !number,
    owns: OWN.test(text), team: TEAM.test(text), result: number !== null || RESULT.test(text), reflects: REFLECT.test(text),
    money: text.match(MONEY)?.[0].trim() ?? null, terms: TERMS.test(text), time: TIME.test(text), asks: /[?？]/.test(text), hostile: HOSTILE.test(text), unclear: UNCLEAR.test(text) && words < 30,
    decision: decline ? "declined" : accept && !NEGATED.test(accept) ? "accepted" : "none",
  };
}
