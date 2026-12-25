import type { SqlClient } from "./postgres";
import type { AccessKind, Service } from "./types";

/** Spending that happened before every script used the shared counter. `basis` says how we know. */
export type HistoryEntry = { id: string; at: string; service: Service; milli: number; /** Requests, when they were counted. */ calls: number; basis: "recorded" | "measured" | "estimated" | "remainder"; what: string };
const HISTORY = "history";

/** Adds each entry once, however often it runs, in one statement with the total. Returns what it added. */
export async function importHistory(db: SqlClient, entries: HistoryEntry[]): Promise<number> {
  await db.query("insert into ananta_access (id, kind, created_at, expires_at, revoked_at) values ($1, 'demo', now(), now(), now()) on conflict (id) do nothing", [HISTORY]);
  const { rows } = await db.query<{ milli: string | number }>(
    `with entry as (select * from jsonb_to_recordset($1::jsonb) as x(id text, at timestamptz, service text, milli integer, calls integer)),
     added as (insert into ananta_usage (id, access_id, conversation_id, request_key, service, status, units, estimate_milli, counted_milli, created_at, settled_at)
       select gen_random_uuid(), $2, $2, id, service, 'charged', calls, milli, milli, at, at from entry on conflict (access_id, request_key) do nothing returning counted_milli),
     total as (select coalesce(sum(counted_milli), 0) as milli from added),
     moved as (update ananta_control set used_milli = used_milli + (select milli from total) where id = 1 returning 1)
     select milli from total, moved`, [JSON.stringify(entries), HISTORY]);
  return Number(rows[0]!.milli);
}

export type Ledger = { countedMilli: number; historyMilli: number; /** Counted by the app and by scripts, request by request. */ appMilli: number; heldMilli: number; byKind: Partial<Record<AccessKind, number>> };
export async function ledgerOf(db: SqlClient): Promise<Ledger> {
  const { rows } = await db.query<{ kind: AccessKind; history: boolean; held: boolean; milli: string }>(
    "select a.kind, a.id = $1 as history, u.status = 'held' as held, sum(u.counted_milli) as milli from ananta_usage u join ananta_access a on a.id = u.access_id group by 1, 2, 3", [HISTORY]);
  const total = (pick: (r: (typeof rows)[number]) => boolean) => rows.filter(pick).reduce((n, r) => n + Number(r.milli), 0), control = await db.query<{ used_milli: string }>("select used_milli from ananta_control");
  return { countedMilli: Number(control.rows[0]!.used_milli), historyMilli: total((r) => r.history), appMilli: total((r) => !r.history && !r.held), heldMilli: total((r) => r.held),
    byKind: Object.fromEntries([...new Set(rows.map((r) => r.kind))].map((k) => [k, total((r) => r.kind === k)])) };
}
