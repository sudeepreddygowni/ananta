import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { LiveConfig } from "./config";

/** How long one entry of the demo code lasts. */
export const ACCESS_SECONDS = 2 * 60 * 60;
export const COOKIE = "__Host-ananta-demo";

type Key = Pick<LiveConfig, "sessionSecret" | "generation">;
const sign = (c: Key, body: string) => createHmac("sha256", c.sessionSecret).update(`access:v1:${c.generation}:${body}`).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const digest = (s: string) => createHash("sha256").update(s).digest();

export const codeMatches = (c: Pick<LiveConfig, "demoCode">, given: string) => same(digest(given), digest(c.demoCode));

export function issueToken(c: Key, now: number): { token: string; id: string; expiresAt: number } {
  const id = randomBytes(18).toString("base64url"), expiresAt = now + ACCESS_SECONDS * 1000;
  const body = Buffer.from(JSON.stringify({ id, exp: expiresAt })).toString("base64url");
  return { token: `v1.${body}.${sign(c, body).toString("base64url")}`, id, expiresAt };
}

/** Null for anything not signed by this secret and generation, or out of time. Revocation is checked in the store. */
export function readToken(c: Key, token: string, now: number): { id: string; expiresAt: number } | null {
  const [version, body, signature, ...rest] = token.split(".");
  if (version !== "v1" || !body || !signature || rest.length || !same(sign(c, body), Buffer.from(signature, "base64url"))) return null;
  try {
    const { id, exp } = JSON.parse(Buffer.from(body, "base64url").toString()) as { id: unknown; exp: unknown };
    return typeof id === "string" && typeof exp === "number" && exp > now ? { id, expiresAt: exp } : null;
  } catch { return null; }
}

export const setCookie = (token: string) => `${COOKIE}=${token}; Path=/; Max-Age=${ACCESS_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
export const clearCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
export const cookieFrom = (req: Request) => req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";

/** A keyed hash, so attempts can be counted without keeping anyone's network address. */
export const visitorKey = (c: Pick<LiveConfig, "sessionSecret">, req: Request) =>
  createHmac("sha256", c.sessionSecret).update(`visitor:${req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"}`).digest("base64url").slice(0, 32);
