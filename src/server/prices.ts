import type { VoiceKey } from "@/schemas";
import type { LatestTtsConfig } from "@/providers/sarvam/latestConfig";

/**
 * Published pay-as-you-go prices, read 25 December 2026, in milli-credits. 1 credit is ₹1: the dashboard's balance and spending agree on 25 December 2026.
 * Prices can change and exclude tax, so these are estimates. The Sarvam dashboard is the only real figure.
 */
const PER_TOKEN_IN = 10 / 1000, PER_TOKEN_OUT = 25 / 1000, PER_JUDGE_TOKEN = 4 / 1000, PER_SECOND = 490 / 60, PER_CHARACTER = 2;
const PER_TRANSLATED_CHARACTER = 2, PER_PAGE = 1000, PER_DESCRIBED_SECOND = 500 / 60;
const up = (n: number) => Math.max(0, Math.ceil(n - 1e-9));

export const chatCost = (tokensIn: number, tokensOut: number) => up(tokensIn * PER_TOKEN_IN + tokensOut * PER_TOKEN_OUT);
export const judgeCost = (tokensIn: number) => up(tokensIn * PER_JUDGE_TOKEN);
export const listenCost = (seconds: number) => up(Math.ceil(seconds) * PER_SECOND);
export const speakCost = (chars: number, voice: VoiceKey, latest: LatestTtsConfig | null): number | null =>
  voice === "stable" ? up(chars * PER_CHARACTER) : latest && latest.creditsPer1000Chars !== null ? up(chars * latest.creditsPer1000Chars) : null;

/** Mayura: ₹2 for 1,000 characters. Document AI Extract, basic mode: ₹1 a page. Dictate: ₹0.50 a minute. */
export const translateCost = (chars: number) => up(chars * PER_TRANSLATED_CHARACTER);
export const pageCost = (pages: number) => up(pages * PER_PAGE);
export const describeCost = (seconds: number) => up(Math.ceil(seconds) * PER_DESCRIBED_SECOND);

/** A high guess: half a token per UTF-8 byte, plus our own instructions. Indian scripts use three bytes a letter. */
export const guessTokens = (value: unknown, instructions = 2500) => Math.ceil(new TextEncoder().encode(typeof value === "string" ? value : JSON.stringify(value)).length / 2) + instructions;
export const MAX_REPLY_TOKENS = 600, MAX_ASSIST_TOKENS = 1400, MAX_PLAN_TOKENS = 1800, MAX_FACT_TOKENS = 600;
