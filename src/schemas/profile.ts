import { z } from "zod";
import { Difficulty, InterviewPlan, Language, Source, Detail } from "@/schemas";

/* Translation of one line, on request. */
export const TranslateRequest = z.object({
  text: z.string().trim().min(1).max(1300), from: Language, to: Language, /** Everyday for what people say. Formal for instructions and feedback. */ style: z.enum(["everyday", "formal"]),
  /** In Latin letters, for someone who understands the language and cannot read its script. */ latin: z.boolean(),
}).refine((r) => r.from !== r.to, "Two different languages are needed.");
export const TranslateResponse = z.object({ text: z.string().min(1).max(6000), source: Source });
/** Kept beside a conversation, never inside it. */
export const Translation = z.object({ format: z.literal("ananta.translation"), id: z.string().min(1).max(200), owner: z.string().min(1).max(80), createdAt: z.iso.datetime(), text: z.string().min(1), source: Source });

export type TranslateRequest = z.infer<typeof TranslateRequest>;
export type TranslateResponse = z.infer<typeof TranslateResponse>;
export type Translation = z.infer<typeof Translation>;

/* About the person: read from a document, said aloud or typed. Nothing is used until they confirm it. */
export const MAX_DETAILS = 24, MAX_JOB = 6000;
/** `confidence` and `page` come from the reader. Null when it did not say. */
export const Found = z.object({ kind: Detail.shape.kind, text: Detail.shape.text, confidence: z.number().min(0).max(1).nullable(), page: z.number().int().min(1).nullable() });
export const DocumentResponse = z.discriminatedUnion("status", [
  z.object({ status: z.literal("done"), details: z.array(Found).max(60), /** Some of the pages could not be read. */ partial: z.boolean(), source: Source }),
  z.object({ status: z.literal("waiting"), ticket: z.string().min(1).max(600), source: Source }),
]);
export const CollectRequest = z.object({ ticket: z.string().min(1).max(600) });
export const DescribeResponse = z.object({ heard: z.string().max(4000), details: z.array(Found).max(60), /** The words came back without being sorted into details. */ degraded: z.boolean(), source: Source });
export const PlanRequest = z.object({
  language: Language, characterId: z.string().min(1).max(80), difficulty: Difficulty, details: z.array(Detail).min(1).max(MAX_DETAILS),
  job: z.string().max(MAX_JOB).default("").transform((t) => t.trim()),
});
export const PlanResponse = z.object({ plan: InterviewPlan, source: Source });
/** What someone confirmed about themselves, so the next interview does not start from nothing. */
export const Profile = z.object({ format: z.literal("ananta.profile"), id: z.literal("profile"), createdAt: z.iso.datetime(), details: z.array(Detail).max(MAX_DETAILS), job: z.string().max(MAX_JOB) });

export type Found = z.infer<typeof Found>;
export type DocumentResponse = z.infer<typeof DocumentResponse>;
export type DescribeResponse = z.infer<typeof DescribeResponse>;
export type PlanRequest = z.infer<typeof PlanRequest>;
export type Profile = z.infer<typeof Profile>;
