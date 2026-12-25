import { SCENARIOS } from "@/features/scenarios/data";
import { badInput } from "@/lib/http";
import { PlanRequest } from "@/schemas/profile";
import { json, route } from "@/server/gateway";
import { chatCost, guessTokens, MAX_PLAN_TOKENS } from "@/server/prices";

export const POST = route({
  name: "plan", service: "plan", maxBytes: 60_000, timeoutMs: 40_000,
  read: (bytes) => { const input = json(PlanRequest)(bytes); if (!SCENARIOS.interview.characters.some((c) => c.id === input.characterId)) throw badInput(); return input; },
  estimate: ({ details, job }) => { const tokens = guessTokens([details, job]); return { milli: chatCost(tokens, MAX_PLAN_TOKENS), units: tokens + MAX_PLAN_TOKENS }; },
  run: async (input, { providers: { planner, source }, ctx }) => Response.json({ plan: await planner.plan(input, ctx), source }),
});
