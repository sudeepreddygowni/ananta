import type { VoiceKey } from "@/schemas";

/** Published Bulbul v4 Flash price, checked 25 Dec 2026: ₹2 per 1,000 characters. One credit is assumed to equal ₹1. */
const PER_CHARACTER = 2 / 1000;

/** What a clip would cost if it were live. Null means the price is not known. Fixtures always cost nothing. */
export const estimateSpeechCredits = (chars: number, voice: VoiceKey): number | null => (voice === "stable" ? chars * PER_CHARACTER : null);
