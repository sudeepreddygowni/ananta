import { handle, ProviderError } from "@/lib/http";
import { fixtureProviders } from "@/providers/registry";
import { cookieFrom, readToken } from "./access";
import type { Deps } from "./deps";

/** Lists the voices. It costs nothing, but the live list needs access, because it says what the private configuration can do. */
export const capabilitiesHandler = (deps: Deps) => (req: Request) =>
  handle("capabilities", async () => {
    if (req.headers.get("x-ananta-mode") !== "live") { const { synth, source } = fixtureProviders(); return Response.json({ source, voices: synth.capabilities() }); }
    const live = await deps.live(), now = deps.now();
    if (!live?.store.durable) throw new ProviderError("live_off");
    const access = readToken(live.config, cookieFrom(req), now);
    if (!access || !(await live.store.accessActive(access.id, now))) throw new ProviderError("unauthorised");
    const voices = live.providers.synth.capabilities().map((v) => (v.key === "latest" && !v.closed && access.kind !== "research" ? { ...v, closed: "It is open only for research sessions." } : v));
    return Response.json({ source: live.providers.source, voices });
  });
