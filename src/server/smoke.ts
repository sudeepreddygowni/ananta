import { ProviderError } from "@/lib/http";
import { parseWav, peaks } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import type { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import type { SpeechRequest } from "@/schemas";
import { scriptById } from "@/features/lab/scripts";
import { speechEstimate } from "./speechLimits";
import { Refused, unmetered, type Spend } from "./usage/metered";

/** A short line from the study whose words suit any delivery. It is sent as it is, with no delivery and no settings. */
export const SMOKE_LINE = scriptById("D-1")!;
type Options = { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch; maxCredits: number; send: boolean; /** The owner's own words of approval, kept with the private record. */ approved?: string; /** Permission from the shared counter. */ spend?: Spend };
export type SmokeResult = {
  outcome: "dry-run" | "refused" | "ok" | "failed"; reason?: string; /** How many requests this would send, or sent. */ requests?: number; chars?: number; estimatedCredits?: number;
  status?: number | null; latencyMs?: number; providerRequestId?: string; warnings?: string[]; audioSec?: number;
  sound?: { format: string; sampleRate: number; /** Loudest sample, 0 to 1. */ peak: number; /** Share of samples at full scale. */ clipped: number };
  /** Names only, of the fields and headers in the answer, to see whether any describes billing. Kept in private. */ seen?: { fields: string[]; headers: string[] };
  /** Only the dashboard knows. The owner fills this in. */
  actualCredits: null; audio?: ArrayBuffer; /** An answer we paid for but could not read. */ raw?: string;
};

/** What may be shown or shared about a request: no identifiers, no warning text, nothing the provider wrote. */
export const sanitised = ({ outcome, reason, requests, chars, estimatedCredits, status, latencyMs, audioSec, sound, seen, warnings }: SmokeResult) => ({
  model: "The latest checkpoint of Sarvam's TTS model", outcome, reason, requests, chars, estimatedCredits, status, latencyMs, audioSec, ...(sound && { sound, silent: sound.peak < 0.02 }),
  ...(seen && { billingFacts: [...seen.fields, ...seen.headers].some((x) => /credit|cost|bill|charge|usage|balance/i.test(x)) }), ...(warnings && { warnings: warnings.length }),
});

/** One short request to the latest model, outside the public gateway. It runs only on the owner's machine, and cannot send twice. */
export async function smoke({ apiKey, latest, fetch, maxCredits, send, approved, spend = unmetered }: Options): Promise<SmokeResult> {
  const no = (reason: string): SmokeResult => ({ outcome: "refused", reason, actualCredits: null });
  if (!latest) return no("The private model settings are missing or do not fit.");
  const input: SpeechRequest = { text: SMOKE_LINE.text, language: SMOKE_LINE.language, voice: "latest", delivery: "neutral", settings: {} };
  const cost = speechEstimate(input, { latestTts: latest });
  if (!cost) return no("The price is not known.");
  const facts = { requests: 1, chars: cost.units, estimatedCredits: cost.milli / 1000, actualCredits: null };
  if (!send) return { outcome: "dry-run", ...facts };
  if (!approved?.trim()) return { ...no("The owner's approval is missing."), ...facts };
  if (!apiKey) return no("The API key is missing.");
  if (!(maxCredits > 0) || facts.estimatedCredits > maxCredits) return { ...no("The estimate is above the limit you gave, or no limit was given."), ...facts };

  let calls = 0, status: number | null = null, raw = "", seen: SmokeResult["seen"], noted: { providerRequestId?: string; warnings: string[] } = { warnings: [] };
  const once = (async (url: string, init: RequestInit) => {
    if (calls++) throw new Error("Only one request is allowed.");
    const res = await fetch(url, init);
    status = res.status;
    raw = await res.clone().text();
    let body: unknown; try { body = JSON.parse(raw); } catch { /* not JSON, and kept as it came */ }
    seen = { fields: body && typeof body === "object" ? Object.keys(body).sort((a, b) => a.localeCompare(b)) : [], headers: [...res.headers.keys()] };
    return res;
  }) as typeof globalThis.fetch;
  const started = performance.now(), took = () => Math.round(performance.now() - started);
  try {
    const audio = await spend({ service: "tts", milli: cost.milli, units: cost.units }, (t) => createSarvamProviders({ apiKey, latest, fetch: once }).synth.synthesize(input, { signal: AbortSignal.timeout(110_000), ...t, note: (n) => { noted = { providerRequestId: n.providerRequestId, warnings: n.warnings ?? [] }; } }));
    const { samples, sampleRate, durationSec } = parseWav(audio)!, clipped = samples.filter((v) => Math.abs(v) >= 0.999).length / samples.length;
    return { outcome: "ok", ...facts, ...noted, seen, status, latencyMs: took(), audioSec: durationSec, sound: { format: "WAV, 16-bit mono", sampleRate, peak: Math.round(Math.max(0, ...peaks(samples, 50)) * 1000) / 1000, clipped }, audio };
  } catch (e) {
    if (e instanceof Refused) return { ...no(e.message), ...facts };
    return { outcome: "failed", ...facts, ...noted, ...(seen && { seen }), status, latencyMs: took(), reason: e instanceof ProviderError ? e.code : "unexpected", ...(raw && { raw }) };
  }
}
