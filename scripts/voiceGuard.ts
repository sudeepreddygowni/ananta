/** Local validation only. No server, credentials, default transport or live enable switch.
 * A supervisor supplies the existing signed session, isolated usage store and transport.
 * One permanent, exclusive journal per authorization. No text, audio or keys on disk.
 */
import { open } from "node:fs/promises";
import { readToken, cookieFrom } from "@/server/access";
import { hearRoute, matchRoute, factsRoute } from "@/server/checkRoutes";
import { route, json } from "@/server/gateway";
import type { Deps, Live } from "@/server/deps";
import { createSarvamProviders } from "@/providers/sarvam";
import { LIVE_SCOPE, liveAllowed } from "@/providers/registry";
import { BASE } from "@/providers/sarvam/client";
import { TranslateRequest } from "@/schemas/profile";
import { SpeechRequest } from "@/schemas";
import { FactsRequest, MatchRequest } from "@/schemas/check";
import { clean } from "@/features/check/numbers";
import { parseWav } from "@/lib/wav";

const hear = ["check/hear", "/speech-to-text", 237] as const;
const facts = ["check/facts", "/v2/chat/completions", 343] as const;
const translate = ["translate", "/translate", 400] as const;
const match = ["check/match", "/v2/systemone", 1049] as const;
const speech = ["speech", "/text-to-speech", 800] as const;
const round = [speech, hear, facts, match] as const;
const slots = [hear, facts, translate, facts, match, ...round, ...round, ...round] as const;
export const maximumMilli = slots.reduce((sum, s) => sum + s[2], 0);
type Slot = typeof slots[number];
type Session = {
  config: Live["config"]; store: Live["store"]; transport: typeof fetch;
  journal: string; accessId: string; conversation: string; signal: AbortSignal;
  origin: string; ceilingMilli?: number;
};
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error("Voice validation stopped");
}
function bounded(text: unknown, max: number) {
  requireValid(typeof text === "string" && text.trim() && text.length <= max && clean(text).length <= max);
  return clean(text);
}
async function checkInput(req: Request, slot: Slot, index: number, expected: string) {
  const language = index < 2 ? "en-IN" : "hi-IN";
  if (slot === hear) {
    const bytes = await req.arrayBuffer();
    const audio = bytes.byteLength <= 1_000_000 && parseWav(bytes);
    requireValid(audio && audio.sampleRate === 16000 && audio.durationSec >= 0.6 && audio.durationSec < 28);
    requireValid(new URL(req.url).searchParams.get("language") === language);
    return;
  }
  const body = await req.json();
  if (slot === facts) {
    const f = FactsRequest.parse(body);
    requireValid(f.language === language && bounded(f.text, index === 1 ? 200 : 400) === expected);
  } else if (slot === translate) {
    const t = TranslateRequest.parse(body);
    requireValid(t.from === "en-IN" && t.to === "hi-IN" && t.style === "everyday" && !t.latin && bounded(t.text, 200) === expected);
  } else if (slot === match) {
    const { pairs } = MatchRequest.parse(body);
    requireValid(new Set(pairs.map(p => p.id)).size === pairs.length && pairs.every(p =>
      p.a.language === (index === 4 ? "en-IN" : "hi-IN") && p.b.language === "hi-IN"));
  } else {
    const t = SpeechRequest.parse(body);
    requireValid(t.language === "hi-IN" && t.voice === "stable" && t.delivery === "neutral" && !t.speaker && !Object.keys(t.settings).length);
    bounded(t.text, 400);
  }
}

// The typed adapters set models and output caps. Also check the final wire request
// and reject incomplete or out-of-contract output before the app can reuse it.
async function sendOnce(transport: typeof fetch, slot: Slot, index: number, url: string, init: RequestInit) {
  requireValid(url === BASE + slot[1] && init.method === "POST" && init.redirect === "error");
  const body = init.body;
  if (slot === hear) {
    requireValid(body instanceof FormData && body.get("model") === "saaras:v4" && body.get("mode") === "transcribe");
  } else {
    requireValid(typeof body === "string");
    const data = JSON.parse(body);
    if (slot === facts) requireValid(data.model === "sarvam-105b-conversations" && data.max_tokens === 600);
    if (slot === translate) requireValid(data.model === "mayura:v1" && bounded(data.input, 200));
    if (slot === speech) requireValid(data.model === "bulbul:v4-flash" && bounded(data.text, 400));
    if (slot === match) requireValid(data.model === "sarvam-prism" && Object.keys(data.questions).length <= 8);
  }
  const res = await transport(url, init);
  requireValid(res.ok);
  const data = await res.clone().json();
  if (slot === hear) bounded(data.transcript, index === 0 ? 200 : 400);
  if (slot === translate) bounded(data.translated_text, 400);
  const tokens = (n: number, max: number) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (slot === facts) requireValid(data.choices?.[0]?.finish_reason === "stop" &&
    tokens(data.usage?.prompt_tokens, 32768) && tokens(data.usage?.completion_tokens, 600));
  if (slot === match) requireValid(tokens(data.usage?.input_tokens, 8 * 32768));
  if (slot === speech) requireValid(data.audios?.length === 1 && data.audios[0].length <= 8_000_000);
  return res;
}

