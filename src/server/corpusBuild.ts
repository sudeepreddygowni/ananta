import { canonical, clipsOf, sha256, type Made, type Spec, type Wanted } from "@/features/lab/corpus";
import { scriptById } from "@/features/lab/scripts";
import { ProviderError } from "@/lib/http";
import { parseWav, peaks } from "@/lib/wav";
import type { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import type { SpeechSynth } from "@/providers/types";
import type { SpeechRequest } from "@/schemas";
import { speechEstimate } from "./speechLimits";
import { Refused, unmetered, type Spend } from "./usage/metered";

const lineOf = ({ scriptId, condition }: Wanted): SpeechRequest => { const s = scriptById(scriptId)!; return { text: s.text, language: s.language, ...condition }; };

/** What is left to make and what it costs at most. `credits` is null while any price is unknown, and then nothing may be sent. */
export function planBuild(spec: Spec, have: ReadonlySet<string>, latest: LatestTtsConfig | null) {
  const wanted = clipsOf(spec), missing = wanted.filter((w) => !have.has(w.id)), costs = missing.map((w) => (w.condition.voice === "latest" && !latest ? null : speechEstimate(lineOf(w), { latestTts: latest })));
  const sum = costs.reduce<number | null>((n, c) => (n === null || !c ? null : n + c.milli), 0);
  return { clips: wanted.length, requests: missing.length, characters: missing.reduce((n, w) => n + lineOf(w).text.length, 0), credits: sum === null ? null : sum / 1000, missing };
}

/** A fingerprint of the private settings that shape the sound. Clips made with other settings do not belong in one set. */
export const setupOf = (latest: LatestTtsConfig) => sha256(canonical({ ...latest, creditsPer1000Chars: null, priceConfirmed: false }));

export type Entry = { id: string; at: string; outcome: "sent" | "made" | "failed"; milli?: number; reason?: string; generationMs?: number };
/** The owner's approvals, one for each set. A set that is not listed can't be made, and neither can one request more than its line says. */
export const BATCHES: Partial<Record<string, { requests: number; milli: number }>> = { /** Approved on 25 December 2026, on condition of the private review. */ "exp-1": { requests: 30, milli: 7036 } };

/** Why the next run would go past the approved batch, or null. Every request ever sent for the set counts, whether it worked or not. */
export function outsideBatch(plan: { requests: number; credits: number | null }, journal: readonly Entry[], batch: { requests: number; milli: number } | undefined): string | null {
  if (!batch) return "The owner has not approved this set.";
  if (plan.credits === null) return "A price is not known.";
  const sent = journal.filter((e) => e.outcome === "sent"), requests = sent.length + plan.requests, milli = sent.reduce((n, e) => n + (e.milli ?? 0), 0) + Math.round(plan.credits * 1000);
  if (requests > batch.requests) return `That would be ${requests} requests, and ${batch.requests} are approved.`;
  return milli > batch.milli ? `That could cost ${milli / 1000} credits, and ${batch.milli / 1000} are approved.` : null;
}

type Options = {
  spec: Spec; synth: SpeechSynth; latest: LatestTtsConfig | null; maxCredits: number; /** The owner's own words of approval, kept with the record. */ approved: string;
  /** Clips already made, and requests already sent, from earlier runs. */ have: ReadonlySet<string>; journal: readonly Entry[]; /** Ask again for clips whose request failed. Each may be paid for twice, so the owner says so. */ again?: boolean; /** Permission from the shared counter, asked for before each request. */ spend?: Spend;
  record: (e: Entry) => void; save: (id: string, wav: ArrayBuffer) => string; now?: () => string;
};

/** Makes what is missing, one request at a time. A clip that exists is never made again, and nothing is retried on its own. */
export async function buildCorpus(o: Options): Promise<{ outcome: "refused" | "stopped" | "complete" | "incomplete"; reason?: string; sent: number; failed: number; credits: number; made: Map<string, Made> }> {
  const plan = planBuild(o.spec, o.have, o.latest), made = new Map<string, Made>(), now = o.now ?? (() => new Date().toISOString());
  const end = (outcome: "refused" | "stopped" | "complete" | "incomplete", reason?: string) => ({ outcome, ...(reason && { reason }), sent, failed, credits: spent / 1000, made });
  let sent = 0, failed = 0, spent = 0;
  if (plan.credits === null) return end("refused", "A price is not known.");
  if (!o.approved.trim()) return end("refused", "The owner's approval is missing.");
  if (!(o.maxCredits > 0) && plan.credits > 0) return end("refused", "No limit was given.");
  if (plan.credits > o.maxCredits) return end("refused", "The estimate is above the limit.");
  const tried = new Set(o.journal.filter((e) => e.outcome === "sent").map((e) => e.id));
  for (const w of plan.missing) {
    if (tried.has(w.id) && !o.again) { failed++; continue; }
    const line = lineOf(w), cost = speechEstimate(line, { latestTts: o.latest })!;
    let started = 0;
    try {
      const wav = await (o.spend ?? unmetered)({ service: "tts", ...cost }, (t) => {
        o.record({ id: w.id, at: now(), outcome: "sent", milli: cost.milli });
        sent++; spent += cost.milli; started = performance.now();
        return o.synth.synthesize(line, { signal: AbortSignal.timeout(100_000), ...t });
      }), generationMs = Math.round(performance.now() - started), sound = parseWav(wav)!;
      if (Math.max(...peaks(sound.samples, 50)) < 0.02) throw new ProviderError("model_invalid");
      made.set(w.id, { file: o.save(w.id, wav), sha256: await sha256(wav), bytes: wav.byteLength, durationSec: Math.round(sound.durationSec * 100) / 100, generationMs });
      o.record({ id: w.id, at: now(), outcome: "made", generationMs });
    } catch (e) {
      if (e instanceof Refused) return end("stopped", e.message);
      failed++;
      const reason = e instanceof ProviderError ? e.code : "unexpected";
      o.record({ id: w.id, at: now(), outcome: "failed", reason });
      if (["no_credits", "forbidden", "unauthorised", "voice_off", "live_off"].includes(reason)) return end("stopped", reason);
      // The protocol stops a run once one request in five has failed.
      if (failed >= 2 && failed / sent > 0.2) return end("stopped", "More than one in five failed.");
    }
  }
  return end(failed ? "incomplete" : "complete");
}
