import type { z } from "zod";
import { ApiError, type ErrorCode, type Source } from "@/schemas";
import { access } from "./access";

/** The only network code in the browser. It talks to our own server and nothing else. */
export class CallError extends Error {
  constructor(readonly code: ErrorCode | "offline", message: string, readonly retryable: boolean) { super(message); }
}

/** Whether a call uses real models. Live calls name the conversation they are counted under, and a key, so the same attempt is never paid for twice. */
export type Via = { source: Source; conversation?: string; key?: string };
export const FIXTURE: Via = { source: "fixture" };

export async function call(path: string, init: RequestInit, via: Via = FIXTURE, limitMs = 45_000): Promise<Response> {
  const live = via.source === "live";
  let res: Response;
  try {
    res = await fetch(path, {
      ...init, signal: AbortSignal.timeout(limitMs),
      ...(live && { headers: { ...init.headers, "x-ananta-mode": "live", "idempotency-key": via.key ?? crypto.randomUUID(), "x-ananta-conversation": via.conversation ?? "none" } }),
    });
  } catch { throw new CallError("offline", live ? "The server didn't answer in time. It may still have used credits." : "Can't reach the app's server. Check your connection and try again.", true); }
  if (live) access.spent(Number(res.headers.get("x-ananta-cost")) || 0);
  if (res.ok) return res;
  const parsed = ApiError.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new CallError("provider_down", "Something went wrong on the server. Try again.", true);
  const { code, message, retryable } = parsed.data.error;
  if (live && code === "unauthorised") access.ended();
  throw new CallError(code, message, retryable);
}

export const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

const broken = () => new CallError("model_invalid", "That answer came back unreadable, so it was dropped. Nothing you wrote is lost.", true);
export async function read<T extends z.ZodType>(res: Response, schema: T): Promise<z.output<T>> {
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw broken();
  return parsed.data;
}
/** An answer must come from where it was asked for. A fixture is never taken for a live answer. */
export function sameSource<T extends { source: Source }>(answer: T, via: Via): T { if (answer.source !== via.source) throw broken(); return answer; }
