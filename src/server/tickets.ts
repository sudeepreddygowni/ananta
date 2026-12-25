import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { LiveConfig } from "./config";

/** As long as one entry of the access code lasts. */
const SECONDS = 2 * 60 * 60;
type Key = Pick<LiveConfig, "sessionSecret" | "generation">;
const keyOf = (c: Key, accessId: string) => createHash("sha256").update(`ticket:v1:${c.generation}:${accessId}:${c.sessionSecret}`).digest();

/**
 * Lets a visitor come back for a document that was still being read, without paying for it again. It is sealed for that visitor, so
 * a job's name never leaves the server in the open, and nobody else can use it.
 */
export function sealTicket(c: Key, accessId: string, job: string, now: number): string {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", keyOf(c, accessId), iv);
  return Buffer.concat([iv, cipher.update(JSON.stringify({ job, exp: now + SECONDS * 1000 })), cipher.final(), cipher.getAuthTag()]).toString("base64url");
}
export function openTicket(c: Key, accessId: string, ticket: string, now: number): string | null {
  try {
    const all = Buffer.from(ticket, "base64url"), open = createDecipheriv("aes-256-gcm", keyOf(c, accessId), all.subarray(0, 12));
    if (all.toString("base64url") !== ticket) return null;
    open.setAuthTag(all.subarray(-16));
    const { job, exp } = JSON.parse(Buffer.concat([open.update(all.subarray(12, -16)), open.final()]).toString()) as { job: unknown; exp: unknown };
    return typeof job === "string" && typeof exp === "number" && exp > now ? job : null;
  } catch { return null; }
}
