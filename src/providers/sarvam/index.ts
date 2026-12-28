import type { Providers } from "../types";
import { sarvamAssistant, sarvamCharacter } from "./chat";
import { sarvamDescriber } from "./describe";
import { sarvamReader, type Pace } from "./document";
import { sarvamFacts, sarvamMatcher } from "./check";
import { sarvamHardLines } from "./hardLines";
import { sarvamPlanner } from "./plan";
import { createClient } from "./client";
import { sarvamJudge } from "./judge";
import type { LatestTtsConfig } from "./latestConfig";
import { sarvamTranslator } from "./translate";
import { sarvamRecognizer, sarvamSynth } from "./speech";

/** Written from Sarvam's public documentation and tested against its documented shapes. Checked live with the released models on 25 December 2026 (experiments/integration). Translation, documents, Dictate and planning were tried once each on 26 December 2026. Finding the parts of an instruction and matching two phrases have only met stand-ins. */
export function createSarvamProviders(o: { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch; /** Only tests change how long it waits for a document. */ pace?: Pace }): Providers {
  const client = createClient(o);
  return { source: "live", recognizer: sarvamRecognizer(client), character: sarvamCharacter(client), judge: sarvamJudge(client), synth: sarvamSynth(client, o.latest), assistant: sarvamAssistant(client), translator: sarvamTranslator(client),
    reader: sarvamReader(client, o.pace), describer: sarvamDescriber(client), planner: sarvamPlanner(client), lines: sarvamHardLines(client), facts: sarvamFacts(client), matcher: sarvamMatcher(client) };
}
