import type { z } from "zod";
import { AssessResponse, AssistResponse, Capabilities, TranscribeResponse, TurnResponse, type AssessRequest, type AssistRequest, type AudioSource, type Language, type Source, type SpeechRequest, type TurnRequest } from "@/schemas";
import { DescribeResponse, DocumentResponse, PlanResponse, TranslateResponse, type PlanRequest, type TranslateRequest } from "@/schemas/profile";
import { LinesResponse, type LinesRequest } from "@/schemas/prepare";
import { FactsResponse, HearResponse, MatchResponse, type CheckLanguage, type FactsRequest, type MatchRequest } from "@/schemas/check";
import { playRecording, recordingOf } from "./recordings";
import { call, CallError, json, read, sameSource, type Via } from "./request";

export { CallError, FIXTURE, type Via } from "./request";

const post = async <T extends z.ZodType<{ source: Source }>>(path: string, init: RequestInit, schema: T, via: Via, limitMs?: number) => sameSource(await read(await call(path, init, via, limitMs), schema), via);

export const askTurn = (body: TurnRequest, via: Via) => post("/api/turn", json(body), TurnResponse, via);
export const askJudgements = (body: AssessRequest, via: Via) => post("/api/assess", json(body), AssessResponse, via);
export const askHelp = (body: AssistRequest, via: Via) => post("/api/assist", json(body), AssistResponse, via);
export const askTranslation = (body: TranslateRequest, via: Via) => post("/api/translate", json(body), TranslateResponse, via);
/** Sends the file itself, without its name. */
export const askDocument = (file: ArrayBuffer, language: Language, via: Via) => post(`/api/document?language=${language}`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file }, DocumentResponse, via, 58_000);
export const askCollect = (ticket: string, via: Via) => post("/api/document/collect", json({ ticket }), DocumentResponse, via);
export const askDescribe = (wav: ArrayBuffer, language: Language, via: Via) => post(`/api/describe?language=${language}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav }, DescribeResponse, via);
export const askPlan = (body: PlanRequest, via: Via) => post("/api/plan", json(body), PlanResponse, via);
export const askLines = (body: LinesRequest, via: Via) => post("/api/lines", json(body), LinesResponse, via);
/** Writes down what somebody said, in the language they chose. */
export const askHear = (wav: ArrayBuffer, language: CheckLanguage, via: Via) => post(`/api/check/hear?language=${language}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav }, HearResponse, via);
export const askFacts = (body: FactsRequest, via: Via) => post("/api/check/facts", json(body), FactsResponse, via);
export const askMatch = (body: MatchRequest, via: Via) => post("/api/check/match", json(body), MatchResponse, via);
export const askCapabilities = (via: Via) => post("/api/capabilities", {}, Capabilities, via);
/** Live, a model speaks the line now. Otherwise only a recording of exactly this line will do, and a line without one stays silent. */
export const askSpeech = async (body: SpeechRequest, via: Via): Promise<{ bytes: ArrayBuffer; latencyMs: number; costMilli: number; source: AudioSource }> => {
  const started = performance.now();
  if (via.source !== "live") {
    if (!recordingOf(body)) throw new CallError("not_recorded", "This line has no recorded voice, so it can only be read here.", false);
    const bytes = await playRecording(body).catch(() => { throw new CallError("offline", "The recording didn't load. Check your connection and try again.", true); });
    return { bytes, latencyMs: Math.round(performance.now() - started), costMilli: 0, source: "recorded" };
  }
  const res = await call("/api/speech", json(body), via, body.voice === "latest" ? 100_000 : undefined);
  if (res.headers.get("x-ananta-voice") !== body.voice) throw new CallError("model_invalid", "The answer came from a different voice, so it was not used. Try again.", true);
  const { source } = sameSource({ source: res.headers.get("x-ananta-source") === "live" ? ("live" as const) : ("fixture" as const) }, via);
  const bytes = await res.arrayBuffer();
  return { bytes, latencyMs: Math.round(performance.now() - started), costMilli: Number(res.headers.get("x-ananta-cost")) || 0, source };
};
export const askTranscript = (wav: ArrayBuffer, q: { scenarioId: string; language: string; topics: string[]; turn: number }, via: Via) =>
  post(`/api/transcribe?${new URLSearchParams({ scenarioId: q.scenarioId, language: q.language, topics: q.topics.join(","), turn: String(q.turn) })}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav }, TranscribeResponse, via);
