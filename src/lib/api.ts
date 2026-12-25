import type { z } from "zod";
import { AssessResponse, AssistResponse, Capabilities, TranscribeResponse, TurnResponse, type AssessRequest, type AssistRequest, type Source, type SpeechRequest, type TurnRequest } from "@/schemas";
import { call, CallError, json, read, sameSource, type Via } from "./request";

export { CallError, FIXTURE, type Via } from "./request";

const post = async <T extends z.ZodType<{ source: Source }>>(path: string, init: RequestInit, schema: T, via: Via) => sameSource(await read(await call(path, init, via), schema), via);

export const askTurn = (body: TurnRequest, via: Via) => post("/api/turn", json(body), TurnResponse, via);
export const askJudgements = (body: AssessRequest, via: Via) => post("/api/assess", json(body), AssessResponse, via);
export const askHelp = (body: AssistRequest, via: Via) => post("/api/assist", json(body), AssistResponse, via);
export const askCapabilities = (via: Via) => post("/api/capabilities", {}, Capabilities, via);
export const askSpeech = async (body: SpeechRequest, via: Via) => {
  const started = performance.now();
  const res = await call("/api/speech", json(body), via, body.voice === "latest" ? 100_000 : undefined);
  if (res.headers.get("x-ananta-voice") !== body.voice) throw new CallError("model_invalid", "The answer came from a different voice, so it was not used. Try again.", true);
  const { source } = sameSource({ source: res.headers.get("x-ananta-source") === "live" ? ("live" as const) : ("fixture" as const) }, via);
  const bytes = await res.arrayBuffer();
  return { bytes, latencyMs: Math.round(performance.now() - started), costMilli: Number(res.headers.get("x-ananta-cost")) || 0, source };
};
export const askTranscript = (wav: ArrayBuffer, q: { scenarioId: string; language: string; topics: string[]; turn: number }, via: Via) =>
  post(`/api/transcribe?${new URLSearchParams({ scenarioId: q.scenarioId, language: q.language, topics: q.topics.join(","), turn: String(q.turn) })}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav }, TranscribeResponse, via);
