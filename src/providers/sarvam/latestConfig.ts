import { z } from "zod";
import { DeliveryIntent, Language } from "@/schemas";

const Delivery = z.strictObject({ before: z.string().max(80).default(""), after: z.string().max(80).default(""), controls: z.record(z.string(), z.number()).default({}) });

/**
 * The private description of the latest checkpoint of Sarvam's TTS model. Only this shape is public. Real values live in SARVAM_LATEST_TTS_CONFIG,
 * and nothing here says what they are.
 */
const Shape = z.strictObject({
  url: z.url({ protocol: /^https$/ }), model: z.string().min(1),
  fields: z.strictObject({ text: z.string().min(1), language: z.string().min(1), voice: z.string().min(1), model: z.string().min(1) }),
  /** Sent with every request, such as the audio format. We can only play WAV. Named fields and controls win over these. */
  fixed: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  /** Where things sit in the answer. Dots separate steps, such as "audios.0". */
  audioPath: z.string().min(1), requestIdPath: z.string().min(1).optional(), warningsPath: z.string().min(1).optional(),
  /** Voices known to work with this model. A language that is not listed is refused. The first two are its speakers. */
  voices: z.partialRecord(Language, z.array(z.string().min(1)).min(1)),
  controls: z.array(z.strictObject({ id: z.string().min(1).max(80), label: z.string(), field: z.string().min(1), min: z.number(), max: z.number(), step: z.number(), default: z.number() })).max(8),
  /** Every delivery needs an entry, so leaving one out is a decision and not an accident. An empty entry adds nothing. */
  delivery: z.record(DeliveryIntent, Delivery),
  /** Extra characters that mean something to this model, so spoken text may not contain them. */
  reserved: z.string().max(20).default(""),
  /** The limit for one request, with markup counted. */
  maxChars: z.number().int().positive(),
  /** Null means unknown: no call can be budgeted, so none is made. Zero means the provider confirmed that it is free. */
  creditsPer1000Chars: z.number().nonnegative().nullable(),
  /** False when the figure above is our own careful guess, used only to set credits aside. */
  priceConfirmed: z.boolean().default(false),
}).refine((c) => Object.values(c.delivery).every((d) => Object.entries(d.controls).every(([id, v]) => c.controls.some((k) => k.id === id && v >= k.min && v <= k.max))), "A delivery uses a control that is not listed, or a value out of its range.");
export type LatestTtsConfig = z.infer<typeof Shape>;
export const LatestTtsConfig = {
  schema: Shape,
  /** Base64 JSON. Null when it does not fit, without saying why, because the reason could quote a private value. */
  fromEnv(value: string): LatestTtsConfig | null {
    try { const p = Shape.safeParse(JSON.parse(Buffer.from(value, "base64").toString("utf8"))); return p.success ? p.data : null; } catch { return null; }
  },
};
