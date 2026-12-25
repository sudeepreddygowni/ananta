import type { z } from "zod";
import { badInput, handle, ProviderError } from "@/lib/http";
import { fixtureProviders } from "@/providers/registry";
import type { CallContext, Providers } from "@/providers/types";
import { cookieFrom, readToken } from "./access";
import { limitsFor, type LiveConfig } from "./config";
import { defaultDeps, type Deps, type Live } from "./deps";
import { openTicket, sealTicket } from "./tickets";
import type { HoldResult, Service, Settlement } from "./usage/types";

export type Tickets = { seal(job: string): string; open(ticket: string): string | null };
export type RouteSpec<I> = {
  name: string; service: Service; maxBytes: number; timeoutMs: number | ((i: I) => number);
  /** Validates the request. Throws a ProviderError when it is not acceptable. */
  read(bytes: ArrayBuffer, req: Request): I;
  /** The most this call should cost. Null when the price is unknown, which refuses the call. */
  estimate(i: I, c: LiveConfig): { milli: number; units: number } | null;
  /** Work that only a research access may ask for, because it is paid for from the research share. */
  researchOnly?(i: I): boolean;
  run(i: I, x: { providers: Providers; ctx: CallContext; /** Only for live calls, and only for this visitor. */ tickets?: Tickets }): Promise<Response>;
};

const limitOf = <I>({ timeoutMs: t }: RouteSpec<I>, i: I) => (typeof t === "number" ? t : t(i));
const CALLS_PER_MINUTE = 40;
const KEY = /^[A-Za-z0-9-]{8,80}$/;
const REFUSED: Record<Exclude<HoldResult, "ok">, ConstructorParameters<typeof ProviderError>[0]> = {
  halted: "live_off", no_access: "unauthorised", duplicate: "duplicate", busy: "busy",
  request_limit: "budget", conversation_limit: "budget", access_limit: "budget", pool_limit: "no_credits", global_limit: "no_credits",
};

/** Reads a JSON body against a schema. Unknown fields are dropped, so a request cannot ask for anything the schema does not name. */
export const json = <T extends z.ZodType>(schema: T) => (bytes: ArrayBuffer): z.output<T> => {
  let data: unknown;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw badInput(); }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw badInput();
  return parsed.data;
};

/** Browsers send Origin on every POST. Another site's page, or a sandboxed one, is refused. `strict` also refuses a missing header. */
export function checkOrigin(req: Request, strict: boolean) {
  const origin = req.headers.get("origin");
  if (!origin) { if (strict) throw new ProviderError("forbidden"); return; }
  const host = req.headers.get("host") ?? new URL(req.url).host;
  if (!URL.canParse(origin) || new URL(origin).host !== host) throw new ProviderError("forbidden");
}

