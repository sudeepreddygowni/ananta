import type { Providers } from "../types";
import { sarvamAssistant, sarvamCharacter } from "./chat";
import { createClient } from "./client";
import { sarvamJudge } from "./judge";
import type { LatestTtsConfig } from "./latestConfig";
import { sarvamTranslator } from "./translate";
import { sarvamRecognizer, sarvamSynth } from "./speech";

/** Written from Sarvam's public documentation and tested against its documented shapes. Checked live with the released models on 25 December 2026 (experiments/integration). The latest checkpoint of Sarvam's TTS model has only met a stand-in. */
export function createSarvamProviders(o: { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch }): Providers {
  const client = createClient(o);
  return { source: "live", recognizer: sarvamRecognizer(client), character: sarvamCharacter(client), judge: sarvamJudge(client), synth: sarvamSynth(client, o.latest), assistant: sarvamAssistant(client), translator: sarvamTranslator(client) };
}
