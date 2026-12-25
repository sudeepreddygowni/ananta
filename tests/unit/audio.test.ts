import { describe, expect, it } from "vitest";
import { encodeWav, parseWav, peaks } from "@/lib/wav";
import { toneFor } from "@/providers/mock/tone";

const base = { text: "Tell me what happened after that.", language: "en-IN", voice: "stable", delivery: "neutral", settings: {} } as const;

describe("WAV (U11)", () => {
  it("round-trips samples and duration", () => {
    const wav = encodeWav(Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 10) * 0.5), 16000);
    const p = parseWav(wav)!;
    expect(p.durationSec).toBe(1);
    expect(p.sampleRate).toBe(16000);
    expect(p.samples[100]).toBeCloseTo(Math.sin(10) * 0.5, 3);
  });
  it("rejects files that are not mono 16-bit PCM WAV", () => {
    const wav = encodeWav(new Float32Array(10), 16000);
    const stereo = wav.slice(0); new DataView(stereo).setUint16(22, 2, true);
    const lying = wav.slice(0); new DataView(lying).setUint32(40, 9999, true);
    expect([parseWav(new ArrayBuffer(10)), parseWav(new TextEncoder().encode("x".repeat(100)).buffer as ArrayBuffer), parseWav(stereo), parseWav(lying)]).toEqual([null, null, null, null]);
  });
  it("measures peaks from the samples", () => {
    expect(peaks(Float32Array.from([0, 0.5, -1, 0.2]), 2)).toEqual([0.5, 1]);
    expect(peaks(new Float32Array(0), 3)).toEqual([0, 0, 0]);
  });
});

describe("fixture tone", () => {
  it("is deterministic, audible and longer for longer lines", () => {
    const a = parseWav(toneFor(base))!;
    expect(new Uint8Array(toneFor(base))).toEqual(new Uint8Array(toneFor(base)));
    expect(Math.max(...peaks(a.samples, 50))).toBeGreaterThan(0.1);
    expect(parseWav(toneFor({ ...base, text: base.text.repeat(3) }))!.durationSec).toBeGreaterThan(a.durationSec * 2);
  });
  it("differs by voice and delivery, and gets shorter at a higher pace", () => {
    const len = (o: object) => parseWav(toneFor({ ...base, ...o }))!.durationSec;
    expect(new Uint8Array(toneFor({ ...base, voice: "latest" }))).not.toEqual(new Uint8Array(toneFor(base)));
    expect(new Uint8Array(toneFor({ ...base, delivery: "warm" }))).not.toEqual(new Uint8Array(toneFor(base)));
    expect(len({ settings: { pace: 1.5 } })).toBeLessThan(len({}));
  });
});
