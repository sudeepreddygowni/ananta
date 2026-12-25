import { z } from "zod";
import { Condition, DeliveryIntent, Language } from "./index";

/** The formal listening study. Rules for it are in docs/16 and docs/17, and were written before anybody took part. */
const id = z.string().regex(/^[\w:-]{1,80}$/), Sha = z.string().regex(/^[0-9a-f]{64}$/);

export const Stimulus = z.strictObject({
  id, scriptId: id, language: Language, text: z.string().min(1).max(400),
  file: z.string().regex(/^\/(?:voice|api\/corpus\/[a-z0-9-]{1,40})\/[a-z0-9-]{1,60}(?:\.mp3)?$/),
  sha256: Sha, bytes: z.number().int().positive(), durationSec: z.number().positive(),
});
export const CorpusKind = z.enum(["sample", "experimental", "rehearsal"]);
/** What a listener's page may load. It never says which voice made a clip. `x` and `y` are neutral places, not sides. */
export const BlindCorpus = z.strictObject({
  format: z.literal("ananta.corpus"), version: z.literal(1), id: z.string().regex(/^[a-z0-9-]{1,40}$/), kind: CorpusKind, createdAt: z.iso.datetime(),
  stimuli: z.array(Stimulus).min(1), pairs: z.array(z.strictObject({ scriptId: id, x: id, y: id })), singles: z.array(id), checks: z.array(z.strictObject({ language: Language, clip: id })), checksum: Sha,
});
/** The answer key, kept apart from the clips. For an experimental corpus it never leaves the researcher's machine. */
export const CorpusKey = z.strictObject({
  format: z.literal("ananta.corpus-key"), version: z.literal(1), corpusId: z.string(), corpusChecksum: Sha, sides: z.strictObject({ a: Condition, b: Condition }),
  clips: z.record(id, z.strictObject({
    condition: Condition, intended: DeliveryIntent, /** How the delivery was asked for: only by the words, or through the model's own documented controls. */ by: z.enum(["wording", "control"]),
    /** Time the provider took to make the clip. Null when it was not recorded. Never the time a browser took to load it. */ generationMs: z.number().nullable(),
  })),
});

const Mark = z.number().int().min(1).max(5);
export const PairMarks = z.strictObject({ natural: Mark, words: Mark, clarity: Mark, switching: Mark.optional() });
export const HeardAs = z.enum(["neutral", "warm", "firm", "curious", "hesitant", "unsure"]);
const common = { item: id, /** Plays to the end, both clips together. */ plays: z.number().int().min(0), /** Time this browser took to load the clips. */ loadMs: z.number().int().min(0).nullable(), at: z.iso.datetime(), comment: z.string().max(500).optional() };
export const StudyAnswer = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("pair"), ...common, scriptId: id, first: id, second: id, preferred: z.enum(["first", "second", "none"]), firstMarks: PairMarks, secondMarks: PairMarks }),
  z.strictObject({ kind: z.literal("single"), ...common, scriptId: id, clip: id, heard: HeardAs, natural: Mark, warmth: Mark, firmness: Mark }),
  z.strictObject({ kind: z.literal("check"), ...common, check: z.enum(["words", "reading"]), chose: z.string().max(80), result: z.enum(["passed", "failed", "unsure"]) }),
]);
export const Device = z.enum(["headphones", "computer", "phone"]);
export const StudyRun = z.strictObject({
  schema: z.literal("ananta.study-run"), id, listenerId: id, createdAt: z.iso.datetime(), finishedAt: z.iso.datetime().nullable(), questionnaire: z.number().int().positive(),
  corpus: z.strictObject({ id: z.string(), checksum: Sha, kind: CorpusKind }), seed: z.number().int().min(0),
  /** True for a rehearsal, or whenever a program filled it in. It can never become a result. */ synthetic: z.boolean(),
  /** The person said they had taken part before. */ repeat: z.boolean(),
  /** What the person confirmed before the first question. Missing when nobody was asked, and then the run is never counted. */ agreement: z.strictObject({ version: z.number().int().positive(), adult: z.literal(true), soundCheck: z.literal(true), at: z.iso.datetime() }).optional(),
  about: z.strictObject({ device: Device, languages: z.array(Language).min(1), practise: Language.nullable() }), answers: z.array(StudyAnswer),
});
export const StudyExport = z.strictObject({ format: z.literal("ananta.study"), version: z.literal(1), exportedAt: z.iso.datetime(), notice: z.string(), run: StudyRun, checksum: Sha });

export type Stimulus = z.infer<typeof Stimulus>;
export type BlindCorpus = z.infer<typeof BlindCorpus>;
export type CorpusKey = z.infer<typeof CorpusKey>;
export type PairMarks = z.infer<typeof PairMarks>;
export type HeardAs = z.infer<typeof HeardAs>;
export type StudyAnswer = z.infer<typeof StudyAnswer>;
export type StudyRun = z.infer<typeof StudyRun>;
export type StudyExport = z.infer<typeof StudyExport>;
export type Device = z.infer<typeof Device>;
