import { createHash } from "node:crypto";

/** Runs several statements at once, without parameters. PGlite calls it `exec`; for `pg`, wrap `query`. */
export type Runner = { exec(sql: string): Promise<unknown>; query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };
export type Migration = { name: string; sql: string };

/** Applies each file once, in order, each in its own transaction. Returns the names it applied. Files already applied may never change. */
export async function migrate(db: Runner, files: Migration[]): Promise<string[]> {
  await db.exec("create table if not exists ananta_migration (name varchar(80) primary key, hash varchar(64) not null, applied_at timestamptz not null default now())");
  const { rows } = await db.query<{ name: string; hash: string }>("select name, hash from ananta_migration");
  const known = new Map(rows.map((r) => [r.name, r.hash])), done: string[] = [];
  for (const { name, sql } of [...files].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const hash = createHash("sha256").update(sql).digest("hex");
    if (known.has(name)) { if (known.get(name) !== hash) throw new Error(`${name} was applied and has changed since. Add a new file instead.`); continue; }
    if (!/^[\w.-]+$/.test(name)) throw new Error("A migration has an unusual file name.");
    try { await db.exec(`begin;\n${sql}\n;insert into ananta_migration (name, hash) values ('${name}', '${hash}');\ncommit;`); }
    catch (e) { await db.exec("rollback").catch(() => {}); throw e; }
    done.push(name);
  }
  return done;
}
