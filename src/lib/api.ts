import type { z } from "zod";
import { ApiError, AssessResponse, AssistResponse, Capabilities, TranscribeResponse, TurnResponse, type AssessRequest, type AssistRequest, type ErrorCode, type SpeechRequest, type TurnRequest } from "@/schemas";

/** The only network code in the browser. It talks to our own server and nothing else. */
export class CallError extends Error {
  constructor(readonly code: ErrorCode | "offline", message: string, readonly retryable: boolean) { super(message); }
}

async function call(path: string, init: RequestInit, limitMs = 45_000): Promise<Response> {
  let res: Response;
  try { res = await fetch(path, { ...init, signal: AbortSignal.timeout(limitMs) }); }
  catch { throw new CallError("offline", "Can't reach the app's server. Check your connection and try again.", true); }
  if (res.ok) return res;
  const parsed = ApiError.safeParse(await res.json().catch(() => null));
  if (parsed.success) throw new CallError(parsed.data.error.code, parsed.data.error.message, parsed.data.error.retryable);
  throw new CallError("provider_down", "Something went wrong on the server. Try again.", true);
}

const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function read<T extends z.ZodType>(res: Response, schema: T): Promise<z.output<T>> {
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new CallError("model_invalid", "The answer came back broken. Try again.", true);
  return parsed.data;
}

export const askTurn = async (body: TurnRequest) => read(await call("/api/turn", json(body)), TurnResponse);
export const askJudgements = async (body: AssessRequest) => read(await call("/api/assess", json(body)), AssessResponse);
export const askHelp = async (body: AssistRequest) => read(await call("/api/assist", json(body)), AssistResponse);
export const askCapabilities = async () => read(await call("/api/capabilities", {}), Capabilities);
export const askSpeech = async (body: SpeechRequest) => {
  const started = performance.now();
  const res = await call("/api/speech", json(body), body.voice === "latest" ? 100_000 : undefined);
  if (res.headers.get("x-ananta-voice") !== body.voice) throw new CallError("model_invalid", "The answer came from a different voice, so it was not used. Try again.", true);
  const bytes = await res.arrayBuffer();
  return { bytes, latencyMs: Math.round(performance.now() - started), source: res.headers.get("x-ananta-source") === "live" ? ("live" as const) : ("fixture" as const) };
};
export const askTranscript = async (wav: ArrayBuffer, q: { scenarioId: string; language: string; topics: string[]; turn: number }) =>
  read(await call(`/api/transcribe?${new URLSearchParams({ scenarioId: q.scenarioId, language: q.language, topics: q.topics.join(","), turn: String(q.turn) })}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav }), TranscribeResponse);
