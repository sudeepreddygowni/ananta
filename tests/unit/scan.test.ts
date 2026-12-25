import { describe, expect, it } from "vitest";
import { badPath, configTerms, findProblems, isSampleVoice } from "../../scripts/scan.mjs";

const rules = (text: string, terms: string[] = []) => findProblems("x.ts", text, terms).map((p: { rule: string }) => p.rule);
const fake = (...parts: string[]) => parts.join(""); // assembled here so this file does not trip the scanner itself

describe("publication scan", () => {
  it("finds keys, tokens and private keys", () => {
    expect(rules(fake("const k = 'sk", "_abcd1234_", "A1b2C3d4E5f6G7h8I9j0K1'"))).toContain("api key");
    expect(rules(fake("gh", "o_", "a".repeat(36)))).toContain("github token");
    expect(rules(fake("-----BEGIN ", "RSA PRIVATE KEY-----"))).toContain("private key");
    expect(rules(fake("SARVAM_API", "_KEY=abcdef123456"))).toContain("filled secret variable");
  });
  it("finds personal details", () => {
    expect(rules(fake("someone", "@gmail.com"))).toContain("email address");
    expect(rules(fake("/Users", "/someone/file"))).toContain("local path");
    expect(rules(fake("noreply", "@github.com"))).toEqual([]); // GitHub signs its own merge commits with this
    expect(rules(fake("someone", "@github.com"))).toContain("email address"); expect(rules(fake("x.noreply", "@github.com"))).toContain("email address");
  });
  it("finds private terms without repeating them in the report", () => {
    const found = findProblems("a.md", "one\nuses Secret-Model here", ["secret-model"]);
    expect(found).toEqual([{ file: "a.md", line: 2, rule: "private term" }]);
  });
  it("treats any unpublished Sarvam speech model name as private", () => {
    expect(rules(fake("bulbul", ":v9-hidden"))).toContain("unpublished model name");
    expect(rules("bulbul:v3 and bulbul:v4-flash")).toEqual([]);
  });
  it("treats values in the private model configuration as private, but not words Sarvam publishes", () => {
    const terms = configTerms({ url: "https://tts.example/v0/thing", model: "secret-name", fields: { voice: "speaker", language: "language_code", text: "odd_field" }, delivery: { warm: { before: "~warmly~ " } }, voices: { "en-IN": ["someone", "kavya_hi_conversational"] }, warningsPath: "warnings", controls: [{ id: "pace", label: "Everyday words", field: "odd_control" }] });
    expect(terms).toEqual(expect.arrayContaining(["https://tts.example/v0/thing", "secret-name", "odd_field", "~warmly~", "someone"]));
    expect(terms).not.toContain("speaker"); expect(terms).not.toContain("language_code");
    for (const t of ["warnings", "Everyday words", "kavya_hi_conversational"]) expect(terms, t).not.toContain(t); // ordinary words, and names from the public voice catalogue
    expect(terms).toContain("odd_control");
  });
  it("accepts placeholders and public addresses", () => {
    expect(rules("SARVAM_API_KEY=\nname@example.com noreply@anthropic.com 316568618+sudeepreddygowni@users.noreply.github.com process.env.SARVAM_API_KEY")).toEqual([]);
  });
  it("refuses private files and recordings by path", () => {
    expect([".env.local", "private/notes.md", "a/b.wav", "horizon-reference.html", ".vercel/project.json", "node_modules/x.js"].map(badPath)).toEqual(Array(6).fill(true));
    expect([".env.example", "src/a.ts", "docs/01.md"].map(badPath)).toEqual([false, false, false]);
  });
  it("lets a sample voice through only when the recordings index lists it", () => {
    const at = (p: string) => isSampleVoice(p, { "abc-123": 1 });
    expect(["public/voice/abc-123.mp3", "public/voice/other-1.mp3", "private/live/abc-123.mp3", "public/voice/x/abc-123.mp3", "public/voice/abc-123.wav"].map(at)).toEqual([true, false, false, false, false]);
  });
});
