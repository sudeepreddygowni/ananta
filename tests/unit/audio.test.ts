import { describe, expect, it } from "vitest";
import { encodeWav, parseWav, peaks } from "@/lib/wav";

describe("WAV (U11)", () => {
  it("reads a file that has a block of notes before the sound, or was written before its length was known", () => {
    const plain = new Uint8Array(encodeWav(Float32Array.from({ length: 800 }, (_, n) => Math.sin(n / 9) / 2), 8000)), note = new Uint8Array([76, 73, 83, 84, 6, 0, 0, 0, 1, 2, 3, 4, 5, 6]);
    const noted = new Uint8Array([...plain.slice(0, 36), ...note, ...plain.slice(36)]).buffer, open = plain.slice().buffer; new DataView(open).setUint32(40, 0xffffffff, true);
    for (const x of [noted, open]) { const p = parseWav(x)!; expect(p.durationSec).toBeCloseTo(0.1); expect(p.sampleRate).toBe(8000); expect(p.samples[100]).toBeCloseTo(Math.sin(100 / 9) / 2, 3); }
  });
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
