import { z } from "zod";
import { Said, Source } from "./index";

/**
 * One instruction that two people went through together: what was said, what came back, and what differs.
 * It is kept in this browser. It names nobody, scores nobody and holds no sound.
 */
const Id = z.string().regex(/^[\w-]{1,64}$/);
export const /** What a person may write or say, in characters. */ MAX_WORDS = 200, /** A translation or an answer can run longer. */ MAX_TEXT = 400, MAX_FACTS = 8, MAX_ROUNDS = 3;

export const CheckLanguage = z.enum(["en-IN", "hi-IN", "te-IN"]);
export const FactKind = z.enum(["quantity", "item", "size", "place", "time", "dont", /** What has to be true first, or what it depends on. */ "condition", /** Words that no other part covers. Only the comparison makes this one. */ "words"]);
/** One part of a sentence that can be compared. Both texts are copied from the sentence, never written anew. */
export const Fact = z.strictObject({ id: Id, kind: FactKind, quote: z.string().min(1).max(120), /** What it is about: the thing counted, or what not to do. */ about: z.string().min(1).max(80).nullable() });
export const Side = z.strictObject({ language: CheckLanguage, text: Said(MAX_TEXT), input: z.enum(["voice", "text", "sample", "translation"]), facts: z.array(Fact).max(MAX_FACTS), source: Source });

export const Verdict = z.enum(["same", "different", "missing", "unsure"]);
/** Why a part is still open. It describes the words, never the person. */
export const Why = z.enum(["two", "rough", "nounit", "unit", "noday", "after", "vague", "nonumber", "either", "extra", "loose", "extrano", "condition", "help", "score", "nothing"]);
export const Party = z.enum(["speaker", "listener"]);
export const Line = z.strictObject({
  id: Id, said: Fact.nullable(), heard: Fact.nullable(), verdict: Verdict, why: Why.nullable(), round: z.number().int().min(1).max(MAX_ROUNDS),
  /** Who said that two different words mean the same. Both have to. */ meant: z.array(Party).max(2), /** It was open before, and a later answer settled it. */ cleared: z.boolean(),
});
export const Step = z.enum(["confirm", "translate", "handover", "listen", "answer", "own", "result", "agreed", "open", "stopped"]);
export const Check = z.strictObject({
  format: z.literal("ananta.check"), version: z.literal(1), engine: z.literal(2).optional(), id: Id, createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
  /** The example it came from, and which prepared answer it uses. Null for people's own words. */ sample: z.strictObject({ id: z.enum(["garment", "kitchen"]), path: z.enum(["match", "number", "open"]) }).nullable(),
  speaker: CheckLanguage, listener: CheckLanguage, step: Step, /** Where to go back to after stopping. */ from: Step.nullable(), said: Side, message: Side.nullable(),
  /** Parts whose translation only a probability vouches for. Both people have to look at them. */ likely: z.array(Id).max(MAX_FACTS + 1),
  /** What they are saying back, before they confirmed the words. */ draft: Side.nullable(), heard: z.array(Side).max(MAX_ROUNDS), lines: z.array(Line).max(24), /** The parts asked about in this round. Null in the first. */ asked: z.array(Id).max(24).nullable(),
  round: z.number().int().min(1).max(MAX_ROUNDS), agreed: z.strictObject({ speaker: z.boolean(), listener: z.boolean() }),
}).refine((c) => c.step !== "agreed" || (c.agreed.speaker && c.agreed.listener && c.lines.length > 0 && c.lines.every((l) => l.verdict === "same")), "Nothing is confirmed while a part is open");

/* What the browser asks the server. No request carries the other person's facts, so no answer can be pulled towards them. */
const Text = Said(MAX_TEXT);
export const HearQuery = z.strictObject({ language: CheckLanguage });
export const HearResponse = z.object({ text: z.string(), languageCode: z.string().nullable(), durationSec: z.number(), source: Source });
export const FactsRequest = z.strictObject({ text: Text, language: CheckLanguage });
export const FactsResponse = z.object({ facts: z.array(Fact).max(MAX_FACTS), dropped: z.number().int().min(0), source: Source });
const Phrase = z.strictObject({ text: Said(120), language: CheckLanguage });
export const MatchRequest = z.strictObject({ pairs: z.array(z.strictObject({ id: Id, a: Phrase, b: Phrase })).min(1).max(MAX_FACTS) });
export const MatchResponse = z.object({ answers: z.array(z.object({ id: Id, probability: z.number().min(0).max(1) })), source: Source });

export type CheckLanguage = z.infer<typeof CheckLanguage>;
export type FactKind = z.infer<typeof FactKind>;
export type Fact = z.infer<typeof Fact>;
export type Side = z.infer<typeof Side>;
export type Verdict = z.infer<typeof Verdict>;
export type Why = z.infer<typeof Why>;
export type Party = z.infer<typeof Party>;
export type Line = z.infer<typeof Line>;
export type Step = z.infer<typeof Step>;
export type Check = z.infer<typeof Check>;
export type FactsRequest = z.infer<typeof FactsRequest>;
export type MatchRequest = z.infer<typeof MatchRequest>;
