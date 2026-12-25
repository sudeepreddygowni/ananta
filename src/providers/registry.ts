import { ProviderError } from "@/lib/http";
import { mockProviders } from "./mock";
import type { Providers } from "./types";

/**
 * Live adapters do not exist in this build, so no setting, key or request can reach a paid API.
 * Phase 03 replaces the throw below after the owner approves live calls.
 */
export const providerMode = (): "live" | "fixture" => (process.env.ANANTA_PROVIDER_MODE === "live" ? "live" : "fixture");

export function getProviders(): Providers {
  if (providerMode() === "live") throw new ProviderError("live_off");
  return mockProviders;
}
