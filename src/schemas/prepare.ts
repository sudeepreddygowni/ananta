import { z } from "zod";
import { Judgement, Language, Said, Source, Speaker } from "./index";

/**
 * One conversation that somebody is getting ready for: what it is about, the lines they expect, their answers, and the card.
 * It is kept in this browser. Every text in it is theirs, a common line written by us, or later a line suggested by a model, and `from` says which.
 */
const Id = z.string().min(1).max(64);

export const PushKind = z.enum(["refuses", "delays", "doubts", "presses", "opens"]);
/** The heading whose common lines are shown. The person picks it, and it is never guessed. */
export const Topic = z.enum(["raise", "leaving", "more-work", "late", "other"]);

export const Situation = z.strictObject({
  who: Said(80, 2), want: Said(200, 3), /** What would be good for now. */ enough: Said(200).nullable(), /** What they hope the other person won't say. */ dread: Said(200).nullable(),
  facts: z.array(Said(160)).max(5), date: z.iso.date().nullable(), language: Language, topic: Topic,
});
export const Answer = z.strictObject({
  id: Id, at: z.iso.datetime(), text: Said(1200), input: z.enum(["voice", "text"]), /** They started from a suggestion. */ helped: z.boolean(),
  /** Copied from a whole conversation, because they asked for it. */ fromTalk: z.strictObject({ sessionId: Id, nodeId: Id }).nullable(),
  judgements: z.array(Judgement), /** none: not looked at yet. failed: tried, and the answer is safe. */ checked: z.enum(["none", "done", "failed"]), source: Source.nullable(),
});
export const HardLine = z.strictObject({
  id: Id, text: Said(200), kind: PushKind.nullable(), from: z.enum(["you", "suggested", "common", "conversation"]),
  /** Which common line it is, while its words are unchanged. */ common: Id.nullable(), /** What it says in English, for a common line in another language. */ means: Said(240).nullable(),
  /** Ticked to rehearse. */ on: z.boolean(), answers: z.array(Answer).max(30), chosen: Id.nullable(),
}).refine((l) => l.chosen === null || l.answers.some((a) => a.id === l.chosen), "The chosen answer is missing");
const Own = (max: number) => z.string().max(max);
export const Preparation = z.strictObject({
  format: z.literal("ananta.preparation"), version: z.literal(1), id: Id, createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
  example: Topic.nullable(), situation: Situation, speaker: Speaker, lines: z.array(HardLine).max(12),
  /** Empty means that they have not written it yet. */ card: z.strictObject({ opening: Own(600), leaveWith: Own(300), stuck: Own(300) }),
  /** An answer they were in the middle of. */ draft: z.strictObject({ lineId: Id, text: Own(1200) }).nullable(), sessionIds: z.array(Id).max(20),
});

/* Lines a model suggests for one situation. */
export const LinesRequest = Situation;
export const LinesResponse = z.object({ lines: z.array(z.object({ text: Said(160, 8), kind: PushKind })).min(2).max(5), source: Source });

export type LinesRequest = z.infer<typeof LinesRequest>;
export type LinesResponse = z.infer<typeof LinesResponse>;
export type PushKind = z.infer<typeof PushKind>;
export type Topic = z.infer<typeof Topic>;
export type Situation = z.infer<typeof Situation>;
export type Answer = z.infer<typeof Answer>;
export type HardLine = z.infer<typeof HardLine>;
export type Preparation = z.infer<typeof Preparation>;
