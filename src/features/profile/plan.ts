import { z } from "zod";
import { inventsFigures } from "@/features/assist/placeholders";
import { writtenIn } from "@/features/languages/registry";
import { locateQuote } from "@/features/review/evidence";
import { plainText } from "@/lib/markup";
import { InterviewPlan } from "@/schemas";
import type { PlanRequest } from "@/schemas/profile";

/** What a planner may answer. A detail is named by its number, starting at 1. A requirement is named by its words, because a real model miscounted the list it had just written. */
const number = z.number().int().nullish();
const Question = z.object({ topic: InterviewPlan.shape.questions.element.shape.topic, question: z.string().transform(plainText).pipe(z.string().min(1).max(300)), detail: number, requirement: z.string().nullish().catch(null) });
const Answer = z.object({ requirements: z.array(z.unknown()).default([]), questions: z.array(z.unknown()) });

/** What no line or question of ours may be about. */
export const NEVER = /\b(?:married|marriage|pregnan\w*|religio\w*|caste|how old|your age|date of birth|political|health condition|disabilit\w*)\b/i;
/** Names in the middle of a sentence that nobody gave. Only Latin letters have capitals, so other scripts are checked by figures and by the person. */
export function inventsNames(text: string, known: string): boolean {
  const given = new Set(known.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []), fine = new Set(["i", "cv", "english", "hindi"]);
  return text.split(/(?<=[.!?:])\s+/).some((s) => (s.match(/[\p{L}\p{N}]+(?:['’]\p{L}+)?/gu) ?? []).slice(1).some((w) => { const plain = w.toLowerCase().split(/['’]/)[0]!; return /^\p{Lu}/u.test(w) && !given.has(plain) && !fine.has(plain); }));
}
const plainWords = (s: string) => (s.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).join(" ");
/** What is wrong with a question, or null. "fact" is a figure or a name that nobody gave. */
export const wrongWith = (text: string, i: Pick<PlanRequest, "language" | "details" | "job">): "topic" | "language" | "fact" | null =>
  NEVER.test(text) ? "topic" : !writtenIn(text, i.language) ? "language" : inventsFigures(text, knownTo(i)) || inventsNames(text, knownTo(i)) ? "fact" : null;
/** Everything a question may take a fact from. */
export const knownTo = (i: Pick<PlanRequest, "details" | "job">) => [...i.details.map((d) => d.text), i.job].join("\n");

/**
 * Turns a planner's answer into a plan, one item at a time. A requirement must stand in the job description word for word. A question
 * must point at a confirmed detail or such a requirement, and may not bring in a figure or a name of its own.
 */
export function checkPlan(raw: unknown, i: PlanRequest): InterviewPlan | null {
  const answer = Answer.safeParse(raw);
  if (!answer.success) return null;
  const requirements: InterviewPlan["requirements"] = [];
  for (const r of answer.data.requirements) {
    const at = typeof r === "string" && r.length <= 200 ? locateQuote(i.job, r) : null;
    if (at && at.quote.length >= 4 && requirements.length < 5 && !requirements.some((x) => x.text === at.quote)) requirements.push({ id: `job-${requirements.length + 1}`, text: at.quote });
  }
  const questions: InterviewPlan["questions"] = [];
  for (const one of answer.data.questions) {
    const q = Question.safeParse(one);
    if (!q.success || questions.length === 6) continue;
    const { topic, question: text, detail, requirement } = q.data, about = detail && i.details[detail - 1] ? detail - 1 : null, tests = (requirement && requirements.find((r) => plainWords(r.text) === plainWords(requirement))?.id) || null;
    if ((about === null && tests === null) || questions.some((x) => x.text === text) || wrongWith(text, i)) continue;
    questions.push({ topic, text, about, requirement: tests });
  }
  const first = questions.find((q) => q.topic === "ownership") ?? questions[0];
  const plan = first && InterviewPlan.safeParse({ language: i.language, opening: first.text, details: i.details, requirements, questions });
  return plan && plan.success ? plan.data : null;
}
