import { AssessRequest } from "@/schemas";
import { json, route } from "@/server/gateway";
import { guessTokens, judgeCost } from "@/server/prices";

export const POST = route({
  name: "assess", service: "feedback", maxBytes: 40_000, timeoutMs: 15_000, read: (bytes) => json(AssessRequest)(bytes),
  estimate: ({ settings, previousLine, reply }) => { const tokens = guessTokens([previousLine, reply, settings.plan?.requirements], 1500); return { milli: judgeCost(tokens), units: tokens }; },
  run: async (input, { providers: { judge, source }, ctx }) => Response.json({ judgements: await judge.assess(input, ctx), source }),
});
