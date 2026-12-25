/** Mono 16-bit PCM WAV. One format for recordings, fixtures and waveforms, so one parser checks them all. */
export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const out = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(out);
  const ascii = (at: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  ascii(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); ascii(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ascii(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), true);
  return out;
}

export type ParsedWav = { sampleRate: number; durationSec: number; samples: Float32Array };

/** Returns null for anything that is not a complete mono 16-bit PCM WAV. Duration comes from the data, not a claim. */
export function parseWav(buffer: ArrayBuffer): ParsedWav | null {
  if (buffer.byteLength < 44) return null;
  const v = new DataView(buffer);
  const tag = (at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || tag(12) !== "fmt ") return null;
  if (v.getUint16(20, true) !== 1 || v.getUint16(22, true) !== 1 || v.getUint16(34, true) !== 16) return null;
  // Some encoders write a block of notes before the sound.
  let at = 20 + v.getUint32(16, true);
  while (at + 8 <= buffer.byteLength && tag(at) !== "data") at += 8 + v.getUint32(at + 4, true) + (v.getUint32(at + 4, true) % 2);
  if (at + 8 > buffer.byteLength) return null;
  const sampleRate = v.getUint32(24, true), said = v.getUint32(at + 4, true), start = at + 8;
  // An encoder that did not know the length in advance writes the largest number there is.
  const bytes = said === 0xffffffff ? (buffer.byteLength - start) & ~1 : said;
  if (!sampleRate || bytes % 2 || start + bytes > buffer.byteLength) return null;
  const samples = Float32Array.from({ length: bytes / 2 }, (_, i) => v.getInt16(start + i * 2, true) / 32767);
  return { sampleRate, durationSec: samples.length / sampleRate, samples };
}

/** Loudest sample in each bucket. Measured, never invented. */
export function peaks(samples: Float32Array, buckets: number): number[] {
  const size = samples.length / buckets;
  return Array.from({ length: buckets }, (_, b) => {
    let max = 0;
    for (let i = Math.floor(b * size); i < Math.floor((b + 1) * size); i++) max = Math.max(max, Math.abs(samples[i]!));
    return max;
  });
}

/** Brings two clips to the same RMS level, because the louder of two clips tends to be preferred. Never clips the peaks. */
export function matchLoudness(a: ArrayBuffer, b: ArrayBuffer): [ArrayBuffer, ArrayBuffer] {
  const clips = [a, b].map((x) => {
    const wav = parseWav(x);
    let sum = 0, peak = 0;
    for (const v of wav?.samples ?? []) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    return wav && peak ? { wav, rms: Math.sqrt(sum / wav.samples.length), peak } : null;
  });
  if (!clips[0] || !clips[1]) return [a, b];
  const target = Math.min(0.12, ...clips.map((c) => (c!.rms / c!.peak) * 0.98));
  const [x, y] = clips.map((c) => encodeWav(c!.wav.samples.map((v) => (v * target) / c!.rms), c!.wav.sampleRate));
  return [x!, y!];
}
