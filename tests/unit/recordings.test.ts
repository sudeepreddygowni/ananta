import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import made from "@/lib/recordings.json";
import { askSpeech, FIXTURE } from "@/lib/api";
import { clipId, recordingOf } from "@/lib/recordings";
import { everythingSpoken } from "@/providers/mock/spoken";
import { mockCharacter } from "@/providers/mock/character";
import { initialState } from "@/features/simulation/engine/reducer";
import { openingLine } from "@/features/scenarios/data";

const ROOT = join(__dirname, "../.."), clips = made.clips as Record<string, number>, line = { text: "That's clear.", language: "en-IN" } as const;
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
afterEach(() => vi.unstubAllGlobals());

describe("sample voices are recordings of speech, never tones", () => {
  it("has a recording for everything the sample version can say", () => {
    const missing = everythingSpoken().filter((x) => !(clipId(x) in clips)); expect(missing).toEqual([]);
  });
  it("keeps a file for each recording and nothing else", () => {
    expect(readdirSync(join(ROOT, "public/voice")).sort()).toEqual(Object.keys(clips).map((id) => `${id}.mp3`).sort());
  });
  it("lasts as long as the words take to say, so a clip can't belong to another line", () => {
    const odd = everythingSpoken().filter((x) => { const perSecond = x.text.length / clips[clipId(x)]!; return perSecond < 4 || perSecond > 30; }); expect(odd).toEqual([]);
  });
  it("has nothing in the app that can generate a sound", () => {
    expect(existsSync(join(ROOT, "src/providers/mock/tone.ts"))).toBe(false);
    expect(files(join(ROOT, "src")).filter((f) => /\.tsx?$/.test(f) && /createOscillator|OscillatorNode|toneFor|fixture tones?/i.test(readFileSync(f, "utf8")))).toEqual([]);
  });
  it("says every reply a conversation can reach, in each language", async () => {
    const replies = ["I rewrote the importer and cut errors by 40%.", "It went well.", "Sorry, what do you mean?", "Market data says 11 lakh.", "I have another offer at 10.5 lakh.", "I will be leading two people.", "Can we talk about joining date?", "I need a day to think.", "I accept.", "No, thank you. I'll decline."];
    for (const scenarioId of ["interview", "offer"] as const) for (const language of ["en-IN", "hi-IN", "hi-en", "te-IN"] as const) for (const difficulty of ["steady", "firm", "tough"] as const) for (const reply of replies) for (const seed of [1, 2, 3]) {
      const settings = { scenarioId, language, difficulty, seed, characterId: scenarioId === "interview" ? "meera" : "kavya" };
      const { dialogue } = await mockCharacter.respond({ settings, history: [{ user: null, character: openingLine(settings) }], state: initialState(scenarioId), reply });
      expect(recordingOf({ text: dialogue, language, speaker: "one" }), `${language}: ${dialogue}`).not.toBeNull();
    }
  });
});

describe("finding a recording", () => {
  it("needs the same words, language and speaker", () => {
    expect(recordingOf(line)).toEqual([clipId(line)]);
    for (const other of [{ ...line, text: "That's clear" }, { ...line, language: "hi-IN" as const }]) expect(recordingOf(other)).toBeNull();
  });
  it("never lends one speaker's recording to the other", () => {
    const hindi = everythingSpoken().find((x) => x.language === "hi-IN" && x.speaker === "one")!; expect(recordingOf(hindi)).not.toBeNull(); expect(recordingOf({ ...hindi, speaker: "two" })).toBeNull();
  });
  it("never lends Bulbul's voice to the latest model, and never pretends a pace was applied", () => {
    expect(recordingOf({ ...line, voice: "latest" })).toBeNull(); expect(recordingOf({ ...line, settings: { pace: 1.2 } })).toBeNull();
  });
  it("joins two recorded sentences, but not when one of them is missing", () => {
    expect(recordingOf({ ...line, text: "That's clear. Good, that part was yours." })).toHaveLength(2); expect(recordingOf({ ...line, text: "That's clear. Nobody recorded this." })).toBeNull();
  });
  it("refuses a line without a recording and asks the server for nothing", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    await expect(askSpeech({ text: "Nobody recorded this.", language: "en-IN", voice: "stable", delivery: "neutral", settings: {} }, FIXTURE)).rejects.toMatchObject({ code: "not_recorded", retryable: false });
    expect(fetch).not.toHaveBeenCalled();
  });
});
