import { describe, expect, it } from "vitest";
import { ACCESS_SECONDS, codeKind, issueToken, readToken } from "@/server/access";
import { LIVE_SCOPE, liveAllowed } from "@/providers/registry";
import { limitsFor, liveConfig } from "@/server/config";
import { config, LIVE_ENV, T0 } from "./fakes";

const env = LIVE_ENV;

describe("live configuration fails closed", () => {
  it("is ready only when every value is present", () => {
    expect(liveConfig(env)).toMatchObject({ ready: true, config: { limits: { globalMilli: 50_000, conversationMilli: 15_000 } } });
  });
  it.each(Object.keys(env))("is off without %s", (name) => expect(liveConfig({ ...env, [name]: undefined })).toEqual({ ready: false, missing: [name] }));
  it.each([["ANANTA_LIVE_ENABLED", "yes"], ["ANANTA_SESSION_SECRET", "short"], ["ANANTA_DEMO_CODE", "1234"], ["ANANTA_GLOBAL_BUDGET_CREDITS", "-1"], ["ANANTA_GLOBAL_BUDGET_CREDITS", "lots"], ["ANANTA_GLOBAL_BUDGET_CREDITS", "241"], ["ANANTA_SESSION_BUDGET_CREDITS", "0"]])("refuses %s=%s", (name, value) =>
    expect(liveConfig({ ...env, [name]: value })).toEqual({ ready: false, missing: [name] }));
});

describe("research access", () => {
  const extra = { ANANTA_RESEARCH_CODE: "r".repeat(16), ANANTA_RESEARCH_BUDGET_CREDITS: "20" };
  it("is off unless it has its own code and its own budget, inside the total", () => {
    expect(liveConfig(env)).toMatchObject({ ready: true, config: { research: null } });
    expect(liveConfig({ ...env, ...extra })).toMatchObject({ ready: true, config: { research: { budgetMilli: 20_000 } } });
    for (const bad of [{ ANANTA_RESEARCH_BUDGET_CREDITS: undefined }, { ANANTA_RESEARCH_BUDGET_CREDITS: "50" }]) expect(liveConfig({ ...env, ...extra, ...bad })).toEqual({ ready: false, missing: ["ANANTA_RESEARCH_BUDGET_CREDITS"] });
    expect(liveConfig({ ...env, ...extra, ANANTA_RESEARCH_CODE: env.ANANTA_DEMO_CODE })).toEqual({ ready: false, missing: ["ANANTA_RESEARCH_CODE"] });
  });
  it("splits the total, so neither side can spend the other's share", () => {
    const got = liveConfig({ ...env, ...extra }); if (!got.ready) throw new Error("not ready");
    expect(limitsFor(got.config, "demo")).toMatchObject({ poolMilli: 30_000, accessMilli: 30_000 });
    expect(limitsFor(got.config, "research")).toMatchObject({ poolMilli: 20_000, accessMilli: 20_000, conversationMilli: 20_000, requestMilli: 2_000 });
  });
});

describe("where live calls are allowed", () => {
  it("is nowhere by default, only on the owner's machine when local, and everywhere only when all", () => {
    expect([liveAllowed("none", {}), liveAllowed("none", { VERCEL: "1" })]).toEqual([false, false]);
    expect([liveAllowed("local", {}), liveAllowed("local", { VERCEL: "1" }), liveAllowed("local", { CI: "true" })]).toEqual([true, false, false]);
    expect(liveAllowed("all", { VERCEL: "1" })).toBe(true);
  });
  it("never includes the public site in this release", () => { expect(LIVE_SCOPE).not.toBe("all"); expect(liveAllowed(LIVE_SCOPE, { VERCEL: "1" })).toBe(false); });
});

describe("demo access tokens", () => {
  const c = config();
  it("round-trips, and holds no secret", () => {
    const t = issueToken(c, "demo", T0);
    expect(readToken(c, t.token, T0 + 1)).toEqual({ id: t.id, kind: "demo", expiresAt: T0 + ACCESS_SECONDS * 1000 });
    expect(Buffer.from(t.token.split(".")[1]!, "base64url").toString()).not.toMatch(/correct-horse|sss/);
  });
  it("expires", () => expect(readToken(c, issueToken(c, "demo", T0).token, T0 + ACCESS_SECONDS * 1000)).toBeNull());
  it("dies when the generation or the secret changes", () => {
    const { token } = issueToken(c, "demo", T0);
    expect(readToken(config({ generation: 2 }), token, T0)).toBeNull();
    expect(readToken(config({ sessionSecret: "z".repeat(40) }), token, T0)).toBeNull();
  });
  it("rejects edits and nonsense", () => {
    const [v, body, sig] = issueToken(c, "demo", T0).token.split(".") as [string, string, string];
    const longer = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), exp: 9e15 })).toString("base64url");
    for (const bad of ["", "x", "v1..", `${v}.${longer}.${sig}`, `${v}.${body}.`, `${v}.${body}.${sig.slice(1)}`, `v0.${body}.${sig}`]) expect(readToken(c, bad, T0)).toBeNull();
  });
  it("compares codes exactly", () => {
    expect(codeKind(c, "correct-horse-battery")).toBe("demo");
    expect(codeKind({ ...c, research: { code: "staple-staple-staple", budgetMilli: 1 } }, "staple-staple-staple")).toBe("research");
    for (const bad of ["", "correct-horse", "Correct-horse-battery"]) expect(codeKind(c, bad)).toBeNull();
  });
});
