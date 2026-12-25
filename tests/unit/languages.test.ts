import { describe, expect, it } from "vitest";
import { SCENARIOS } from "@/features/scenarios/data";
import { writtenFor } from "@/features/scenarios/explanations";
import { EXPLAINED_IN, htmlLang, intoLanguages, INDIAN_LANGUAGES, LANGUAGE_CODES, languageStatus, whatWasTried, plan, PLAYABLE, resolveLanguages, supportLevel } from "@/features/languages/registry";
import { Language } from "@/schemas";

const TARGET = ["en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN", "ml-IN", "bn-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"] as const;

describe("language registry", () => {
  it("covers English and all 22 scheduled languages once", () => {
    expect(INDIAN_LANGUAGES).toHaveLength(23);
    expect(new Set(INDIAN_LANGUAGES.map((l) => l.code)).size).toBe(23);
  });
  it("claims full voice only where every step is documented", () => {
    for (const l of INDIAN_LANGUAGES) {
      const whole = [l.speechToText, l.dialogue, l.stableVoice].every((c) => c === "documented");
      expect(supportLevel(l.code), l.code).toBe(whole ? "voice" : "transcription-only");
    }
    expect(INDIAN_LANGUAGES.filter((l) => supportLevel(l.code) === "voice").map((l) => l.code).sort()).toEqual([...TARGET].sort());
  });
  it("marks nothing as verified, because no live call has been made", () => {
    expect(JSON.stringify(INDIAN_LANGUAGES)).not.toContain("verified\"");
    expect(INDIAN_LANGUAGES.every((l) => l.latestVoice === "private")).toBe(true);
  });
  it("has a contract code for every target language and for mixed Hindi", () => expect([...Language.options].sort()).toEqual([...TARGET, "hi-en"].sort()));
  it("uses web language tags, which differ from Sarvam's for Odia", () => {
    expect([htmlLang("od-IN"), htmlLang("hi-en"), htmlLang("te-IN")]).toEqual(["or-IN", "hi-IN", "te-IN"]);
  });
});

describe("independent preferences", () => {
  it("keeps four languages apart", () => {
    expect(resolveLanguages({ language: "en-IN", inputLanguage: "hi-en", explanationLanguage: "te-IN" }))
      .toEqual({ interface: "en-IN", input: "hi-en", character: "en-IN", explanation: "te-IN" });
  });
  it("fills older conversations from the language they had", () => {
    expect(resolveLanguages({ language: "hi-IN" })).toEqual({ interface: "en-IN", input: "hi-IN", character: "hi-IN", explanation: "en-IN" });
  });
});

describe("what is claimed about each language", () => {
  it("keeps documented, built, tried and judged apart, and claims no trial that has no record", () => {
    for (const code of LANGUAGE_CODES) expect(languageStatus(code)).toMatchObject({ documented: true, smokeTested: ["speech to text", "conversation", "released voice"], humanEvaluated: null });
    expect(LANGUAGE_CODES).toHaveLength(12); expect(new Set(LANGUAGE_CODES).size).toBe(12);
    expect([languageStatus("te-IN").implemented, languageStatus("ta-IN").implemented]).toEqual(["without a model", "live only"]);
  });
});

describe("planning a conversation", () => {
  it("runs an English interview explained in Telugu today", () => {
    expect(plan({ language: "en-IN", explanationLanguage: "te-IN" }, "fixture")).toMatchObject({ ok: true, voiceInput: true, voiceOutput: true });
  });
  it("refuses a language this version has no lines for, and never swaps it", () => {
    const p = plan({ language: "ta-IN" }, "fixture");
    expect(p).toMatchObject({ ok: false, language: "ta-IN" });
    expect(JSON.stringify(p)).toMatch(/Tamil/);
  });
  it("allows Telugu live, where Sarvam documents every step", () => expect(plan({ language: "te-IN" }, "live")).toMatchObject({ ok: true, voiceOutput: true }));
  it("refuses an explanation language nobody has written", () => expect(plan({ language: "en-IN", explanationLanguage: "ta-IN" }, "fixture")).toMatchObject({ ok: false, language: "ta-IN" }));
  it("falls back to reading only for speech, with the voice step named", () => {
    expect(plan({ language: "en-IN" }, "live", "latest")).toMatchObject({ ok: true, voiceOutput: false, note: expect.stringMatching(/read/i) });
    expect(plan({ language: "en-IN" }, "live", "latest", ["en-IN"])).toMatchObject({ ok: true, voiceOutput: true });
    expect(plan({ language: "hi-en" }, "live", "latest", ["hi-IN"])).toMatchObject({ voiceOutput: false });
  });
  it("offers only what works", () => {
    expect(PLAYABLE).toEqual(["en-IN", "hi-IN", "hi-en", "te-IN"]);
    expect(EXPLAINED_IN).toEqual(["en-IN", "hi-IN", "te-IN"]);
  });
  it("tells people what has really been tried in a language, and never claims a person checked it", () => {
    expect(whatWasTried("ta-IN")).toBe("Tamil: speech to text, conversation and the released voice have each worked with real models. No fluent speaker has checked it yet.");
  });
});

describe("the languages a line can be translated into", () => {
  const specific = SCENARIOS.interview.questions.find((q) => q.id === "specific")!;
  it("leave out the ones we have written ourselves, because a real translation of our feedback changed its meaning", () => {
    expect(intoLanguages(true, "en-IN", writtenFor(specific))).not.toContain("hi-IN"); expect(intoLanguages(true, "en-IN", writtenFor(specific))).not.toContain("te-IN"); expect(intoLanguages(true, "en-IN", writtenFor(specific))).toContain("ta-IN");
    expect(intoLanguages(true, "en-IN", writtenFor({ ...specific, id: "nothing-written" }))).toContain("hi-IN");
  });
  it("never offer the line's own language, and in the sample only those with written lines", () => { expect(intoLanguages(true, "te-IN")).not.toContain("te-IN"); expect([...intoLanguages(false, "en-IN")].sort()).toEqual(["hi-IN", "hi-en", "te-IN"]); expect(intoLanguages(false, "en-IN")).not.toContain("ta-IN"); });
});
