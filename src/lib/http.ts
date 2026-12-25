import type { ErrorCode } from "@/schemas";

const ERRORS: Record<ErrorCode, { status: number; message: string; retryable: boolean }> = {
  bad_input: { status: 400, message: "That request could not be read. Check it and try again.", retryable: false },
  unauthorised: { status: 401, message: "This session has expired. Start a new one.", retryable: false },
  budget: { status: 429, message: "This session has reached its limit. Your conversation is saved.", retryable: false },
  live_off: { status: 503, message: "Live voices are switched off. Use the sample version.", retryable: false },
  rate_limited: { status: 429, message: "Too many requests. Wait a few seconds and try again.", retryable: true },
  timeout: { status: 504, message: "That took too long. Your reply is still here.", retryable: true },
  model_invalid: { status: 502, message: "That answer came back unreadable, so it was dropped. Nothing you wrote is lost.", retryable: true },
  refused: { status: 422, message: "The character can't respond to that. Try another reply.", retryable: false },
  provider_down: { status: 502, message: "The voice service is not answering. Try again in a moment.", retryable: true },
  no_credits: { status: 503, message: "Live voices are not available right now. Use the sample version.", retryable: false },
  forbidden: { status: 403, message: "That request came from somewhere else and was refused.", retryable: false },
  too_large: { status: 413, message: "That is too large to send. Shorten it and try again.", retryable: false },
  duplicate: { status: 409, message: "That was already sent. Reload the page to see where the conversation is.", retryable: false },
  busy: { status: 429, message: "Your last request is still running. Wait for it to finish.", retryable: true },
  unsupported_language: { status: 422, message: "This version can't run a conversation in that language yet. Choose another one.", retryable: false },
  voice_off: { status: 422, message: "This account does not have that voice yet. Nothing was used in its place. Choose the other voice to carry on.", retryable: false },
  research_only: { status: 403, message: "That voice is open only for research sessions. Nothing was used in its place. Choose the other voice to carry on.", retryable: false },
  not_recorded: { status: 422, message: "This line has no recorded voice, so it can only be read here. Nothing was played in its place.", retryable: false },
  no_translation: { status: 422, message: "The sample can translate only the lines it was written with. Other lines need a live model.", retryable: false },
  file_type: { status: 415, message: "Use a PDF, PNG or JPEG. For a Word file, save it as a PDF first.", retryable: false },
  file_pages: { status: 422, message: "That file has more than two pages. Choose the two that matter most.", retryable: false },
  file_locked: { status: 422, message: "That PDF is locked with a password. Save a copy without one, then try again.", retryable: false },
  file_damaged: { status: 422, message: "That file could not be opened. Save it again as a PDF, then try once more.", retryable: false },
  documents_off: { status: 403, message: "Reading real files is not open yet. Type your details, or say them.", retryable: false },
  help_off: { status: 403, message: "Challenge mode has no help during the conversation. Your review has it afterwards.", retryable: false },
};

export class ProviderError extends Error {
  /** `billed` is "no" only when the provider certainly did no work. It decides whether held credits are given back. */
  constructor(readonly code: ErrorCode, readonly billed: "no" | "maybe" = "maybe", /** The provider's own status, for the server only. */ readonly status?: number) { super(code); }
}

export const badInput = () => new ProviderError("bad_input");

/** Runs a route. Logs facts about the call, never what was said. */
export async function handle(route: string, run: (note: (facts: Record<string, unknown>) => void) => Promise<Response>): Promise<Response> {
  const requestId = crypto.randomUUID();
  const started = performance.now();
  let status = 500, code: string | undefined;
  const facts: Record<string, unknown> = {};
  try {
    const res = await run((x) => Object.assign(facts, x));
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
    console.info(JSON.stringify({ requestId, route, status, ms: Math.round(performance.now() - started), ...(code && { code }), ...facts }));
  }
}
