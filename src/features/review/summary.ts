import type { Question } from "@/features/scenarios/data";
import type { ConversationNode, Difficulty } from "@/schemas";

export type Point = { question: Question; yes: number; of: number; nodeId: string; quote: string };
export type Next = { kind: "retry"; nodeId: string; questionId: string } | { kind: "harder" } | { kind: "other" };
export type Summary = { strengths: Point[]; improve: Point[]; unclear: number; /** Replies without feedback yet. */ waiting: number; next: Next | null };

/** Counts the answers already given to the yes or no questions. It adds no opinion, and there is no overall score. */
export function summarisePath(replies: ConversationNode[], questions: Question[], difficulty: Difficulty): Summary {
  const strengths: Point[] = [], improve: Point[] = [];
  let unclear = 0;
  for (const question of questions) {
    const seen = replies.flatMap((n) => n.judgements.filter((j) => j.questionId === question.id).map((j) => ({ n, j })));
    unclear += seen.filter((x) => x.j.status === "unclear").length;
    const clear = seen.filter((x) => x.j.status === "clear"), good = clear.filter((x) => x.j.answer === "yes"), missing = clear.filter((x) => x.j.answer === "no");
    const point = ({ n, j }: (typeof seen)[number]): Point => ({ question, yes: good.length, of: clear.length, nodeId: n.id, quote: j.evidence[0]!.quote });
    if (good.length && !missing.length) strengths.push(point(good.at(-1)!));
    if (missing.length) improve.push(point(missing[0]!));
  }
  const rate = (p: Point) => p.yes / p.of;
  strengths.sort((a, b) => b.of - a.of);
  improve.sort((a, b) => rate(a) - rate(b) || b.of - a.of);
  const worst = improve[0], waiting = replies.filter((n) => !n.judgements.length).length;
  return {
    strengths: strengths.slice(0, 3), improve: improve.slice(0, 2), unclear, waiting,
    next: worst ? { kind: "retry", nodeId: worst.nodeId, questionId: worst.question.id } : strengths.length ? { kind: difficulty === "tough" ? "other" : "harder" } : null,
  };
}
