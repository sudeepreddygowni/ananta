import { handle } from "@/lib/http";
import { fixtureProviders } from "@/providers/registry";

export const dynamic = "force-dynamic";
export const GET = () =>
  handle("capabilities", async () => {
    const { synth, source } = fixtureProviders();
    return Response.json({ source, voices: synth.capabilities() });
  });
