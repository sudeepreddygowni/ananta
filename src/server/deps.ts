import { liveProviders } from "@/providers/registry";
import type { Providers } from "@/providers/types";
import { liveConfig, type LiveConfig } from "./config";
import type { UsageStore } from "./usage/types";

export type Live = { config: LiveConfig; store: UsageStore; providers: Providers };
export type Deps = { now(): number; live(): Promise<Live | null> };

/**
 * The shared usage store. There is none yet: Neon needs the owner's approval, and an in-memory counter cannot protect credits
 * across server instances. Phase 03C returns postgresStore(pool) here.
 */
const connectStore = async (): Promise<UsageStore | null> => null;

/** Null unless every condition holds: approval in code, complete settings, and storage that all instances share. */
async function live(): Promise<Live | null> {
  const status = liveConfig();
  if (!status.ready) return null;
  const providers = liveProviders(status.config);
  const store = providers && (await connectStore());
  return store ? { config: status.config, store, providers } : null;
}

export const defaultDeps: Deps = { now: Date.now, live };
