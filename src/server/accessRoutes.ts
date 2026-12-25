import { z } from "zod";
import { handle, ProviderError } from "@/lib/http";
import { clearCookie, codeMatches, cookieFrom, issueToken, readToken, setCookie, visitorKey } from "./access";
import type { Deps } from "./deps";
import { checkOrigin, json, readBody } from "./gateway";

const Entry = z.object({ code: z.string().min(1).max(200) });
const WINDOW = 15 * 60, PER_VISITOR = 5, TOGETHER = 60;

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
    if (!codeMatches(config, code)) throw new ProviderError("unauthorised");
    const { token, id, expiresAt } = issueToken(config, now);
    await store.openAccess({ id, expiresAt, now });
    return Response.json({ available: true, active: true, expiresAt: new Date(expiresAt).toISOString() }, { headers: { "set-cookie": setCookie(token) } });
  }),
  GET: (req: Request) => handle("access.check", async () => {
    const live = await deps.live(), now = deps.now();
    const token = live && readToken(live.config, cookieFrom(req), now);
    const active = !!token && (await live.store.accessActive(token.id, now));
    return Response.json({ available: !!live, active, expiresAt: active ? new Date(token.expiresAt).toISOString() : null });
  }),
  DELETE: (req: Request) => handle("access.leave", async () => {
    checkOrigin(req, false);
    const live = await deps.live(), now = deps.now();
    const token = live && readToken(live.config, cookieFrom(req), now);
    if (token) await live.store.revokeAccess(token.id, now);
    return Response.json({ available: !!live, active: false, expiresAt: null }, { headers: { "set-cookie": clearCookie() } });
  }),
});
