import { z } from "zod";
import { Language } from "./index";

/** The owner's private look at the pilot, before the other clips are made. It is not part of the listening study and is never counted in it. */
const id = z.string().regex(/^[\w:-]{1,80}$/), Mark = z.number().int().min(1).max(5), note = z.string().trim().max(500);

export const Defect = z.enum(["cut", "click", "noise", "wrong", "missing", "pause", "jump", "other"]);
export const ReviewMarks = z.strictObject({ natural: Mark, /** Null when the person does not know the language well enough to judge its words. */ words: Mark.nullable(), clarity: Mark, expressive: Mark, defects: z.array(Defect), note });
const VoiceReply = z.strictObject({ scriptId: id, preferred: z.enum(["first", "second", "none"]), firstMarks: ReviewMarks, secondMarks: ReviewMarks });
export const VoiceAnswer = VoiceReply.extend({ first: id, second: id, at: z.iso.datetime() });
const PlanReply = z.strictObject({ person: id, chose: z.enum(["A", "B"]), why: note.default("") });
const lineBase = { scriptId: id, text: z.string().min(1).max(400), verdict: z.enum(["right", "change"]), suggested: z.string().trim().max(400).default(""), note: note.default("") };
const LineAnswer = z.strictObject({ ...lineBase, at: z.iso.datetime() });
/** Who read the lines of one language: the owner, who is fluent; another fluent person; or nobody yet. */
export const Reader = z.enum(["me", "someone", "nobody"]);
export const ReviewPart = z.enum(["voices", "plans"]);

export const OwnerReview = z.strictObject({
  schema: z.literal("ananta.owner-review"), createdAt: z.iso.datetime(), seed: z.number().int().min(0), corpus: z.strictObject({ id, checksum: z.string() }), run: id,
  voices: z.strictObject({ answers: z.array(VoiceAnswer), submittedAt: z.iso.datetime().nullable() }),
  plans: z.strictObject({ answers: z.array(PlanReply.extend({ at: z.iso.datetime() })), submittedAt: z.iso.datetime().nullable() }),
  scripts: z.strictObject({ answers: z.array(LineAnswer), readers: z.partialRecord(Language, Reader) }),
});
/** One thing the page may ask for. Nothing here can open the answer keys. */
export const ReviewChange = z.discriminatedUnion("do", [
  VoiceReply.extend({ do: z.literal("voice") }), PlanReply.extend({ do: z.literal("plan") }), z.strictObject({ do: z.literal("line"), ...lineBase }),
  z.strictObject({ do: z.literal("reader"), language: Language, who: Reader }), z.strictObject({ do: z.literal("submit"), part: ReviewPart }),
]).refine((c) => c.do !== "line" || c.verdict === "right" || Boolean(c.suggested || c.note), "Say what should change.");

const Clip = z.strictObject({ file: z.string().regex(/^\/(?:voice|api\/corpus\/[a-z0-9-]{1,40})\/[a-z0-9-]{1,60}(?:\.mp3)?$/), sha256: z.string().regex(/^[0-9a-f]{64}$/) });
export const ReviewLine = z.strictObject({
  scriptId: id, language: Language, text: z.string(), means: z.string(), delivery: z.string(), /** Spoken in the full set, so it must be approved before that set is made. */ needed: z.boolean(), /** Already recorded in the pilot, so new words cost two more recordings. */ recorded: z.boolean(),
  listenFor: z.array(z.strictObject({ word: z.string(), why: z.string() })), doubts: z.array(z.strictObject({ what: z.string(), instead: z.string().optional() })),
});
/** All that the page receives. The pairs are already in the order to be heard, and nothing says what made a clip or a list of questions. */
export const ReviewSheet = z.strictObject({
  pairs: z.array(z.strictObject({ scriptId: id, language: Language, text: z.string(), first: Clip, second: Clip })),
  plans: z.array(z.strictObject({ person: id, details: z.array(z.string()), job: z.string(), A: z.array(z.string()), B: z.array(z.string()) })),
  lines: z.array(ReviewLine), review: OwnerReview.omit({ seed: true }),
});

export type Defect = z.infer<typeof Defect>;
export type ReviewMarks = z.infer<typeof ReviewMarks>;
export type OwnerReview = z.infer<typeof OwnerReview>;
export type ReviewChange = z.input<typeof ReviewChange>;
export type ReviewLine = z.infer<typeof ReviewLine>;
export type ReviewSheet = z.infer<typeof ReviewSheet>;
export type ReviewPart = z.infer<typeof ReviewPart>;
export type Reader = z.infer<typeof Reader>;
