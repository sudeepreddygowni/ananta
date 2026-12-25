import { badInput } from "@/lib/http";
import { SpeechRequest } from "@/schemas";
import { json, route } from "@/server/gateway";
import { speechEstimate, speechTimeout } from "@/server/speechLimits";

/** Longer than the longest wait in speechTimeout, so our own limit is the one that ends a slow call. */
export const maxDuration = 120;
export const POST = route({
  name: "speech", service: "tts", maxBytes: 8_000, timeoutMs: speechTimeout, read: (bytes) => json(SpeechRequest)(bytes),
  estimate: speechEstimate, researchOnly: ({ voice }) => voice === "latest",
  run: async (input, { providers: { synth, source }, ctx }) => {
    const voice = synth.capabilities().find((v) => v.key === input.voice);
    if (!voice) throw badInput();
    // The real API ignores unknown fields without an error, so undeclared settings are refused here.
    for (const [id, value] of Object.entries(input.settings)) {
      const control = voice.controls.find((c) => c.id === id);
      if (!control || typeof value !== "number" || value < control.min || value > control.max) throw badInput();
    }
    return new Response(await synth.synthesize(input, ctx), { headers: { "content-type": "audio/wav", "x-ananta-source": source, "x-ananta-voice": input.voice } });
  },
});
