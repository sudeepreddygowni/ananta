import type { Question } from "@/features/scenarios/data";
import type { ConversationNode, Difficulty } from "@/schemas";

export type Point = { question: Question; yes: number; no: number; unclear: number; /** Every reply that was judged. */ of: number; nodeId: string; quote: string };
export type Next = { kind: "retry"; nodeId: string; questionId: string } | { kind: "carry-on" } | { kind: "harder" } | { kind: "other" };
export type Summary = { strengths: Point[]; improve: Point[]; unclear: number; /** Replies without feedback yet. */ waiting: number; next: Next | null };

/** The count as an answer to the question above it. Something that was missing never reads as a yes. */
export function counted({ yes, no, unclear, of }: Pick<Point, "yes" | "no" | "unclear" | "of">): string {
  const doubt = unclear ? ` ${unclear} ${unclear === 1 ? "was" : "were"} unclear.` : "";
  if (of === 1) return no ? "Not in your only reply so far." : "Yes, in your only reply so far.";
  if (no) return no < of ? `Not in ${no} of ${of} replies.${doubt}` : of === 2 ? "Not in either reply." : `Not in any of ${of} replies.`;
  return yes < of ? `Yes, in ${yes} of ${of} replies.${doubt}` : of === 2 ? "Yes, in both replies." : `Yes, in all ${of} replies.`;
}

/** Counts the answers already given to the yes or no questions. It adds no opinion, and there is no overall score. */
export function summarisePath(replies: ConversationNode[], questions: Question[], difficulty: Difficulty, /** Topics still open, when the conversation is not over. */ open = 0): Summary {
  const strengths: Point[] = [], improve: Point[] = [];
  let unclear = 0;
  for (const question of questions) {
    const seen = replies.flatMap((n) => n.judgements.filter((j) => j.questionId === question.id).map((j) => ({ n, j })));
    unclear += seen.filter((x) => x.j.status === "unclear").length;
    const clear = seen.filter((x) => x.j.status === "clear"), good = clear.filter((x) => x.j.answer === "yes"), missing = clear.filter((x) => x.j.answer === "no");
    const point = ({ n, j }: (typeof seen)[number]): Point => ({ question, yes: good.length, no: missing.length, unclear: seen.length - clear.length, of: seen.length, nodeId: n.id, quote: j.evidence[0]!.quote });
    if (good.length && !missing.length) strengths.push(point(good.at(-1)!));
    if (missing.length) improve.push(point(missing[0]!));
  }
  const rate = (p: Point) => p.yes / (p.yes + p.no);
  strengths.sort((a, b) => b.yes - a.yes);
  improve.sort((a, b) => rate(a) - rate(b) || b.no - a.no);
  const worst = improve[0], waiting = replies.filter((n) => !n.judgements.length).length;
  return {
    strengths: strengths.slice(0, 3), improve: improve.slice(0, 2), unclear, waiting,
    next: worst ? { kind: "retry", nodeId: worst.nodeId, questionId: worst.question.id } : strengths.length ? { kind: open ? "carry-on" : difficulty === "tough" ? "other" : "harder" } : null,
  };
}
