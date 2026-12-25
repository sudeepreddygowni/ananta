import { describe, expect, it } from "vitest";
import { inspectClip } from "@/features/lab/clipCheck";
import { encodeWav } from "@/lib/wav";

const RATE = 24000;
/** A made-up sound: quiet edges, a wavering tone between them. Never saved or played. */
const sound = (o: { sec?: number; loud?: number; edge?: number; hole?: [number, number]; flat?: number } = {}) => {
  const n = Math.round((o.sec ?? 6) * RATE), edge = (o.edge ?? 0.1) * RATE, x = new Float32Array(n);
  for (let i = edge; i < n - edge; i++) x[i] = Math.sin(i * 0.05) * (o.loud ?? 0.4) * (0.6 + 0.4 * Math.sin(i / 3000));
  if (o.hole) x.fill(0, o.hole[0] * RATE, o.hole[1] * RATE);
  if (o.flat) for (let i = 0; i < o.flat; i++) x[RATE + i] = 1;
  return encodeWav(x, RATE);
};
const text = "x".repeat(90), about = (o: Parameters<typeof sound>[0]) => inspectClip(sound(o), text).problems.join(" ");

describe("checking a clip without hearing it", () => {
  it("finds nothing wrong with a sound clip, and measures it", () => { const r = inspectClip(sound(), text); expect(r.problems).toEqual([]); expect(r.facts).toMatchObject({ sampleRate: RATE, seconds: 6, clipped: 0 }); expect(r.facts!.charsPerSec).toBeCloseTo(15, 0); });
  it("names each fault it can measure", () => {
    expect(about({ flat: 40 })).toMatch(/clipped/); expect(about({ loud: 0.005 })).toMatch(/silent/); expect(about({ edge: 1.6 })).toMatch(/starts with/); expect(about({ edge: 1.6 })).toMatch(/ends with/);
    expect(about({ hole: [2, 4] })).toMatch(/gap/); expect(about({ sec: 1 })).toMatch(/too short/); expect(about({ sec: 40 })).toMatch(/too long/); expect(about({ edge: 0 })).toMatch(/cut off/);
    expect(inspectClip(new ArrayBuffer(9), text)).toEqual({ problems: ["It is not a complete sound file."], facts: null }); expect(inspectClip(encodeWav(new Float32Array(16000).fill(0.2), 16000), text).problems.join(" ")).toMatch(/24000/);
  });
});
