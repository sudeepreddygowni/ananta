import { afterEach, describe, expect, it, vi } from "vitest";
import * as translateRoute from "@/app/api/translate/route";
import { INTERVIEW, OFFER } from "@/providers/mock/lines";
import { mockTranslator, SAME_LINE } from "@/providers/mock/translate";
import { createSarvamProviders } from "@/providers/sarvam";
import { splitText } from "@/providers/sarvam/translate";
import type { CallContext } from "@/providers/types";
import { TranslateResponse, type TranslateRequest } from "@/schemas/profile";
import { openingLine } from "@/features/scenarios/data";

afterEach(() => vi.restoreAllMocks());
const ask = (over: Partial<TranslateRequest> = {}): TranslateRequest => ({ text: "Good, that part was yours.", from: "en-IN", to: "hi-IN", style: "everyday", latin: false, ...over });

describe("splitting long text", () => {
  it("cuts at the end of a sentence, never above the limit, and loses nothing", () => {
    const s = "This is a sentence of some length. ".repeat(60).trim(), parts = splitText(s, 1000);
    expect(parts.length).toBe(3); expect(parts.every((x) => x.length <= 1000 && x.endsWith("."))).toBe(true); expect(parts.join(" ")).toBe(s);
  });
  it("uses the Hindi full stop, then spaces, then plain length", () => {
    expect(splitText("क".repeat(6) + "। " + "ख".repeat(6) + "।", 8)).toEqual(["कककककक।", "खखखखखख।"]);
    expect(splitText("aaa bbb ccc", 7)).toEqual(["aaa bbb", "ccc"]); expect(splitText("abcdefgh", 3)).toEqual(["abc", "def", "gh"]);
  });
});

describe("Mayura", () => {
  const made = (...replies: { status?: number; body: unknown }[]) => {
    const sent: { url: string; body: Record<string, unknown> }[] = [], seen = { milli: undefined as number | undefined };
    const fetch = (async (url: string, init: RequestInit) => { sent.push({ url, body: JSON.parse(init.body as string) }); const r = replies[Math.min(sent.length, replies.length) - 1]!; return new Response(JSON.stringify(r.body), { status: r.status ?? 200 }); }) as typeof globalThis.fetch;
    const ctx: CallContext = { signal: new AbortController().signal, sending() {}, report: (u) => { seen.milli = u.milli; } };
    return { sent, seen, ctx, t: createSarvamProviders({ apiKey: "k", latest: null, fetch }).translator };
  };
  const ok = (translated_text: string) => ({ body: { request_id: "r", translated_text, source_language_code: "en-IN" } });
  it("sends the documented fields and reports the cost of the characters", async () => {
    const m = made(ok("अच्छा, वह हिस्सा आपका था।"));
    expect(await m.t.translate(ask(), m.ctx)).toBe("अच्छा, वह हिस्सा आपका था।");
    expect(m.sent).toEqual([{ url: "https://api.sarvam.ai/translate", body: { input: "Good, that part was yours.", source_language_code: "en-IN", target_language_code: "hi-IN", model: "mayura:v1", mode: "modern-colloquial" } }]);
    expect(m.seen.milli).toBe(52);
  });
  it("uses formal wording for instructions, and Latin letters only when asked", async () => {
    const m = made(ok("Bahut accha")); await m.t.translate(ask({ style: "formal", latin: true }), m.ctx);
    expect(m.sent[0]!.body).toMatchObject({ mode: "formal", output_script: "roman" });
  });
  it("treats mixed Hindi and English as a style of Hindi, and lets the service detect it as a source", async () => {
    const m = made(ok("अच्छा, वो part आपका था।")); await m.t.translate(ask({ to: "hi-en" }), m.ctx); await m.t.translate(ask({ from: "hi-en", to: "te-IN" }), made(ok("మంచిది")).ctx).catch(() => {});
    expect(m.sent[0]!.body).toMatchObject({ target_language_code: "hi-IN", mode: "code-mixed" }); expect(m.sent[1]!.body).toMatchObject({ source_language_code: "auto" });
  });
  it("drops an answer in the wrong script", async () => { const m = made(ok("Good, that part was yours.")); await expect(m.t.translate(ask(), m.ctx)).rejects.toMatchObject({ code: "model_invalid", billed: "maybe" }); });
  it("counts the first part when a second part is refused", async () => {
    const long = `${"a".repeat(600)}. ${"b".repeat(590)}.`, m = made(ok("क"), { status: 429, body: {} });
    await expect(m.t.translate(ask({ text: long }), m.ctx)).rejects.toMatchObject({ code: "rate_limited", billed: "maybe" }); expect(m.sent.length).toBe(2);
  });
});

describe("the sample's translations", () => {
  it("are the sample's own lines, written in both languages beforehand", async () => {
    const en = INTERVIEW["en-IN"], hi = INTERVIEW["hi-IN"];
    expect(await mockTranslator.translate(ask())).toBe(hi.ack.ownership[0]);
    expect(await mockTranslator.translate(ask({ text: `${en.ack.ownership[0]} ${en.ask.action[0]}` }))).toBe(`${hi.ack.ownership[0]} ${hi.ask.action[0]}`);
    expect(await mockTranslator.translate(ask({ text: openingLine({ characterId: "meera", language: "hi-IN" }), from: "hi-IN", to: "en-IN" }))).toBe(openingLine({ characterId: "meera", language: "en-IN" }));
  });
  it("carry the figure across", async () => {
    const en = OFFER["en-IN"].raise.find((l) => l.includes("{o}"))!, hi = OFFER["hi-IN"].raise[OFFER["en-IN"].raise.indexOf(en)]!;
    expect(await mockTranslator.translate(ask({ text: en.replaceAll("{o}", "9.31") }))).toBe(hi.replaceAll("{o}", "9.31"));
  });
  it("pair lines of the same shape in every language", () => { for (const [, langs] of SAME_LINE) expect(Object.keys(langs).length).toBeGreaterThan(1); });
  it("say so when there is none, and never guess", async () => {
    for (const over of [{ text: "Something nobody wrote down." }, { latin: true }]) await expect(mockTranslator.translate(ask(over))).rejects.toMatchObject({ code: "no_translation" });
  });
});

describe("POST /api/translate", () => {
  const post = (body: unknown) => translateRoute.POST(new Request("http://localhost/api/translate", { method: "POST", body: JSON.stringify(body) }));
  it("answers with the source named", async () => { expect(TranslateResponse.parse(await (await post(ask())).json())).toMatchObject({ source: "fixture", text: INTERVIEW["hi-IN"].ack.ownership[0] }); });
  it.each([["the same language twice", { to: "en-IN" }], ["nothing to translate", { text: "  " }], ["too much", { text: "x".repeat(1301) }], ["an unknown language", { to: "fr-FR" }]])("refuses %s", async (_, over) => { expect((await post({ ...ask(), ...over })).status).toBe(400); });
  it("never writes the words in the log", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {}); await post(ask({ text: "Something nobody wrote down." }));
    expect(log.mock.calls.flat().join(" ")).toContain("no_translation"); expect(log.mock.calls.flat().join(" ")).not.toContain("nobody");
  });
});
