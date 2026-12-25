import { ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import type { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import { DeliveryIntent, type SpeechRequest } from "@/schemas";
import { speechEstimate } from "./speechLimits";

export const SMOKE_LINE = "That is a strong result. What would you do differently next time?";
type Options = { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch; maxCredits: number; send: boolean; /** The owner's own words of approval, kept with the private record. */ approved?: string };
export type SmokeResult = {
  outcome: "dry-run" | "refused" | "ok" | "failed"; reason?: string; /** How many requests this would send, or sent. */ requests?: number; delivery?: DeliveryIntent; chars?: number; estimatedCredits?: number;
  status?: number | null; latencyMs?: number; providerRequestId?: string; warnings?: string[]; audioSec?: number;
  /** Only the dashboard knows. The owner fills this in. */
  actualCredits: null; audio?: ArrayBuffer; /** An answer we paid for but could not read. */ raw?: string;
};

/** What may be shown or shared about a request: no identifiers, no warning text, nothing the provider wrote. */
export const sanitised = ({ outcome, reason, requests, delivery, chars, estimatedCredits, status, latencyMs, audioSec, warnings }: SmokeResult) => ({ model: "Sarvam's latest TTS model", outcome, reason, requests, delivery, chars, estimatedCredits, status, latencyMs, audioSec, ...(warnings && { warnings: warnings.length }) });

/** One short expressive request to the latest model, outside the public gateway. It runs only on the owner's machine, and cannot send twice. */
export async function smoke({ apiKey, latest, fetch, maxCredits, send, approved }: Options): Promise<SmokeResult> {
  const no = (reason: string): SmokeResult => ({ outcome: "refused", reason, actualCredits: null });
  if (!latest) return no("The private model settings are missing or do not fit.");
  // The first delivery that adds something, because the point is to hear an expressive one.
  const delivery = DeliveryIntent.options.find((d) => { const x = latest.delivery[d]; return x.before || x.after || Object.keys(x.controls).length; });
  if (!delivery) return no("No delivery adds anything, so the request would not be expressive.");
  const input: SpeechRequest = { text: SMOKE_LINE, language: "en-IN", voice: "latest", delivery, settings: {} };
  const cost = speechEstimate(input, { latestTts: latest });
  if (!cost) return no("The price is not known.");
  const facts = { requests: 1, delivery, chars: cost.units, estimatedCredits: cost.milli / 1000, actualCredits: null };
  if (!send) return { outcome: "dry-run", ...facts };
  if (!approved?.trim()) return { ...no("The owner's approval is missing."), ...facts };
  if (!apiKey) return no("The API key is missing.");
  if (!(maxCredits > 0) || facts.estimatedCredits > maxCredits) return { ...no("The estimate is above the limit you gave, or no limit was given."), ...facts };

  let calls = 0, status: number | null = null, raw = "", noted: { providerRequestId?: string; warnings: string[] } = { warnings: [] };
  const once = (async (url: string, init: RequestInit) => {
    if (calls++) throw new Error("Only one request is allowed.");
    const res = await fetch(url, init);
    status = res.status;
    raw = await res.clone().text();
    return res;
  }) as typeof globalThis.fetch;
  const started = performance.now(), took = () => Math.round(performance.now() - started);
  try {
    const audio = await createSarvamProviders({ apiKey, latest, fetch: once }).synth.synthesize(input, { signal: AbortSignal.timeout(110_000), sending() {}, report() {}, note: (n) => { noted = { providerRequestId: n.providerRequestId, warnings: n.warnings ?? [] }; } });
    return { outcome: "ok", ...facts, ...noted, status, latencyMs: took(), audioSec: parseWav(audio)!.durationSec, audio };
  } catch (e) {
    return { outcome: "failed", ...facts, ...noted, status, latencyMs: took(), reason: e instanceof ProviderError ? e.code : "unexpected", ...(raw && { raw }) };
  }
}
