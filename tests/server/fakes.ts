import type { LiveConfig } from "@/server/config";
import { memoryStore } from "@/server/usage/memory";
import type { Hold, UsageStore } from "@/server/usage/types";

export const LIMITS = { requestMilli: 1_000, conversationMilli: 3_000, accessMilli: 5_000, globalMilli: 8_000, poolMilli: 100_000, inFlight: 4 };
export const config = (over: Partial<LiveConfig> = {}): LiveConfig => ({
  apiKey: "test-key-not-real", sessionSecret: "s".repeat(40), demoCode: "correct-horse-battery", generation: 1, limits: LIMITS, research: null, latestTts: null, documents: true, ...over,
});
export const T0 = Date.UTC(2030, 0, 1);
export const hold = (over: Partial<Hold> = {}): Hold => ({
  id: crypto.randomUUID(), requestKey: crypto.randomUUID(), accessId: "a1", conversationId: "c1", service: "tts", estimateMilli: 800, units: 400, now: T0, limits: LIMITS, ...over,
});
/** Pretends to be durable, so the gateway's live path can be tested without a database. */
export const durableFake = (): UsageStore => ({ ...memoryStore({ liveEnabled: true }), durable: true });

/** Every live setting, with made-up values. They are repeated letters so that nobody can mistake them for real ones. */
export const LIVE_ENV = {
  ANANTA_PROVIDER_MODE: "live", ANANTA_LIVE_ENABLED: "true", ANANTA_GLOBAL_BUDGET_CREDITS: "50",
  SARVAM_API_KEY: "k".repeat(12), ANANTA_SESSION_SECRET: "x".repeat(32), ANANTA_DEMO_CODE: "d".repeat(16),
};
