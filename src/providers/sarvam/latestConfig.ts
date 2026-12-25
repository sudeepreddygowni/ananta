import { z } from "zod";
import { Language } from "@/schemas";

/**
 * The private description of Sarvam's latest TTS model. Only this shape is public. Real values live in SARVAM_LATEST_TTS_CONFIG.
 * Nothing here is known to match the real interface: it is a guess at "JSON in, base64 audio out" until the documentation is read.
 */
const Shape = z.strictObject({
  url: z.url({ protocol: /^https$/ }), model: z.string().min(1),
  fields: z.strictObject({ text: z.string().min(1), language: z.string().min(1), voice: z.string().min(1), model: z.string().min(1) }),
  /** Dots separate steps, such as "audios.0". */
  audioPath: z.string().min(1),
  voices: z.partialRecord(Language, z.array(z.string().min(1)).min(1)),
  controls: z.array(z.strictObject({ id: z.string().min(1).max(80), label: z.string(), field: z.string().min(1), min: z.number(), max: z.number(), step: z.number(), default: z.number() })).max(8),
  maxChars: z.number().int().positive(),
  /** Without a price, no call can be budgeted, so none is made. */
  creditsPer1000Chars: z.number().positive().nullable(),
});
export type LatestTtsConfig = z.infer<typeof Shape>;
export const LatestTtsConfig = {
  schema: Shape,
  /** Base64 JSON. Null when it does not fit, without saying why, because the reason could quote a private value. */
  fromEnv(value: string): LatestTtsConfig | null {
    try { const p = Shape.safeParse(JSON.parse(Buffer.from(value, "base64").toString("utf8"))); return p.success ? p.data : null; } catch { return null; }
  },
};