type Journey = { dispatch(req: Request): Promise<Response>; permitRound(round: 1 | 2 | 3): Promise<void> };
export async function withVoiceGuard(s: Session, work: (journey: Journey) => Promise<void>) {
  requireValid(liveAllowed(LIVE_SCOPE, process.env) && s.store.durable && /^http:\/\/127\.0\.0\.1:\d+$/.test(s.origin));
  const limit = s.ceilingMilli ?? 10000;
  requireValid(Number.isSafeInteger(limit) && limit > 0 && limit <= 10000);
  // 'wx' prevents concurrent runs and refuses restart even after an unclean exit.
  const file = await open(s.journal, "wx", 0o600).catch(async error => {
    // A previous process may have exited between reserving and disabling.
    await s.store.halt();
    throw error;
  });
  let index = 0, reserved = 0, sends = 0, busy = false, closed = false, permitted = 0, expected = "";
  const keys = new Set<string>(), controller = new AbortController();
  const deadline = AbortSignal.timeout(10 * 60_000);
  const signal = AbortSignal.any([controller.signal, s.signal, deadline]);
  let shutdown: Promise<void> | undefined;
  function stop() {
    closed = true;
    shutdown ??= s.store.halt();
    controller.abort();
    return shutdown;
  }
  const abort = () => { void stop().catch(() => {}); };
  signal.addEventListener("abort", abort, { once: true });
  const interrupts = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  for (const event of interrupts) process.once(event, abort);
  const permitRound = async (n: 1 | 2 | 3) => {
    // Only the local supervisor can open a delivery, never another UI tap.
    if (closed || busy || permitted || !(index === n * 4 || index === n * 4 + 1)) {
      await stop(); throw Error("Unexpected round");
    }
    permitted = n;
  };
  const dispatch = async (req: Request) => {
    if (closed || busy || signal.aborted) { await stop(); throw Error("Voice validation closed"); }
    busy = true;
    try {
      const url = new URL(req.url), key = req.headers.get("idempotency-key"), now = Date.now();
      const token = readToken(s.config, cookieFrom(req), now);
      requireValid(token?.kind === "demo" && token.id === s.accessId && req.method === "POST" &&
        url.origin === s.origin && req.headers.get("origin") === s.origin && req.headers.get("x-ananta-mode") === "live" &&
        req.headers.get("x-ananta-conversation") === s.conversation && key && !keys.has(key));
      keys.add(key);
      if (slots[index] === match && url.pathname === "/api/speech") index++;
      const slot = slots[index], current = index;
      requireValid(slot && url.pathname === "/api/" + slot[0] && reserved + slot[2] <= limit);
      if (slot === speech) { requireValid(permitted === (index - 1) / 4); permitted = 0; }
      await checkInput(req.clone(), slot, index, expected);
      let held = false, sent = false, settled = false;
      const store: Live["store"] = {
        ...s.store,
        reserve: async h => {
          requireValid(!held && !closed && h.accessId === s.accessId && h.conversationId === s.conversation && h.estimateMilli <= slot[2]);
          const result = await s.store.reserve({ ...h, estimateMilli: slot[2] });
          if (result === "ok") {
            reserved += slot[2];
            await file.write(JSON.stringify({ slot: current + 1, reserved }) + "\n");
            await file.sync();
            held = true;
          }
          return result;
        },
        settle: async (id, result) => {
          // Never release an uncertain attempt, even if the provider rejects it.
          await s.store.settle(id, result.status === "charged" ? result : { status: "unknown" });
          settled = true;
        },
      };
      const providers = createSarvamProviders({ apiKey: s.config.apiKey, latest: null, fetch: async (url, init) => {
        requireValid(held && !sent && !signal.aborted && !closed && init && sends < slots.length);
        sent = true; sends++;
        return sendOnce(s.transport, slot, current, String(url), init);
      } });
      const deps: Deps = { now: Date.now, live: async () => ({ config: s.config, store, providers }) };
      const handler = slot === hear ? hearRoute(deps) : slot === facts ? factsRoute(deps) : slot === match ? matchRoute(deps)
        : slot === translate ? route<TranslateRequest>({
          name: "translate", service: "translate", maxBytes: 8000, timeoutMs: 20000, read: json(TranslateRequest),
          estimate: t => ({ milli: slot[2], units: t.text.length }),
          run: async (t, { providers, ctx }) => Response.json({ text: await providers.translator.translate(t, ctx), source: providers.source }),
        }, deps) : route<SpeechRequest>({
          name: "speech", service: "tts", maxBytes: 8000, timeoutMs: 30000, read: json(SpeechRequest),
          estimate: t => ({ milli: slot[2], units: t.text.length }),
          run: async (t, { providers, ctx }) => new Response(await providers.synth.synthesize(t, ctx), { headers: {
            "content-type": "audio/wav", "x-ananta-source": providers.source, "x-ananta-voice": t.voice,
          } }),
        }, deps);
      const result = await handler(new Request(req, { signal: AbortSignal.any([req.signal, signal]) }));
      const cost = result.headers.get("x-ananta-cost");
      requireValid(!closed && sent && settled && result.ok && cost && /^\d+$/.test(cost) && Number(cost) <= slot[2]);
      if (slot === hear || slot === translate) expected = bounded((await result.clone().json()).text, current === 0 ? 200 : 400);
      index++;
      if (index === slots.length) await stop();
      return result;
    } catch (e) { await stop(); throw e; }
    finally { busy = false; }
  };
  try {
    requireValid(!signal.aborted && await s.store.spent(s.accessId) === 0);
    const interrupted = new Promise<never>((_, reject) => {
      const cancel = () => reject(Error("Interrupted voice validation"));
      if (signal.aborted) cancel();
      else signal.addEventListener("abort", () => { if (index < slots.length) cancel(); }, { once: true });
    });
    await Promise.race([work({ dispatch, permitRound }), interrupted]);
    requireValid(!busy && !s.signal.aborted);
    return { sends, reserved };
  } finally {
    for (const event of interrupts) process.removeListener(event, abort);
    signal.removeEventListener("abort", abort);
    try { await stop(); } finally { await file.close(); }
  }
}
