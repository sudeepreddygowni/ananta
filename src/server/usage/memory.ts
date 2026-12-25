import { STALE_SECONDS, type AccessKind, type Hold, type UsageStore, type UsageSummary } from "./types";

type Row = Hold & { status: "held" | "charged" | "released" | "unknown"; milli: number };

/** For tests and local work. Server instances do not share it, so it says it is not durable and live mode will not use it. */
export function memoryStore({ liveEnabled = false } = {}): UsageStore {
  let live = liveEnabled;
  const access = new Map<string, { kind: AccessKind; expiresAt: number; revoked: boolean }>();
  const rows = new Map<string, Row>();
  const attempts = new Map<string, number>();
  const sum = (pick: (r: Row) => boolean) => [...rows.values()].filter(pick).reduce((n, r) => n + r.milli, 0);
  const active = (id: string, now: number) => { const a = access.get(id); return !!a && !a.revoked && a.expiresAt > now; };

  return {
    durable: false,
    openAccess: async ({ id, kind, expiresAt }) => { access.set(id, { kind, expiresAt, revoked: false }); },
    accessActive: async (id, now) => active(id, now),
    revokeAccess: async (id) => { const a = access.get(id); if (a) a.revoked = true; },
    revokeAll: async () => { for (const a of access.values()) a.revoked = true; },
    spent: async (id) => sum((r) => r.accessId === id),
    hit: async (bucket, windowSec, max, now) => {
      const key = `${bucket}|${Math.floor(now / (windowSec * 1000))}`;
      const n = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, n);
      return n <= max;
    },
    // No await inside, so nothing can run between the checks and the write.
    reserve: async (h) => {
      if (!live) return "halted";
      if (!active(h.accessId, h.now)) return "no_access";
      const all = [...rows.values()];
      if (all.some((r) => r.accessId === h.accessId && r.requestKey === h.requestKey)) return "duplicate";
      if (h.estimateMilli > h.limits.requestMilli) return "request_limit";
      const flying = all.filter((r) => r.status === "held" && r.now > h.now - STALE_SECONDS * 1000);
      if (flying.length >= h.limits.inFlight || flying.some((r) => r.accessId === h.accessId && r.service === h.service)) return "busy";
      if (sum((r) => r.accessId === h.accessId && r.conversationId === h.conversationId) + h.estimateMilli > h.limits.conversationMilli) return "conversation_limit";
      if (sum((r) => r.accessId === h.accessId) + h.estimateMilli > h.limits.accessMilli) return "access_limit";
      const kind = access.get(h.accessId)!.kind;
      if (sum((r) => access.get(r.accessId)!.kind === kind) + h.estimateMilli > h.limits.poolMilli) return "pool_limit";
      if (sum(() => true) + h.estimateMilli > h.limits.globalMilli) return "global_limit";
      rows.set(h.id, { ...h, status: "held", milli: h.estimateMilli });
      return "ok";
    },
    settle: async (id, s) => {
      const r = rows.get(id);
      if (!r || r.status !== "held") return;
      r.status = s.status;
      r.milli = s.status === "released" ? 0 : s.status === "charged" ? (s.actualMilli ?? r.estimateMilli) : r.estimateMilli;
    },
    halt: async () => { live = false; },
    resume: async () => { live = true; },
    summary: async () => {
      const byService: UsageSummary["byService"] = {}, byKind: UsageSummary["byKind"] = {};
      for (const r of rows.values()) {
        const t = (byService[r.service] ??= { calls: 0, milli: 0, units: 0 });
        const kind = access.get(r.accessId)!.kind;
        byKind[kind] = (byKind[kind] ?? 0) + r.milli;
        t.calls++; t.milli += r.milli; t.units += r.units;
      }
      return { usedMilli: sum(() => true), byService, byKind };
    },
  };
}
