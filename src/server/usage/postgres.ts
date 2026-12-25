import { STALE_SECONDS, type HoldResult, type Service, type UsageStore } from "./types";

/** The one method we need from a PostgreSQL client. Neon's pool, `pg` and PGlite all have it. */
export type SqlClient = { query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };

const at = (ms: number) => new Date(ms).toISOString();

/** Shared by every server instance. The limits are enforced inside the database, in db/migrations/0001_usage.sql. */
export function postgresStore(db: SqlClient): UsageStore {
  return {
    durable: true,
    openAccess: async ({ id, expiresAt, now }) => { await db.query("insert into ananta_access (id, created_at, expires_at) values ($1, $2, $3)", [id, at(now), at(expiresAt)]); },
    accessActive: async (id, now) => (await db.query("select 1 as ok from ananta_access where id = $1 and revoked_at is null and expires_at > $2", [id, at(now)])).rows.length > 0,
    revokeAccess: async (id, now) => { await db.query("update ananta_access set revoked_at = $2 where id = $1 and revoked_at is null", [id, at(now)]); },
    hit: async (bucket, windowSec, max, now) => {
      const { rows } = await db.query<{ hits: number }>(
        "insert into ananta_attempt (bucket, window_start) values ($1, $2) on conflict (bucket, window_start) do update set hits = ananta_attempt.hits + 1 returning hits",
        [bucket, Math.floor(now / (windowSec * 1000))]);
      return rows[0]!.hits <= max;
    },
    reserve: async (h) => {
      const l = h.limits;
      const { rows } = await db.query<{ result: HoldResult }>("select ananta_reserve($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) as result",
        [h.id, h.accessId, h.conversationId, h.requestKey, h.service, h.units, h.estimateMilli, at(h.now), l.requestMilli, l.conversationMilli, l.accessMilli, l.globalMilli, l.inFlight, STALE_SECONDS]);
      return rows[0]!.result;
    },
    settle: async (id, s) => { await db.query("select ananta_settle($1, $2, $3)", [id, s.status, s.status === "charged" ? (s.actualMilli ?? null) : null]); },
    halt: async () => { await db.query("update ananta_control set live_enabled = false"); },
    summary: async () => {
      const used = await db.query<{ used_milli: string | number }>("select used_milli from ananta_control");
      const by = await db.query<{ service: Service; calls: string; milli: string; units: string }>("select service, count(*) as calls, sum(counted_milli) as milli, sum(units) as units from ananta_usage group by service");
      return {
        usedMilli: Number(used.rows[0]!.used_milli),
        byService: Object.fromEntries(by.rows.map((r) => [r.service, { calls: Number(r.calls), milli: Number(r.milli), units: Number(r.units) }])),
      };
    },
  };
}
