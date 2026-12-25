import { z } from "zod";
import { badInput } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { Language } from "@/schemas";
import { route } from "@/server/gateway";
import { describeCost } from "@/server/prices";

const Query = z.object({ language: Language });

/** One recording about the person's own work, sorted into details for them to check. Conversations keep using speech to text. */
export const POST = route({
  name: "describe", service: "describe", maxBytes: 1_000_000, timeoutMs: 40_000,
  read: (bytes, req) => {
    const q = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams)), wav = q.success ? parseWav(bytes) : null;
    if (!q.success || !wav || wav.sampleRate !== 16000 || wav.durationSec < 0.6 || wav.durationSec > 28.5) throw badInput();
    return { wav: bytes, durationSec: wav.durationSec, language: q.data.language };
  },
  estimate: ({ durationSec }) => ({ milli: describeCost(durationSec), units: Math.ceil(durationSec * 10) }),
  run: async (input, { providers: { describer, source }, ctx }) => Response.json({ ...(await describer.describe(input, ctx)), source }),
});
