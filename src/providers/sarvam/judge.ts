import { z } from "zod";
import { toJudgement } from "@/features/review/evidence";
import { SCENARIOS } from "@/features/scenarios/data";
import { ProviderError } from "@/lib/http";
import type { Judgement } from "@/schemas";
import { judgeCost } from "@/server/prices";
import type { Judge } from "../types";
import type { Client } from "./client";

const Verdict = z.object({ answers: z.record(z.string(), z.object({ type: z.literal("noul"), noul: z.number().min(0).max(1) })), usage: z.object({ input_tokens: z.number() }) });

/** Returns probabilities, not text, so nothing can be invented. It names no sentence, so the evidence is the whole reply. */
export const sarvamJudge = (client: Client): Judge => ({
  assess: async ({ settings, nodeId, previousLine, reply }, ctx) => {
    // One more for each thing the job asks for. It asks what the reply shows, never whether it is so.
    const questions = [...SCENARIOS[settings.scenarioId].questions, ...(settings.plan?.requirements ?? []).map((r) => ({ id: r.id, test: `Does the reply describe something the speaker did or knows that shows this, which a job asks for: “${r.text}”?` }))];
    const { answers, usage } = await client.post("/v2/systemone", {
      model: "sarvam-prism", state: { asked: previousLine, reply }, questions: Object.fromEntries(questions.map((q) => [q.id, { type: "noul", instructions: q.test }])),
    }, Verdict, ctx);
    ctx?.report({ milli: judgeCost(usage.input_tokens) });
    if (questions.some((q) => !answers[q.id])) throw new ProviderError("model_invalid");
    return questions.map((q) => toJudgement({ questionId: q.id, pYes: answers[q.id]!.noul, nodeId, reply, quote: reply })).filter((j): j is Judgement => j !== null);
  },
});
