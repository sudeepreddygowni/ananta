import { describe, expect, it } from "vitest";
import { ACCESS_SECONDS, codeMatches, issueToken, readToken } from "@/server/access";
import { liveConfig } from "@/server/config";
import { config, LIVE_ENV, T0 } from "./fakes";

const env = LIVE_ENV;

describe("live configuration fails closed", () => {
  it("is ready only when every value is present", () => {
    expect(liveConfig(env)).toMatchObject({ ready: true, config: { limits: { globalMilli: 50_000, conversationMilli: 15_000 } } });
  });
  it.each(Object.keys(env))("is off without %s", (name) => expect(liveConfig({ ...env, [name]: undefined })).toEqual({ ready: false, missing: [name] }));
  it.each([["ANANTA_LIVE_ENABLED", "yes"], ["ANANTA_SESSION_SECRET", "short"], ["ANANTA_DEMO_CODE", "1234"], ["ANANTA_GLOBAL_BUDGET_CREDITS", "-1"], ["ANANTA_GLOBAL_BUDGET_CREDITS", "lots"], ["ANANTA_SESSION_BUDGET_CREDITS", "0"]])("refuses %s=%s", (name, value) =>
    expect(liveConfig({ ...env, [name]: value })).toEqual({ ready: false, missing: [name] }));
});

describe("demo access tokens", () => {
  const c = config();
  it("round-trips, and holds no secret", () => {
    const t = issueToken(c, T0);
    expect(readToken(c, t.token, T0 + 1)).toEqual({ id: t.id, expiresAt: T0 + ACCESS_SECONDS * 1000 });
    expect(Buffer.from(t.token.split(".")[1]!, "base64url").toString()).not.toMatch(/correct-horse|sss/);
  });
  it("expires", () => expect(readToken(c, issueToken(c, T0).token, T0 + ACCESS_SECONDS * 1000)).toBeNull());
  it("dies when the generation or the secret changes", () => {
    const { token } = issueToken(c, T0);
    expect(readToken(config({ generation: 2 }), token, T0)).toBeNull();
    expect(readToken(config({ sessionSecret: "z".repeat(40) }), token, T0)).toBeNull();
  });
  it("rejects edits and nonsense", () => {
    const [v, body, sig] = issueToken(c, T0).token.split(".") as [string, string, string];
    const longer = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), exp: 9e15 })).toString("base64url");
    for (const bad of ["", "x", "v1..", `${v}.${longer}.${sig}`, `${v}.${body}.`, `${v}.${body}.${sig.slice(1)}`, `v0.${body}.${sig}`]) expect(readToken(c, bad, T0)).toBeNull();
  });
  it("compares codes exactly", () => {
    expect(codeMatches(c, "correct-horse-battery")).toBe(true);
    for (const bad of ["", "correct-horse", "Correct-horse-battery"]) expect(codeMatches(c, bad)).toBe(false);
  });
});
