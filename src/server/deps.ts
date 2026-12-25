import { liveProviders } from "@/providers/registry";
import type { Providers } from "@/providers/types";
import { liveConfig, type LiveConfig } from "./config";
import { postgresStore } from "./usage/postgres";
import type { UsageStore } from "./usage/types";

export type Live = { config: LiveConfig; store: UsageStore; providers: Providers };
export type Deps = { now(): number; live(): Promise<Live | null> };

let shared: Promise<UsageStore> | null = null;

/**
 * The shared usage store. Null until ANANTA_DATABASE_URL is set, which keeps live mode off: a counter in memory cannot protect
 * credits across server instances. "local" means a database file on the owner's machine, and is refused on a deployed site.
 */
export async function connectStore(env: Record<string, string | undefined> = process.env): Promise<UsageStore | null> {
  const url = env.ANANTA_DATABASE_URL?.trim();
  if (!url) return null;
  if (url === "local") return env.VERCEL ? null : (await import("./usage/local")).localStore();
  if (!/^postgres(?:ql)?:\/\//.test(url)) return null;
  shared ??= import("pg").then(({ default: { Pool } }) => {
    const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000, query_timeout: 5_000 });
    // query_timeout is kept on our side: a pooled Neon address may refuse settings sent while connecting.
    pool.on("error", () => {}); // an idle connection was closed; the next query opens another
    return postgresStore(pool as unknown as Parameters<typeof postgresStore>[0]);
  });
  return shared;
}

/** Null unless every condition holds: approval in code, complete settings, and storage that all instances share. */
async function live(): Promise<Live | null> {
  const status = liveConfig();
  if (!status.ready) return null;
  const providers = liveProviders(status.config);
  const store = providers && (await connectStore());
  return store ? { config: status.config, store, providers } : null;
}

export const defaultDeps: Deps = { now: Date.now, live };