/** Reads at most `max` bytes, whatever the Content-Length header claims. */
export async function readBody(req: Request, max: number): Promise<ArrayBuffer> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new ProviderError("too_large");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  for (let r = await reader?.read(); reader && r && !r.done; r = await reader.read()) {
    size += r.value.byteLength;
    if (size > max) { void reader.cancel().catch(() => {}); throw new ProviderError("too_large"); }
    chunks.push(r.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return out.buffer;
}

/** Runs the work, and stops waiting when the time is up or the visitor has gone. */
async function within<T>(req: Request, ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const limit = AbortSignal.timeout(ms), signal = AbortSignal.any([limit, req.signal]);
  const stopped = () => new ProviderError(limit.aborted ? "timeout" : "provider_down");
  if (signal.aborted) throw stopped();
  let stop = () => {};
  const cut = new Promise<never>((_, no) => { stop = () => no(stopped()); signal.addEventListener("abort", stop, { once: true }); });
  try { return await Promise.race([work(signal), cut]); }
  catch (e) { throw signal.aborted ? stopped() : e; }
  finally { signal.removeEventListener("abort", stop); }
}

/**
 * The only way a request reaches a provider. Fixtures need no permission. A live call must pass, in this order: live mode is
 * configured, same origin, signed cookie, rate limit, known price, and a reservation that checks every spending limit at once.
 * Nothing here retries: a second attempt is always a new request that the person makes, with its own reservation.
 */
export const route = <I>(spec: RouteSpec<I>, deps: Deps = defaultDeps) => (req: Request): Promise<Response> =>
  handle(spec.name, async (note) => {
    const wantsLive = req.headers.get("x-ananta-mode") === "live";
    note({ mode: wantsLive ? "live" : "fixture" });
    checkOrigin(req, wantsLive);
    const input = spec.read(await readBody(req, spec.maxBytes), req);
    if (wantsLive) return runLive(spec, deps, req, input, note);
    return within(req, limitOf(spec, input), (signal) => spec.run(input, { providers: fixtureProviders(), ctx: { signal, sending() {}, report() {} } }));
  });

async function runLive<I>(spec: RouteSpec<I>, deps: Deps, req: Request, input: I, note: (x: Record<string, unknown>) => void): Promise<Response> {
  const live = await deps.live();
  if (!live?.store.durable) throw new ProviderError("live_off");
  const { config, store, providers } = live;
  const now = deps.now(), access = readToken(config, cookieFrom(req), now);
  if (!access) throw new ProviderError("unauthorised");
  if (spec.researchOnly?.(input) && access.kind !== "research") throw new ProviderError("research_only");
  const requestKey = req.headers.get("idempotency-key") ?? "", conversationId = req.headers.get("x-ananta-conversation") ?? "";
  if (!KEY.test(requestKey) || !/^[A-Za-z0-9-]{1,80}$/.test(conversationId)) throw badInput();
  if (!(await store.hit(`calls:${access.id}`, 60, CALLS_PER_MINUTE, now))) throw new ProviderError("rate_limited");
  const cost = spec.estimate(input, config);
  if (!cost) throw new ProviderError("live_off");

  const id = crypto.randomUUID();
  const held = await store.reserve({ id, requestKey, accessId: access.id, conversationId, service: spec.service, estimateMilli: cost.milli, units: cost.units, now, limits: limitsFor(config, access.kind) });
  if (held !== "ok") { note({ limit: held }); throw new ProviderError(REFUSED[held]); }

  let sent = false, actualMilli: number | undefined;
  try {
    const res = await within(req, limitOf(spec, input), (signal) => spec.run(input, { providers, tickets: { seal: (job) => sealTicket(config, access.id, job, now), open: (t) => openTicket(config, access.id, t, now) }, ctx: {
      signal, key: id, sending() { sent = true; }, report(u) { actualMilli = u.milli; }, note({ providerRequestId, warnings, answer }) { note({ ...(providerRequestId && { providerRequestId }), ...(warnings && { warnings: warnings.length }), ...(answer && { answer }) }); },
    } }));
    await settle(live, id, { status: "charged", actualMilli }, note);
    res.headers.set("x-ananta-cost", String(actualMilli ?? cost.milli)); // thousandths of a credit, worked out from list prices
    return res;
  } catch (e) {
    const free = !sent || (e instanceof ProviderError && e.billed === "no");
    await settle(live, id, free ? { status: "released" } : actualMilli !== undefined ? { status: "charged", actualMilli } : { status: "unknown" }, note);
    // An empty balance or a refused key fails every later call too, so stop them all now.
    if (e instanceof ProviderError && e.code === "no_credits") await store.halt().catch(() => note({ haltFailed: true }));
    throw e;
  } finally { note({ estimateMilli: cost.milli, actualMilli: actualMilli ?? null }); }
}

/** If this fails the reservation stays held, which counts as fully spent. That errs on the safe side. */
const settle = ({ store }: Live, id: string, s: Settlement, note: (x: Record<string, unknown>) => void) => store.settle(id, s).then(() => note({ settled: s.status }), () => note({ settled: "failed" }));
