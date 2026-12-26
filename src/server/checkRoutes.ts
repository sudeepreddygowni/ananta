import { refused } from "@/features/check/refuse";
import { badInput, ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { FactsRequest, HearQuery, MatchRequest } from "@/schemas/check";
import type { Deps } from "./deps";
import { json, route } from "./gateway";
import { chatCost, guessTokens, judgeCost, listenCost, MAX_FACT_TOKENS } from "./prices";

/* Three small steps for checking an instruction. No request carries the other person's facts. Work we don't check is refused before anything is held or sent. */

export const hearRoute = (deps?: Deps) => route({
  name: "check-hear", service: "stt", maxBytes: 1_000_000, timeoutMs: 20_000,
  read: (bytes, req) => {
    const query = HearQuery.safeParse(Object.fromEntries(new URL(req.url).searchParams)), wav = query.success ? parseWav(bytes) : null;
    if (!query.success || !wav || wav.sampleRate !== 16000 || wav.durationSec < 0.6 || wav.durationSec > 28.5) throw badInput();
    return { ...query.data, bytes, durationSec: wav.durationSec };
  },
  estimate: ({ durationSec }) => ({ milli: listenCost(durationSec), units: Math.ceil(durationSec * 10) }),
  run: async ({ language, bytes, durationSec }, { providers: { recognizer, source }, ctx }) => {
    // Nobody's words are made up for them: without a model, people type.
    if (source === "fixture") throw new ProviderError("live_off", "no");
    const { text, languageCode } = await recognizer.transcribe({ wav: bytes, durationSec, settings: { scenarioId: "own", language }, state: { turn: 0, topicsCovered: [] } }, ctx);
    return Response.json({ text, languageCode, durationSec: Math.round(durationSec * 10) / 10, source });
  },
}, deps);

export const factsRoute = (deps?: Deps) => route({
  name: "check-facts", service: "plan", maxBytes: 4_000, timeoutMs: 25_000,
  read: (bytes) => { const input = json(FactsRequest)(bytes); if (refused(input.text)) throw new ProviderError("refused"); return input; },
  estimate: (input) => { const tokens = guessTokens(input, 1500); return { milli: chatCost(tokens, MAX_FACT_TOKENS), units: tokens + MAX_FACT_TOKENS }; },
  run: async (input, { providers: { facts, source }, ctx }) => Response.json({ ...(await facts.find(input, ctx)), source }),
}, deps);

export const matchRoute = (deps?: Deps) => route({
  name: "check-match", service: "feedback", maxBytes: 12_000, timeoutMs: 15_000, read: (bytes) => json(MatchRequest)(bytes),
  estimate: (input) => { const tokens = guessTokens(input, 200 + input.pairs.length * 120); return { milli: judgeCost(tokens), units: tokens }; },
  run: async (input, { providers: { matcher, source }, ctx }) => Response.json({ answers: await matcher.match(input, ctx), source }),
}, deps);
