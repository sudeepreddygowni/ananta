import { mockProviders } from "./mock";
import { createSarvamProviders } from "./sarvam";
import type { LiveConfig } from "@/server/config";
import type { Providers } from "./types";

/**
 * The owner has not approved a live call yet. While this is false, no setting, key or request can reach a paid API.
 * Change it only after approval in chat (CLAUDE.md, rule 1), in a commit that says so.
 */
export const LIVE_APPROVED: boolean = false;

export const fixtureProviders = (): Providers => mockProviders;
export const liveProviders = (c: LiveConfig): Providers | null => (LIVE_APPROVED ? createSarvamProviders({ apiKey: c.apiKey, latest: c.latestTts, fetch: globalThis.fetch }) : null);
