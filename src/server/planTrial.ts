import { checkPlan, wrongWith } from "@/features/profile/plan";
import { locateQuote } from "@/features/review/evidence";
import { ProviderError } from "@/lib/http";
import { CHAT_MODEL, type Engine } from "@/providers/sarvam/chat";
import { createClient } from "@/providers/sarvam/client";
import { askPlanner } from "@/providers/sarvam/plan";
import type { PlanRequest } from "@/schemas/profile";
import { PEOPLE } from "./invented";
import { chatCost, guessTokens, MAX_PLAN_TOKENS } from "./prices";
import { Refused, unmetered, type Spend } from "./usage/metered";

/**
 * One question: does an open-weight model on Token Factory plan an interview better than Sarvam 105B? Three invented people, the same
 * words to both, one request each. The open model is not in the app, and joins it only if `verdict` says so.
 */
export const ENGINES = {
  "105B": { model: CHAT_MODEL, cost: chatCost },
  // Published price, 25 December 2026: ₹13.5 in and ₹45 out for a million tokens. It always thinks first, and that counts as output.
  GLM: { model: "glm5.3-flash", cost: (tokensIn: number, tokensOut: number) => Math.ceil((tokensIn * 13.5 + tokensOut * 45) / 1000 - 1e-9), extra: { reasoning_effort: "low" }, maxTokens: 3000 },
} satisfies Record<string, Engine>;
export type EngineName = keyof typeof ENGINES;

export type Score = { /** The app could use it. */ valid: boolean; asked: number; kept: number; /** Questions with a figure or name nobody gave. */ invented: number; topics: number; detailsUsed: number; /** Kept questions that test something the job asks for. */ forTheJob: number; requirements: number; requirementsExact: number };
const listOf = (x: unknown, key: string): unknown[] => { const v = x && typeof x === "object" ? (x as Record<string, unknown>)[key] : null; return Array.isArray(v) ? v : []; };
export function scorePlan(raw: unknown, i: PlanRequest): Score {
  const asked = listOf(raw, "questions"), wanted = listOf(raw, "requirements"), texts = asked.flatMap((q) => (q && typeof q === "object" && typeof (q as { question?: unknown }).question === "string" ? [(q as { question: string }).question] : []));
  const plan = checkPlan(raw, i), kept = plan?.questions ?? [], fine = texts.filter((t) => wrongWith(t, i) === null).length;
  const exact = wanted.filter((r) => typeof r === "string" && locateQuote(i.job, r)).length;
  return { valid: plan !== null, asked: asked.length, kept: plan ? kept.length : fine, invented: texts.filter((t) => wrongWith(t, i) === "fact").length, topics: new Set(kept.map((q) => q.topic)).size, detailsUsed: new Set(kept.flatMap((q) => (q.about === null ? [] : [q.about]))).size, forTheJob: kept.filter((q) => q.requirement !== null).length, requirements: wanted.length, requirementsExact: exact };
}

type Run = { score: Score; ms: number };
const sum = (r: Run[], k: "invented" | "forTheJob" | "detailsUsed") => r.reduce((n, x) => n + x.score[k], 0);
/** Written before any request was sent. `preferred` is how many of the three plans a person chose without knowing which model wrote them. Three plans can't prove much, so the rule asks for a clear win. */
export function verdict(now: Run[], other: Run[], preferred: number | null): { add: boolean; why: string } {
  const no = (why: string) => ({ add: false, why }), valid = (r: Run[]) => r.filter((x) => x.score.valid).length;
  if (valid(other) < valid(now)) return no("It gave fewer usable plans.");
  if (sum(other, "invented") > sum(now, "invented")) return no("It made up more facts.");
  if (other.some((x) => x.ms > 20_000)) return no("Someone would wait more than 20 seconds.");
  if (sum(other, "forTheJob") + sum(other, "detailsUsed") <= sum(now, "forTheJob") + sum(now, "detailsUsed")) return no("Its questions are not tied more closely to the person and the job.");
  if (preferred === null) return no("Nobody has compared the plans blind yet.");
  return preferred * 2 > other.length ? { add: true, why: "It is at least as safe, more closely tied to the person and the job, and preferred blind." } : no("A person did not prefer it.");
}

export type TrialRow = { person: string; engine: EngineName; outcome: "dry-run" | "ok" | "failed" | "refused"; estimateMilli: number; reportedMilli?: number | null; ms?: number; score?: Score; raw?: string; reason?: string };
export async function runTrial(o: { send: boolean; apiKey: string; maxMilli: number; fetch: typeof fetch; spend?: Spend }): Promise<TrialRow[]> {
  const rows: TrialRow[] = [];
  let left = o.maxMilli;
  for (const [n, { id, request }] of PEOPLE.entries()) for (const engine of (n % 2 ? ["GLM", "105B"] : ["105B", "GLM"]) as EngineName[]) {
    const e: Engine = ENGINES[engine], tokens = guessTokens([request.details, request.job]), most = e.maxTokens ?? MAX_PLAN_TOKENS, base = { person: id, engine, estimateMilli: e.cost(tokens, most) };
    if (!o.send) { rows.push({ ...base, outcome: "dry-run" }); continue; }
    if (base.estimateMilli > left) { rows.push({ ...base, outcome: "refused", reason: "The estimate is above what is left of the approved limit." }); return rows; }
    let reportedMilli: number | null = null;
    const started = performance.now();
    try {
      const raw = await (o.spend ?? unmetered)({ service: "plan", milli: base.estimateMilli, units: tokens + most }, (t) => askPlanner(createClient({ apiKey: o.apiKey, fetch: o.fetch }), request, { signal: AbortSignal.timeout(60_000), sending: t.sending, report: (u) => { reportedMilli = u.milli; t.report(u); } }, e));
      const ms = Math.round(performance.now() - started);
      let data: unknown = null;
      try { data = JSON.parse(raw); } catch {}
      rows.push({ ...base, outcome: "ok", reportedMilli, ms, score: scorePlan(data, request), raw });
    } catch (err) {
      rows.push({ ...base, outcome: err instanceof Refused ? "refused" : "failed", reportedMilli, ms: Math.round(performance.now() - started), reason: err instanceof ProviderError ? err.code : err instanceof Refused ? err.message : "unexpected" });
      if (err instanceof Refused || (err instanceof ProviderError && err.code === "no_credits")) return rows;
    }
    left -= reportedMilli ?? base.estimateMilli;
  }
  return rows;
}
