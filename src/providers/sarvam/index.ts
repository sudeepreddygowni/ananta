import type { Providers } from "../types";
import { sarvamAssistant, sarvamCharacter } from "./chat";
import { createClient } from "./client";
import { sarvamJudge } from "./judge";
import type { LatestTtsConfig } from "./latestConfig";
import { sarvamRecognizer, sarvamSynth } from "./speech";

/** Written from Sarvam's public documentation and tested against its documented shapes. Never run against the real service. */
export function createSarvamProviders(o: { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch }): Providers {
  const client = createClient(o);
  return { source: "live", recognizer: sarvamRecognizer(client), character: sarvamCharacter(client), judge: sarvamJudge(client), synth: sarvamSynth(client, o.latest), assistant: sarvamAssistant(client) };
}
