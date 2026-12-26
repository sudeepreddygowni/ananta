import { ProviderError } from "@/lib/http";
import type { Providers } from "../types";
import { mockHardLines } from "./hardLines";
import { mockAssistant } from "./assist";
import { mockCharacter } from "./character";
import { mockJudge } from "./judge";
import { mockTranslator } from "./translate";
import { mockDescriber, mockPlanner, mockReader } from "./profile";
import { findFacts } from "@/features/check/find";
import { sampleReply } from "@/features/scenarios/samples";

/** A short wait keeps loading states honest in development and demos. Tests run without it. */
const pause = () => {
  const ms = Number(process.env.ANANTA_MOCK_DELAY_MS ?? (process.env.NODE_ENV === "test" ? 0 : 350));
  return ms > 0 ? new Promise((r) => setTimeout(r, Math.min(ms, 3000))) : Promise.resolve();
};

export const mockProviders: Providers = {
  source: "fixture",
  recognizer: { transcribe: async (i) => { await pause(); return { text: sampleReply(i.settings, i.state), languageCode: i.settings.language }; } },
  character: { respond: async (i) => { await pause(); return mockCharacter.respond(i); } },
  judge: mockJudge,
  assistant: { suggest: async (i) => { await pause(); return mockAssistant.suggest(i); } },
  translator: { translate: async (i) => { await pause(); return mockTranslator.translate(i); } },
  reader: { ...mockReader, read: async (i) => { await pause(); return mockReader.read(i); } },
  describer: { describe: async (i) => { await pause(); return mockDescriber.describe(i); } },
  planner: { plan: async (i) => { await pause(); return mockPlanner.plan(i); } },
  lines: { find: async (s) => { await pause(); return mockHardLines.find(s); } },
  // Fixed rules, no model. They read plain sentences, and leave open what they can't place.
  facts: { find: async (i) => { await pause(); return findFacts(i.text, i.language); } },
  // Nothing here can tell how close two words are, so it gives no answer, and people decide.
  matcher: { match: async () => { await pause(); return []; } },
  synth: {
    capabilities: () => [
      { key: "stable", label: "Bulbul", note: "Sarvam's released speech model. These lines were recorded with it earlier.", controls: [] },
      { key: "latest", label: "The latest checkpoint of Sarvam's TTS model", note: "Not open here, so it has no sound.", controls: [], closed: "Not open yet. Nothing is played in its place." },
    ],
    // The browser plays the recordings itself (src/lib/recordings.ts). There is no made-up voice to fall back on.
    synthesize: async () => { throw new ProviderError("not_recorded", "no"); },
  },
};
