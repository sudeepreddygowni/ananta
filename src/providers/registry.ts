import { mockProviders } from "./mock";
import { createSarvamProviders } from "./sarvam";
import type { LiveConfig } from "@/server/config";
import type { Providers } from "./types";

/**
 * Where the owner has approved live calls from the app. While this is "none", no setting, key or request can reach a paid API.
 *   none   nowhere
 *   local  only a server on the owner's own machine, never a deployed site or CI
 *   all    the deployed site too
 * Change it only after approval in chat (CLAUDE.md, rule 1), in a commit that says so.
 */
export type LiveScope = "none" | "local" | "all";
export const LIVE_SCOPE: LiveScope = "local"; // Approved by the owner on 25 December 2026, for this machine only.
export const liveAllowed = (scope: LiveScope, env: Record<string, string | undefined>): boolean => scope === "all" || (scope === "local" && !env.VERCEL && !env.CI);

export const fixtureProviders = (): Providers => mockProviders;
export const liveProviders = (c: LiveConfig): Providers | null => (liveAllowed(LIVE_SCOPE, process.env) ? createSarvamProviders({ apiKey: c.apiKey, latest: c.latestTts, fetch: globalThis.fetch }) : null);
