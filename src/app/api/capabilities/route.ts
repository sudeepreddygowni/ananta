import { handle } from "@/lib/http";
import { getProviders } from "@/providers/registry";

export const dynamic = "force-dynamic";
export const GET = () =>
  handle("capabilities", async () => {
    const { synth, source } = getProviders();
    return Response.json({ source, voices: synth.capabilities() });
  });
