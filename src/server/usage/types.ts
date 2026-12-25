/** One credit is 1,000 milli-credits. Whole numbers only, always rounded up, so rounding never hides spending. */
export type Service = "stt" | "chat" | "tts" | "feedback" | "assist" | "document" | "translate" | "describe" | "plan";
/** Demo access is for judges and visitors. Research access is for the Voice Lab, with a budget of its own. */
export type AccessKind = "demo" | "research";
export type Limits = { requestMilli: number; conversationMilli: number; accessMilli: number; globalMilli: number; /** What everyone with this kind of access may spend together. */ poolMilli: number; inFlight: number };
export type Hold = { id: string; requestKey: string; accessId: string; conversationId: string; service: Service; estimateMilli: number; units: number; now: number; limits: Limits };
export type HoldResult = "ok" | "halted" | "no_access" | "duplicate" | "request_limit" | "busy" | "conversation_limit" | "access_limit" | "pool_limit" | "global_limit";
/**
 * charged: the provider answered. Without an actual cost, the estimate stands.
 * released: the provider was never reached, or refused before doing any work.
 * unknown: it may have been billed, so the whole estimate stays spent.
 */
export type Settlement = { status: "charged"; actualMilli?: number } | { status: "released" } | { status: "unknown" };
export type UsageSummary = { usedMilli: number; byKind: Partial<Record<AccessKind, number>>; byService: Partial<Record<Service, { calls: number; milli: number; units: number }>> };

/** Seconds after which an unsettled call is taken to have crashed. It stops blocking new calls, and still counts as spent. */
export const STALE_SECONDS = 120;

export interface UsageStore {
  /** True only for storage that every server instance shares. Live mode refuses anything else. */
  readonly durable: boolean;
  openAccess(a: { id: string; kind: AccessKind; expiresAt: number; now: number }): Promise<void>;
  accessActive(id: string, now: number): Promise<boolean>;
  revokeAccess(id: string, now: number): Promise<void>;
  /** Ends every access at once. */
  revokeAll(now: number): Promise<void>;
  /** What one access has spent so far, with running calls counted in full. */
  spent(accessId: string): Promise<number>;
  /** Counts one attempt. False when the bucket is already full for this window. */
  hit(bucket: string, windowSec: number, max: number, now: number): Promise<boolean>;
  /** Checks every limit and takes the estimate, as one indivisible step. */
  reserve(h: Hold): Promise<HoldResult>;
  /** Only the first settlement of a hold has any effect. */
  settle(id: string, s: Settlement): Promise<void>;
  /** Stops all live calls for everyone, without a redeploy. */
  halt(): Promise<void>;
  /** Allows live calls again. Only the owner's command line does this, never the site. */
  resume(): Promise<void>;
  summary(): Promise<UsageSummary>;
}
