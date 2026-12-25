import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { migrate } from "./migrate";
import { postgresStore } from "./postgres";
import type { UsageStore } from "./types";

/**
 * A real PostgreSQL in a folder that Git ignores, for the owner's own machine only. One process may open it, which is all a local
 * server is. It keeps spending across restarts. A deployed site has many processes, so connectStore() never uses this there.
 */
type Shared = { anantaUsage?: Promise<UsageStore> };
const DIR = "private/usage-db", MIGRATIONS = "db/migrations";

export const localStore = (): Promise<UsageStore> => ((globalThis as Shared).anantaUsage ??= open());

async function open(): Promise<UsageStore> {
  const name = "@electric-sql/pglite"; // a variable, so the bundler leaves this development package out of the site
  const { PGlite } = (await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ name)) as typeof import("@electric-sql/pglite");
  mkdirSync(DIR, { recursive: true });
  const db = await PGlite.create(DIR);
  await migrate(db, readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).map((f) => ({ name: f, sql: readFileSync(`${MIGRATIONS}/${f}`, "utf8") })));
  return postgresStore(db);
}
