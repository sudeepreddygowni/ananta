import { ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import type { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import type { CallContext, Providers } from "@/providers/types";
import { openingLine } from "@/features/scenarios/data";
import { initialState } from "@/features/simulation/engine/reducer";
import type { Language, SessionSettings } from "@/schemas";
import { chatCost, guessTokens, judgeCost, listenCost, MAX_ASSIST_TOKENS, MAX_REPLY_TOKENS, speakCost } from "./prices";
import { Refused, unmetered, type Spend } from "./usage/metered";
import type { Service } from "./usage/types";

/** First real requests to Sarvam's released models, run by hand on the owner's machine. One case is one request, once. */
export type Case = { id: string; service: Service; language: Language; purpose: string };
type Answer = { valid: boolean; /** Kept in private/smoke only. */ text?: string; audio?: ArrayBuffer };
export type MatrixInput = { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch; send: boolean; maxMilli: number; /** Audio made by an earlier case. */ audio(id: string): ArrayBuffer | null; /** Permission from the shared counter. */ spend?: Spend };
export type CaseResult = Case & {
  outcome: "dry-run" | "refused" | "ok" | "failed"; estimateMilli: number; reason?: string; status?: number | null; latencyMs?: number; reportedMilli?: number | null; valid?: boolean; text?: string; audio?: ArrayBuffer;
};

const LINES = { en: "In my last project I rewrote the report. It went from 6 hours to 20 minutes.", hi: "पिछले प्रोजेक्ट में मैंने रिपोर्ट दोबारा लिखी। अब 6 घंटे की जगह 20 मिनट लगते हैं।", te: "గత ప్రాజెక్ట్‌లో నేను రిపోర్ట్ మళ్లీ రాశాను. ఇప్పుడు 6 గంటల బదులు 20 నిమిషాలే పడుతుంది." };
const CODES = { en: "en-IN", hi: "hi-IN", te: "te-IN" } as const;
type Short = keyof typeof LINES;
const SHORTS = Object.keys(LINES) as Short[];
const all = (prefix: string, service: Service, purpose: string): Case[] => SHORTS.map((k) => ({ id: `${prefix}-${k}`, service, language: CODES[k], purpose }));

export const CASES: Case[] = [
  ...all("speak", "tts", "The released voice reads one line"),
  ...all("hear", "stt", "The recogniser writes down the line the voice read"),
  ...all("reply", "chat", "The character answers that line in an interview"),
  { id: "judge-en", service: "feedback", language: "en-IN", purpose: "Five yes or no questions about the line" },
  { id: "help-te", service: "assist", language: "te-IN", purpose: "Answer help explained in Telugu" },
];

const settingsFor = (language: Language): SessionSettings => ({ scenarioId: "interview", language, characterId: "meera", difficulty: "firm", seed: 1, explanationLanguage: language });

function plan(c: Case, audio: MatrixInput["audio"]): { milli: number; run(p: Providers, ctx: CallContext): Promise<Answer> } | null {
  const line = LINES[c.id.split("-")[1] as Short], settings = settingsFor(c.language), state = initialState("interview"), asked = openingLine(settings);
  if (c.service === "tts") return { milli: speakCost(line.length, "stable", null)!, run: async ({ synth }, ctx) => { const wav = await synth.synthesize({ text: line, language: c.language, voice: "stable", delivery: "neutral", settings: {} }, ctx); return { valid: (parseWav(wav)?.durationSec ?? 0) > 1, audio: wav }; } };
  if (c.service === "stt") {
    const wav = audio(c.id.replace("hear", "speak")), sec = wav && parseWav(wav)?.durationSec;
    return { milli: listenCost(sec || 10), run: async ({ recognizer }, ctx) => { const r = await recognizer.transcribe({ wav: wav!, durationSec: sec as number, settings, state }, ctx); return { valid: r.languageCode === null || r.languageCode === c.language, text: r.text }; } };
  }
  const tokens = guessTokens([asked, line, state]);
  if (c.service === "chat") return { milli: chatCost(tokens, MAX_REPLY_TOKENS), run: async ({ character }, ctx) => { const t = await character.respond({ settings, state, reply: line, history: [{ user: null, character: asked }] }, ctx); return { valid: true, text: JSON.stringify(t) }; } };
  if (c.service === "feedback") return { milli: judgeCost(tokens), run: async ({ judge }, ctx) => { const j = await judge.assess({ settings, nodeId: "matrix", previousLine: asked, reply: line }, ctx); return { valid: j.length > 0, text: JSON.stringify(j) }; } };
  return { milli: chatCost(tokens, MAX_ASSIST_TOKENS), run: async ({ assistant }, ctx) => { const h = await assistant.suggest({ settings, state, previousLine: asked, draft: "", explainIn: c.language }, ctx); return { valid: h.suggestions.length > 0, text: JSON.stringify(h) }; } };
}

export async function runCase(c: Case, { apiKey, latest, fetch, send, maxMilli, audio, spend = unmetered }: MatrixInput): Promise<CaseResult> {
  const work = plan(c, audio)!, base = { ...c, estimateMilli: work.milli };
  if (!send) return { ...base, outcome: "dry-run" };
  if (!apiKey) return { ...base, outcome: "refused", reason: "The API key is missing." };
  if (work.milli > maxMilli) return { ...base, outcome: "refused", reason: "The estimate is above what is left of the approved limit." };
  if (c.service === "stt" && !audio(c.id.replace("hear", "speak"))) return { ...base, outcome: "refused", reason: "Run the matching speak case first." };
  let calls = 0, status: number | null = null, reportedMilli: number | null = null;
  const once = (async (url: string, init: RequestInit) => { if (calls++) throw new Error("Only one request is allowed."); const res = await fetch(url, init); status = res.status; return res; }) as typeof globalThis.fetch;
  const started = performance.now(), took = () => Math.round(performance.now() - started);
  try {
    const answer = await spend({ service: c.service, milli: work.milli, units: 1 }, (t) => work.run(createSarvamProviders({ apiKey, latest, fetch: once }), { signal: AbortSignal.timeout(60_000), sending: t.sending, report: (u) => { reportedMilli = u.milli; t.report(u); } }));
    return { ...base, outcome: "ok", status, latencyMs: took(), reportedMilli, ...answer };
  } catch (e) {
    if (e instanceof Refused) return { ...base, outcome: "refused", reason: e.message };
    return { ...base, outcome: "failed", status, latencyMs: took(), reportedMilli, valid: false, reason: e instanceof ProviderError ? e.code : "unexpected" };
  }
}
