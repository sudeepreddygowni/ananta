import { applyTurn } from "@/features/simulation/engine/reducer";
import { SCENARIOS } from "@/features/scenarios/data";
import { badInput, handle, ProviderError, readJson } from "@/lib/http";
import { getProviders } from "@/providers/registry";
import { ModelTurn, TurnRequest } from "@/schemas";

export const POST = (req: Request) =>
  handle("turn", async () => {
    const input = await readJson(req, TurnRequest);
    const { settings, history, state, reply, nodeId } = input;
    if (state.outcome !== "open" || !SCENARIOS[settings.scenarioId].characters.some((c) => c.id === settings.characterId)) throw badInput();
    if ((settings.scenarioId === "offer") !== (state.offer !== null)) throw badInput();

    const providers = getProviders();
    const proposed = ModelTurn.safeParse(await providers.character.respond({ settings, history, state, reply }));
    if (!proposed.success) throw new ProviderError("model_invalid");
    const result = applyTurn(state, proposed.data, { scenarioId: settings.scenarioId, seed: settings.seed, nodeId, userText: reply });
    if (!result.ok) throw new ProviderError("model_invalid");
    return Response.json({ character: { text: proposed.data.dialogue, delivery: proposed.data.delivery }, state: result.state, source: providers.source });
  });
