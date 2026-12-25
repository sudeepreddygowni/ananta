import { ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { createSarvamProviders } from "@/providers/sarvam";
import type { LatestTtsConfig } from "@/providers/sarvam/latestConfig";
import type { CallContext, Providers } from "@/providers/types";
import { openingLine } from "@/features/scenarios/data";
import { initialState } from "@/features/simulation/engine/reducer";
import type { Language, SessionSettings } from "@/schemas";
import type { TranslateRequest } from "@/schemas/profile";
import { checkPlan } from "@/features/profile/plan";
import { DOCUMENTS, PEOPLE, type Paper } from "./invented";
import { chatCost, describeCost, guessTokens, judgeCost, listenCost, MAX_ASSIST_TOKENS, MAX_PLAN_TOKENS, MAX_REPLY_TOKENS, pageCost, speakCost, translateCost } from "./prices";
import { Refused, unmetered, type Spend } from "./usage/metered";
import type { Service } from "./usage/types";

/** First real requests to Sarvam's released models, run by hand on the owner's machine. One case is one request, once. */
export type Case = { id: string; service: Service; language: Language; purpose: string };
type Answer = { valid: boolean; /** Kept in private/smoke only. */ text?: string; audio?: ArrayBuffer };
export type MatrixInput = { apiKey: string; latest: LatestTtsConfig | null; fetch: typeof fetch; send: boolean; maxMilli: number; /** Audio made by an earlier case. */ audio(id: string): ArrayBuffer | null; /** One of the invented papers. */ file?(name: string): ArrayBuffer; /** Permission from the shared counter. */ spend?: Spend };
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

/** The first real requests to the products added in Phase 06B. Each needs the owner's yes. Everything in them is invented. */
export const ECOSYSTEM: Case[] = [
  { id: "translate-te", service: "translate", language: "te-IN", purpose: "An interviewer's line, English to everyday Telugu" }, { id: "translate-hi", service: "translate", language: "hi-IN", purpose: "Feedback, English to formal Hindi" },
  { id: "translate-en", service: "translate", language: "en-IN", purpose: "A Telugu reply into English" }, { id: "translate-ta", service: "translate", language: "ta-IN", purpose: "The same line in Tamil, in Latin letters" },
  { id: "translate-mix", service: "translate", language: "hi-en", purpose: "English into mixed Hindi and English" }, { id: "translate-from-mix", service: "translate", language: "en-IN", purpose: "Mixed Hindi and English into English" },
  ...DOCUMENTS.map((d): Case => ({ id: d.id, service: "document", language: d.language, purpose: `An invented CV: ${d.file}` })),
  ...(["en", "hi", "te"] as const).map((k): Case => ({ id: `describe-${k}`, service: "describe", language: CODES[k], purpose: "Sorts the line the voice read into details" })),
  { id: "plan-en", service: "plan", language: "en-IN", purpose: "Questions for an invented person" },
  { id: "personal-reply", service: "chat", language: "en-IN", purpose: "The character uses a prepared question" }, { id: "personal-judge", service: "feedback", language: "en-IN", purpose: "Judges a reply against what the job asks for" },
];
const TRANSLATE: Record<string, TranslateRequest> = {
  "translate-te": { text: "Good, that part was yours. What did you do first, and why?", from: "en-IN", to: "te-IN", style: "everyday", latin: false }, "translate-hi": { text: "Did you give a concrete number? Add one figure: time saved, people served, errors removed.", from: "en-IN", to: "hi-IN", style: "formal", latin: false },
  "translate-en": { text: LINES.te, from: "te-IN", to: "en-IN", style: "everyday", latin: false }, "translate-ta": { text: "Good, that part was yours. What did you do first, and why?", from: "en-IN", to: "ta-IN", style: "everyday", latin: true },
  "translate-mix": { text: "Good, that part was yours. What did you do first, and why?", from: "en-IN", to: "hi-en", style: "everyday", latin: false }, "translate-from-mix": { text: "मैंने report को दोबारा लिखा, अब सिर्फ़ 20 minutes लगते हैं।", from: "hi-en", to: "en-IN", style: "everyday", latin: false },
};
const lower = (s: string) => s.normalize("NFKC").toLowerCase();
/** How much of an invented paper came back, and whether anything private did. */
export function checkPaper(paper: Paper, found: string[]): { found: number; of: number; leaked: string[] } {
  const all = lower(found.join(" ")), has = (fact: string) => { const words = lower(fact).split(/\s+/); return words.filter((w) => all.includes(w)).length >= words.length * 0.7; };
  return { found: paper.facts.filter(has).length, of: paper.facts.length, leaked: paper.private.filter((p) => all.includes(lower(p))) };
}

const settingsFor = (language: Language): SessionSettings => ({ scenarioId: "interview", language, characterId: "meera", difficulty: "firm", seed: 1, explanationLanguage: language });

/** A plan written by hand, so these two cases don't depend on another model's answer. */
const PREPARED = { requirements: ["write SQL queries for weekly reports", "explain results to people who are not analysts"], questions: [{ topic: "ownership", question: "Which part of the weekly report was yours?", detail: 3 }, { topic: "action", question: "What did you do first on the complaints dashboard, and why?", detail: 2 }, { topic: "result", question: "How did you know that the report took 20 minutes?", detail: 3 }, { topic: "reflection", question: "How would you explain a result to someone who is not an analyst?", detail: null, requirement: "explain results to people who are not analysts" }] };

function plan(c: Case, audio: MatrixInput["audio"], file: MatrixInput["file"]): { milli: number; run(p: Providers, ctx: CallContext): Promise<Answer> } | null {
  const paper = DOCUMENTS.find((d) => d.id === c.id), someone = PEOPLE[0]!.request;
  if (paper) return { milli: pageCost(paper.pages), run: async ({ reader }, ctx) => {
    const { type, pages, language } = paper;
    let r = await reader.read({ bytes: file!(paper.file), type, pages, language }, ctx);
    for (let n = 0; r.status === "waiting" && n < 6; n++) r = await reader.collect(r.job, ctx);
    if (r.status === "waiting") return { valid: false, text: "still being read after two minutes" };
    const check = checkPaper(paper, r.details.map((d) => d.text));
    return { valid: check.found >= check.of * 0.7 && !check.leaked.length, text: JSON.stringify({ ...check, details: r.details }) };
  } };
  if (c.service === "translate") return { milli: translateCost(TRANSLATE[c.id]!.text.length), run: async ({ translator }, ctx) => ({ valid: true, text: await translator.translate(TRANSLATE[c.id]!, ctx) }) };
  if (c.service === "describe") {
    const wav = audio(c.id.replace("describe", "speak")), sec = wav && parseWav(wav)?.durationSec;
    return { milli: describeCost(sec || 10), run: async ({ describer }, ctx) => { const d = await describer.describe({ wav: wav!, durationSec: sec as number, language: c.language }, ctx); return { valid: !d.degraded && d.details.length > 0, text: JSON.stringify(d) }; } };
  }
  if (c.service === "plan") return { milli: chatCost(guessTokens([someone.details, someone.job]), MAX_PLAN_TOKENS), run: async ({ planner }, ctx) => ({ valid: true, text: JSON.stringify(await planner.plan(someone, ctx)) }) };
  if (c.id.startsWith("personal")) {
    const prepared = checkPlan(PREPARED, someone)!, settings = { ...settingsFor("en-IN"), plan: prepared }, state = initialState("interview"), reply = "I wrote the SQL for the weekly reports myself, because the old queries lost rows.", tokens = guessTokens([prepared, reply, state]);
    if (c.service === "chat") return { milli: chatCost(tokens, MAX_REPLY_TOKENS), run: async ({ character }, ctx) => ({ valid: true, text: JSON.stringify(await character.respond({ settings, state, reply, history: [{ user: null, character: prepared.opening }] }, ctx)) }) };
    return { milli: judgeCost(tokens), run: async ({ judge }, ctx) => { const j = await judge.assess({ settings, nodeId: "matrix", previousLine: prepared.opening, reply }, ctx); return { valid: j.some((x) => x.questionId === "job-1" && x.answer === "yes"), text: JSON.stringify(j) }; } };
  }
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

export async function runCase(c: Case, { apiKey, latest, fetch, send, maxMilli, audio, file, spend = unmetered }: MatrixInput): Promise<CaseResult> {
  const work = plan(c, audio, file)!, base = { ...c, estimateMilli: work.milli };
  if (!send) return { ...base, outcome: "dry-run" };
  if (!apiKey) return { ...base, outcome: "refused", reason: "The API key is missing." };
  if (work.milli > maxMilli) return { ...base, outcome: "refused", reason: "The estimate is above what is left of the approved limit." };
  if ((c.service === "stt" || c.service === "describe") && !audio(c.id.replace(/hear|describe/, "speak"))) return { ...base, outcome: "refused", reason: "Run the matching speak case first." };
  let calls = 0, status: number | null = null, reportedMilli: number | null = null;
  const once = (async (url: string, init: RequestInit) => { if (init.method !== "GET" && calls++) throw new Error("Only one request is allowed."); const res = await fetch(url, init); status = res.status; return res; }) as typeof globalThis.fetch;
  const started = performance.now(), took = () => Math.round(performance.now() - started);
  try {
    const answer = await spend({ service: c.service, milli: work.milli, units: 1 }, (t) => work.run(createSarvamProviders({ apiKey, latest, fetch: once }), { signal: AbortSignal.timeout(c.service === "document" ? 170_000 : 60_000), sending: t.sending, report: (u) => { reportedMilli = u.milli; t.report(u); } }));
    return { ...base, outcome: "ok", status, latencyMs: took(), reportedMilli, ...answer };
  } catch (e) {
    if (e instanceof Refused) return { ...base, outcome: "refused", reason: e.message };
    return { ...base, outcome: "failed", status, latencyMs: took(), reportedMilli, valid: false, reason: e instanceof ProviderError ? e.code : "unexpected" };
  }
}
