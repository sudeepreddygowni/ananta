import { compose } from "@/providers/sarvam/delivery";
import type { SpeechRequest } from "@/schemas";
import type { LiveConfig } from "./config";
import { speakCost } from "./prices";

/** Counts the markup too, because the provider receives it. Whether it is billed is not known, so this is the high guess. */
export function speechEstimate(input: SpeechRequest, { latestTts }: Pick<LiveConfig, "latestTts">): { milli: number; units: number } | null {
  const units = input.voice === "latest" && latestTts ? compose(input, latestTts).text.length : input.text.length;
  const milli = speakCost(units, input.voice, latestTts);
  return milli === null ? null : { milli, units };
}

/** The latest voice gets more time, because it is made for recorded speech and answers more slowly. Both limits stay well under STALE_SECONDS, so a slow call still counts as running. */
export const speechTimeout = ({ voice }: Pick<SpeechRequest, "voice">) => (voice === "latest" ? 90_000 : 30_000);
