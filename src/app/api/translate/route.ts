import { TranslateRequest } from "@/schemas/profile";
import { json, route } from "@/server/gateway";
import { translateCost } from "@/server/prices";

/** One line at a time, when someone asks. Nothing here can translate a whole conversation. */
export const POST = route({
  name: "translate", service: "translate", maxBytes: 8_000, timeoutMs: 20_000, read: (bytes) => json(TranslateRequest)(bytes),
  estimate: ({ text }) => ({ milli: translateCost(text.length), units: text.length }),
  run: async (input, { providers: { translator, source }, ctx }) => Response.json({ text: await translator.translate(input, ctx), source }),
});
