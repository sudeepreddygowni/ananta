import { plan } from "@/features/languages/registry";
import { SCENARIOS } from "@/features/scenarios/data";
import { applyTurn } from "@/features/simulation/engine/reducer";
import { badInput, ProviderError } from "@/lib/http";
import { ModelTurn, TurnRequest } from "@/schemas";
import { json, route } from "@/server/gateway";
import { chatCost, guessTokens, MAX_REPLY_TOKENS } from "@/server/prices";

export const POST = route({
  name: "turn", service: "chat", maxBytes: 120_000, timeoutMs: 30_000,
  read: (bytes) => {
    const input = json(TurnRequest)(bytes), { settings, state } = input;
    if (state.outcome !== "open" || !SCENARIOS[settings.scenarioId].characters.some((c) => c.id === settings.characterId)) throw badInput();
    if ((settings.scenarioId === "offer") !== (state.offer !== null)) throw badInput();
    return input;
  },
  estimate: ({ settings, history, reply, state }) => { const tokens = guessTokens([history, reply, state, settings.plan, settings.own]); return { milli: chatCost(tokens, MAX_REPLY_TOKENS), units: tokens + MAX_REPLY_TOKENS }; },
  run: async ({ settings, history, state, reply, nodeId }, { providers, ctx }) => {
    if (!plan(settings, providers.source).ok) throw new ProviderError("unsupported_language");
    const proposed = ModelTurn.safeParse(await providers.character.respond({ settings, history, state, reply }, ctx));
    if (!proposed.success) throw new ProviderError("model_invalid");
    const result = applyTurn(state, proposed.data, { scenarioId: settings.scenarioId, seed: settings.seed, nodeId, userText: reply });
    if (!result.ok) { ctx.note?.({ answer: "against the rules" }); throw new ProviderError("model_invalid"); }
    return Response.json({ character: { text: proposed.data.dialogue, delivery: proposed.data.delivery }, state: result.state, source: providers.source });
  },
});
