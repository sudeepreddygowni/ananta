import { refuse } from "@/features/prepare/refuse";
import { ProviderError } from "@/lib/http";
import { LinesRequest } from "@/schemas/prepare";
import type { Deps } from "./deps";
import { json, route } from "./gateway";
import { chatCost, guessTokens, MAX_PLAN_TOKENS } from "./prices";

/** Suggests hard lines for one situation. A conversation we don't rehearse is refused here, before anything is held or sent. */
export const linesRoute = (deps?: Deps) => route({
  name: "lines", service: "plan", maxBytes: 12_000, timeoutMs: 40_000,
  read: (bytes) => { const input = json(LinesRequest)(bytes); if (refuse(input)) throw new ProviderError("refused"); return input; },
  estimate: (situation) => { const tokens = guessTokens(situation); return { milli: chatCost(tokens, MAX_PLAN_TOKENS), units: tokens + MAX_PLAN_TOKENS }; },
  run: async (situation, { providers: { lines, source }, ctx }) => Response.json({ lines: await lines.find(situation, ctx), source }),
}, deps);
