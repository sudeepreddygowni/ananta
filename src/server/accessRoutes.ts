import { z } from "zod";
import { handle, ProviderError } from "@/lib/http";
import { clearCookie, codeKind, cookieFrom, issueToken, readToken, setCookie, visitorKey } from "./access";
import { limitsFor } from "./config";
import type { Deps, Live } from "./deps";
import type { AccessKind } from "./usage/types";
import { checkOrigin, json, readBody } from "./gateway";

const Entry = z.object({ code: z.string().min(1).max(200) });
const WINDOW = 15 * 60, PER_VISITOR = 5, TOGETHER = 60;

const OUT = { available: false, active: false, expiresAt: null, kind: null, creditsLeft: null };
/** What the visitor may know: how long they have, and how much. Never the codes or the shared total. */
const status = async ({ config, store }: Live, a: { id: string; kind: AccessKind; expiresAt: number }) =>
  ({ available: true, active: true, expiresAt: new Date(a.expiresAt).toISOString(), kind: a.kind, creditsLeft: Math.max(0, limitsFor(config, a.kind).accessMilli - (await store.spent(a.id))) / 1000, documents: config.documents });

/** Entering, checking and leaving live access. While live mode is off, no code is even looked at. */
export const accessHandlers = (deps: Deps) => ({
  POST: (req: Request) => handle("access.enter", async () => {
    checkOrigin(req, false);
    const { code } = json(Entry)(await readBody(req, 1_000));
    const live = await deps.live();
    if (!live?.store.durable) throw new ProviderError("live_off");
    const { config, store } = live, now = deps.now();
    // Every try counts, right or wrong, first for this visitor and then for everyone together.
    if (!(await store.hit(`enter:${visitorKey(config, req)}`, WINDOW, PER_VISITOR, now)) || !(await store.hit("enter:all", WINDOW, TOGETHER, now))) throw new ProviderError("rate_limited");
    const kind = codeKind(config, code);
    if (!kind) throw new ProviderError("unauthorised");
    const { token, id, expiresAt } = issueToken(config, kind, now);
    await store.openAccess({ id, kind, expiresAt, now });
    return Response.json(await status(live, { id, kind, expiresAt }), { headers: { "set-cookie": setCookie(token) } });
  }),
  GET: (req: Request) => handle("access.check", async () => {
    const live = await deps.live(), now = deps.now();
    const token = live && readToken(live.config, cookieFrom(req), now);
    const active = !!token && (await live.store.accessActive(token.id, now));
    return Response.json(active ? await status(live, token) : { ...OUT, available: !!live });
  }),
  DELETE: (req: Request) => handle("access.leave", async () => {
    checkOrigin(req, false);
    const live = await deps.live(), now = deps.now();
    const token = live && readToken(live.config, cookieFrom(req), now);
    if (token) await live.store.revokeAccess(token.id, now);
    return Response.json({ ...OUT, available: !!live }, { headers: { "set-cookie": clearCookie() } });
  }),
});
