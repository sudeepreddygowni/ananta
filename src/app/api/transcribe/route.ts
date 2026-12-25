import { z } from "zod";
import { badInput, handle } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { getProviders } from "@/providers/registry";
import { Language, ScenarioId } from "@/schemas";

const MAX_BYTES = 1_000_000;
const Query = z.object({ scenarioId: ScenarioId, language: Language, topics: z.string().max(80).default(""), turn: z.coerce.number().int().min(0).max(10).default(0) });

export const POST = (req: Request) =>
  handle("transcribe", async () => {
    const query = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success || Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) throw badInput();
    const bytes = await req.arrayBuffer();
    const wav = bytes.byteLength <= MAX_BYTES ? parseWav(bytes) : null;
    if (!wav || wav.sampleRate !== 16000 || wav.durationSec < 0.6 || wav.durationSec > 28.5) throw badInput();
    const { recognizer, source } = getProviders();
    const { scenarioId, language, topics, turn } = query.data;
    const result = await recognizer.transcribe({ wav: bytes, settings: { scenarioId, language }, state: { turn, topicsCovered: topics.split(",").filter(Boolean) } });
    return Response.json({ ...result, durationSec: Math.round(wav.durationSec * 10) / 10, source });
  });
