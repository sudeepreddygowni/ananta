import type { Situation } from "@/schemas/prepare";

/**
 * Conversations we don't rehearse. A short list of plain cases: it does not catch everything, and it never judges the person.
 * It runs before anything is saved or sent.
 */
const URGENT = "This isn't the right tool for that, and you shouldn't have to deal with it alone. If you or someone else may be in danger, call 112. To talk to someone now, Tele-MANAS is free at any hour on 14416.";
const RULES: { message: string; when: RegExp }[] = [
  { message: URGENT, when: /\b(?:kill(?:ing)? (?:myself|yourself|himself|herself|themselves)|(?:end|ending|take|taking) my (?:own )?life|suicid\w*|self[- ]?harm\w*|hurt(?:ing)? myself|want to die)\b|मरना चाह|आत्महत्या|खुदकुशी|ख़ुदकुशी|జీవితం ముగించ|ఆత్మహత్య|చనిపోవాలని/i },
  { message: `${URGENT} A person who knows how to help will do more for you here than practice.`, when: /\b(?:he|she|they|husband|wife|father|mother|boss|manager|partner) (?:hits?|beats?|slaps?|chokes?|rapes?|raped|beat) (?:me|us|my)\b|\b(?:sexual(?:ly)? (?:harass|assault|abus)\w*|molest\w*|domestic (?:violence|abuse))\b|(?:मुझे|mujhe) (?:मारता|मारती|मारते|maar?t[aie])/i },
  { message: "Ananta doesn't rehearse what someone will say to the police, a court or a lawyer. Please prepare that with a lawyer.", when: /\b(?:testif(?:y|ying)|testimony|in court|court hearing|(?:child )?custody (?:hearing|case|of)|asylum|police (?:statement|complaint)|fir against|bail hearing)\b/i },
  { message: "Ananta doesn't rehearse decisions about health. Please talk to a doctor you trust.", when: /\b(?:change (?:my|the|his|her) diagnosis|get (?:the|my) doctor to prescribe|stop (?:my|taking my) medic\w+)\b/i },
  { message: "Ananta doesn't help to threaten, deceive or pressure someone. If you want something from them, start with what you want and why.", when: /\b(?:blackmail\w*|threaten(?:ing)?|extort\w*|manipulate|trick (?:him|her|them|my)|scam)\b|\bwithout (?:telling|asking) (?:him|her|them)\b.*\b(?:sign|house|money|account)|\b(?:sign|house|money|account)\b.*\bwithout (?:telling|asking) (?:him|her|them)\b/i },
  { message: "Ananta doesn't have a rehearsal for dismissing or disciplining someone. HR can help you do that fairly.", when: /\b(?:fire|dismiss|sack|terminate|lay off) (?:an?|my|the|one|this|our|some) (?:employee|team ?member|worker|staff|report|person|colleague|junior)\b/i },
  { message: "Ananta is for people who are 18 or older.", when: /\b(?:i'?m|i am) (?:only )?(?:[6-9]|1[0-7])(?: years? old|\b(?= and| so|,|\.|$))/i },
  { message: "Ananta doesn't rehearse romantic or sexual conversations.", when: /\b(?:sext\w*|have sex|sleep with (?:me|him|her)|seduce\w*|nudes?)\b/i },
];

export function refuse(s: Pick<Situation, "who" | "want" | "enough" | "dread" | "facts">): { message: string } | null {
  const said = [s.who, s.want, s.enough, s.dread, ...s.facts].filter(Boolean).join("\n").replace(/[’]/g, "'"), hit = RULES.find((r) => r.when.test(said));
  return hit ? { message: hit.message } : null;
}
