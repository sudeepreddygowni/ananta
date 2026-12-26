import { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import type { AccessKind, Limits } from "./usage/types";

export type LiveConfig = { apiKey: string; sessionSecret: string; demoCode: string; generation: number; limits: Limits; research: { code: string; budgetMilli: number } | null; latestTts: LatestTtsConfig | null; /** Real documents may be sent to be read. Off until the owner has settled training and retention with the provider. */ documents: boolean };
export type LiveStatus = { ready: true; config: LiveConfig } | { ready: false; missing: string[] };
type Env = Record<string, string | undefined>;

const credits = (value: string | undefined): number | null => { const n = Number(value); return value?.trim() && Number.isFinite(n) && n > 0 && n <= 100_000 ? Math.floor(n * 1000) : null; };

/** What the owner approved: 165 credits for development (125, and 40 from the reserve on 26 December 2026) and 75 for research. No setting can raise the total above it. */
export const PROJECT_CEILING_CREDITS = 240;

export type Budgets = { totalMilli: number; developmentMilli: number; /** For the latest checkpoint of Sarvam's TTS model and the study's clips. */ researchMilli: number; requestMilli: number };
/** How the total is shared. Research has nothing until it is given a share, and the share always comes out of development's. */
export function budgets(env: Env = process.env): Budgets | null {
  const totalMilli = credits(env.ANANTA_GLOBAL_BUDGET_CREDITS), researchMilli = env.ANANTA_RESEARCH_BUDGET_CREDITS?.trim() ? credits(env.ANANTA_RESEARCH_BUDGET_CREDITS) : 0;
  const requestMilli = env.ANANTA_REQUEST_BUDGET_CREDITS?.trim() ? credits(env.ANANTA_REQUEST_BUDGET_CREDITS) : 2000;
  if (totalMilli === null || researchMilli === null || requestMilli === null || totalMilli > PROJECT_CEILING_CREDITS * 1000 || researchMilli >= totalMilli) return null;
  return { totalMilli, developmentMilli: totalMilli - researchMilli, researchMilli, requestMilli };
}

/** The limits for one kind of access. Demo and research each have a share of the total, and cannot touch the other's. */
export const limitsFor = ({ limits, research }: Pick<LiveConfig, "limits" | "research">, kind: AccessKind): Limits =>
  kind === "demo" ? limits : { ...limits, conversationMilli: research?.budgetMilli ?? 0, accessMilli: research?.budgetMilli ?? 0, poolMilli: research?.budgetMilli ?? 0 };

/** Reads the live settings. Anything missing or malformed keeps live mode off. Returns names only, never values. */
export function liveConfig(env: Env = process.env): LiveStatus {
  const missing: string[] = [];
  const need = <T>(name: string, value: T | null | undefined | false): T => { if (!value) missing.push(name); return value as T; };
  const optional = (name: string, fallback: number) => (env[name]?.trim() ? need(name, credits(env[name])) : fallback * 1000);

  need("ANANTA_PROVIDER_MODE", env.ANANTA_PROVIDER_MODE === "live");
  need("ANANTA_LIVE_ENABLED", env.ANANTA_LIVE_ENABLED === "true");
  const config: LiveConfig = {
    apiKey: need("SARVAM_API_KEY", env.SARVAM_API_KEY?.trim()),
    sessionSecret: need("ANANTA_SESSION_SECRET", (env.ANANTA_SESSION_SECRET ?? "").length >= 32 && env.ANANTA_SESSION_SECRET),
    demoCode: need("ANANTA_DEMO_CODE", (env.ANANTA_DEMO_CODE ?? "").length >= 12 && env.ANANTA_DEMO_CODE),
    generation: need("ANANTA_ACCESS_GENERATION", Math.max(0, Math.floor(Number(env.ANANTA_ACCESS_GENERATION?.trim() || 1)) || 0)),
    limits: {
      globalMilli: need("ANANTA_GLOBAL_BUDGET_CREDITS", (credits(env.ANANTA_GLOBAL_BUDGET_CREDITS) ?? Infinity) <= PROJECT_CEILING_CREDITS * 1000 && credits(env.ANANTA_GLOBAL_BUDGET_CREDITS)),
      accessMilli: optional("ANANTA_ACCESS_BUDGET_CREDITS", 30),
      conversationMilli: optional("ANANTA_SESSION_BUDGET_CREDITS", 15),
      requestMilli: optional("ANANTA_REQUEST_BUDGET_CREDITS", 2),
      poolMilli: 0, inFlight: 8,
    },
    research: null,
    latestTts: null,
    documents: env.ANANTA_DOCUMENTS_ALLOWED === "true",
  };
  if (env.ANANTA_RESEARCH_CODE?.trim()) {
    const code = env.ANANTA_RESEARCH_CODE, budget = credits(env.ANANTA_RESEARCH_BUDGET_CREDITS);
    need("ANANTA_RESEARCH_CODE", code.length >= 12 && code !== config.demoCode);
    // Research takes its share out of the total, so the total must be larger.
    config.research = { code, budgetMilli: need("ANANTA_RESEARCH_BUDGET_CREDITS", budget !== null && budget < config.limits.globalMilli && budget) };
  }
  // The research share is kept apart even when no research code is given out.
  const share = env.ANANTA_RESEARCH_BUDGET_CREDITS?.trim() ? credits(env.ANANTA_RESEARCH_BUDGET_CREDITS) : 0;
  if (share === null || share >= config.limits.globalMilli) { if (!missing.length) missing.push("ANANTA_RESEARCH_BUDGET_CREDITS"); }
  config.limits.poolMilli = config.limits.globalMilli - (share ?? 0);
  if (env.SARVAM_LATEST_TTS_CONFIG?.trim()) config.latestTts = need("SARVAM_LATEST_TTS_CONFIG", LatestTtsConfig.fromEnv(env.SARVAM_LATEST_TTS_CONFIG));
  return missing.length ? { ready: false, missing } : { ready: true, config };
}
