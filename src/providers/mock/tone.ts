import { hash, rng } from "@/lib/rng";
import { encodeWav } from "@/lib/wav";
import type { DeliveryIntent, SpeechRequest } from "@/schemas";

const RATE = 24000;
/** Semitone movement and length per delivery. Audibly different, and obviously not a voice. */
const SHAPE: Record<DeliveryIntent, { scale: number[]; stretch: number; lift: number }> = {
  neutral: { scale: [0, 2, 4, 7], stretch: 1, lift: 0 },
  warm: { scale: [0, 4, 7, 9], stretch: 1.12, lift: 2 },
  firm: { scale: [0, 0, 3, 5], stretch: 0.88, lift: -3 },
  curious: { scale: [0, 4, 7, 12], stretch: 1.02, lift: 4 },
  hesitant: { scale: [0, 1, 3, 5], stretch: 1.3, lift: -1 },
};

/** One soft note per word, with a rest at each punctuation mark. The same request always gives the same bytes. */
export function toneFor(r: SpeechRequest): ArrayBuffer {
  const shape = SHAPE[r.delivery];
  const pace = typeof r.settings.pace === "number" ? r.settings.pace : 1;
  const random = rng(hash(`${r.text}|${r.voice}|${r.delivery}`));
  const base = r.voice === "latest" ? 246.94 : 196;
  const notes = r.text.split(/\s+/).filter(Boolean).map((word) => ({
    hz: base * 2 ** ((shape.scale[Math.floor(random() * shape.scale.length)]! + shape.lift) / 12),
    sec: ((0.1 + Math.min(word.length, 10) * 0.024) * shape.stretch) / pace,
    rest: (/[.!?।]$/.test(word) ? 0.26 : /[,;:]$/.test(word) ? 0.13 : 0.028) / pace,
  }));
  const total = notes.reduce((t, n) => t + n.sec + n.rest, 0.05);
  const out = new Float32Array(Math.ceil(total * RATE));
  let at = 0;
  for (const n of notes) {
    const start = Math.floor(at * RATE);
    const len = Math.floor((n.sec + 0.09) * RATE);
    for (let i = 0; i < len && start + i < out.length; i++) {
      const t = i / RATE;
      const attack = Math.min(1, t / 0.012);
      const decay = Math.exp((-3.2 * t) / n.sec);
      const release = Math.min(1, (len - i) / (0.03 * RATE));
      const w = 2 * Math.PI * n.hz * t;
      const body = r.voice === "latest" ? Math.sin(w) + 0.22 * Math.sin(3 * w) : Math.sin(w) + 0.35 * Math.sin(2 * w);
      out[start + i]! += body * attack * decay * release * 0.3;
    }
    at += n.sec + n.rest;
  }
  return encodeWav(out, RATE);
}
