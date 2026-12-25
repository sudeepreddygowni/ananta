import { badInput, handle, readJson } from "@/lib/http";
import { getProviders } from "@/providers/registry";
import { SpeechRequest } from "@/schemas";

export const POST = (req: Request) =>
  handle("speech", async () => {
    const input = await readJson(req, SpeechRequest);
    const { synth, source } = getProviders();
    const voice = synth.capabilities().find((v) => v.key === input.voice);
    if (!voice) throw badInput();
    // The real API ignores unknown fields without an error, so undeclared settings are refused here.
    for (const [id, value] of Object.entries(input.settings)) {
      const control = voice.controls.find((c) => c.id === id);
      if (!control || typeof value !== "number" || value < control.min || value > control.max) throw badInput();
    }
    return new Response(await synth.synthesize(input), { headers: { "content-type": "audio/wav", "x-ananta-source": source } });
  });
