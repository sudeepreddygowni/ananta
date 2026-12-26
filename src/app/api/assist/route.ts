import { modeOf } from "@/features/scenarios/data";
import { badInput, ProviderError } from "@/lib/http";
import { AssistRequest, AssistResponse } from "@/schemas";
import { json, route } from "@/server/gateway";
import { chatCost, guessTokens, MAX_ASSIST_TOKENS } from "@/server/prices";

export const POST = route({
  name: "assist", service: "assist", maxBytes: 60_000, timeoutMs: 30_000,
  read: (bytes) => {
    const input = json(AssistRequest)(bytes);
    if (input.state.outcome !== "open") throw badInput();
    if (modeOf(input.settings) === "challenge" && !input.after) throw new ProviderError("help_off"); // the rule holds here, not only in the page
    return input;
  },
  estimate: ({ settings, previousLine, draft, state }) => { const tokens = guessTokens([previousLine, draft, state, settings.own]); return { milli: chatCost(tokens, MAX_ASSIST_TOKENS), units: tokens + MAX_ASSIST_TOKENS }; },
  run: async (input, { providers: { assistant, source }, ctx }) => {
    const answer = AssistResponse.safeParse({ ...(await assistant.suggest(input, ctx)), source });
    if (!answer.success) throw new ProviderError("model_invalid");
    return Response.json(answer.data);
  },
});
