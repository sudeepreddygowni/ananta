import { badInput } from "@/lib/http";
import { SpeechRequest } from "@/schemas";
import { json, route } from "@/server/gateway";
import { speakCost } from "@/server/prices";

export const POST = route({
  name: "speech", service: "tts", maxBytes: 8_000, timeoutMs: 30_000, read: (bytes) => json(SpeechRequest)(bytes),
  estimate: ({ text, voice }, c) => { const milli = speakCost(text.length, voice, c.latestTts); return milli === null ? null : { milli, units: text.length }; },
  run: async (input, { providers: { synth, source }, ctx }) => {
    const voice = synth.capabilities().find((v) => v.key === input.voice);
    if (!voice) throw badInput();
    // The real API ignores unknown fields without an error, so undeclared settings are refused here.
    for (const [id, value] of Object.entries(input.settings)) {
      const control = voice.controls.find((c) => c.id === id);
      if (!control || typeof value !== "number" || value < control.min || value > control.max) throw badInput();
    }
    return new Response(await synth.synthesize(input, ctx), { headers: { "content-type": "audio/wav", "x-ananta-source": source } });
  },
});
