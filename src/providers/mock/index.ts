import type { Providers } from "../types";
import { mockAssistant } from "./assist";
import { mockCharacter } from "./character";
import { mockJudge } from "./judge";
import { sampleReply } from "@/features/scenarios/samples";
import { toneFor } from "./tone";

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
  synth: {
    capabilities: () => [
      { key: "stable", label: "Bulbul", note: "Sarvam's released speech model. Fixture tones stand in for it here.",
        controls: [{ id: "pace", label: "Pace", min: 0.5, max: 2, step: 0.05, default: 1, note: "Documented control. Speaks faster or slower." }] },
      { key: "latest", label: "Sarvam's latest TTS model", note: "No controls are offered until they have been checked against the real model.", controls: [] },
    ],
    synthesize: async (r) => toneFor(r),
  },
};
