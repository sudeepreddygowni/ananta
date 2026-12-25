import { z } from "zod";
import { sampledIn } from "@/features/languages/registry";
import { badInput, ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { Language, ScenarioId } from "@/schemas";
import { route } from "@/server/gateway";
import { listenCost } from "@/server/prices";

/** `language` is the one the person speaks. */
const Query = z.object({ scenarioId: ScenarioId, language: Language, topics: z.string().max(80).default(""), turn: z.coerce.number().int().min(0).max(10).default(0) });

export const POST = route({
  name: "transcribe", service: "stt", maxBytes: 1_000_000, timeoutMs: 20_000,
  read: (bytes, req) => {
    const query = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    const wav = query.success ? parseWav(bytes) : null;
    if (!query.success || !wav || wav.sampleRate !== 16000 || wav.durationSec < 0.6 || wav.durationSec > 28.5) throw badInput();
    return { ...query.data, bytes, durationSec: wav.durationSec };
  },
  estimate: ({ durationSec }) => ({ milli: listenCost(durationSec), units: Math.ceil(durationSec * 10) }),
  run: async ({ scenarioId, language, topics, turn, bytes, durationSec }, { providers: { recognizer, source }, ctx }) => {
    if (source === "fixture" && !(sampledIn(scenarioId) as readonly Language[]).includes(language)) throw new ProviderError("unsupported_language");
    const result = await recognizer.transcribe({ wav: bytes, durationSec, settings: { scenarioId, language }, state: { turn, topicsCovered: topics.split(",").filter(Boolean) } }, ctx);
    return Response.json({ ...result, durationSec: Math.round(durationSec * 10) / 10, source });
  },
});
