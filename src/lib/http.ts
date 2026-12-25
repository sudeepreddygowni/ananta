import type { z } from "zod";
import type { ErrorCode } from "@/schemas";

const ERRORS: Record<ErrorCode, { status: number; message: string; retryable: boolean }> = {
  bad_input: { status: 400, message: "That request could not be read. Check it and try again.", retryable: false },
  unauthorised: { status: 401, message: "This session has expired. Start a new one.", retryable: false },
  budget: { status: 429, message: "This session has reached its limit. Your conversation is saved.", retryable: false },
  live_off: { status: 503, message: "Live voices are switched off. Use the sample version.", retryable: false },
  rate_limited: { status: 429, message: "Too many requests. Wait a few seconds and try again.", retryable: true },
  timeout: { status: 504, message: "That took too long. Your reply is still here.", retryable: true },
  model_invalid: { status: 502, message: "The character's answer came back broken. Try again.", retryable: true },
  refused: { status: 422, message: "The character can't respond to that. Try another reply.", retryable: false },
  provider_down: { status: 502, message: "The voice service is not answering. Try again in a moment.", retryable: true },
  no_credits: { status: 503, message: "Live voices are not available right now. Use the sample version.", retryable: false },
};

export class ProviderError extends Error {
  constructor(readonly code: ErrorCode) { super(code); }
}

export const badInput = () => new ProviderError("bad_input");

/** Parses a JSON body. Unknown fields are dropped, so a request cannot ask for anything the schema does not name. */
export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.output<T>> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw badInput();
  return parsed.data;
}

/** Runs a route. Logs facts about the call, never what was said. */
export async function handle(route: string, run: () => Promise<Response>): Promise<Response> {
  const requestId = crypto.randomUUID();
  const started = performance.now();
  let status = 500, code: string | undefined;
  try {
    const res = await run();
    status = res.status;
    res.headers.set("x-request-id", requestId);
    res.headers.set("cache-control", "no-store");
    return res;
  } catch (e) {
    code = e instanceof ProviderError ? e.code : "provider_down";
    const known = ERRORS[code as ErrorCode];
    status = known.status;
    return Response.json({ error: { code, message: known.message, retryable: known.retryable, requestId } }, { status, headers: { "cache-control": "no-store" } });
  } finally {
    console.info(JSON.stringify({ requestId, route, status, ms: Math.round(performance.now() - started), ...(code && { code }) }));
  }
}
