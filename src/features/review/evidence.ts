import type { Evidence, Judgement } from "@/schemas";

export const CLEAR = 0.8;
export const normalise = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

/** Finds a quote in the reply after normalising spaces and Unicode. Offsets refer to the normalised reply. */
export function locateQuote(reply: string, quote: string): { quote: string; start: number; end: number } | null {
  const q = normalise(quote);
  const start = q ? normalise(reply).indexOf(q) : -1;
  return start < 0 ? null : { quote: q, start, end: start + q.length };
}

/** A judgement exists only if its quote is really in the reply. */
export function toJudgement(j: { questionId: string; pYes: number; nodeId: string; reply: string; quote: string }): Judgement | null {
  const at = locateQuote(j.reply, j.quote);
  if (!at) return null;
  const probability = Math.max(j.pYes, 1 - j.pYes);
  const evidence: Evidence = { nodeId: j.nodeId, ...at };
  return {
    questionId: j.questionId, kind: "yes-no", answer: j.pYes >= 0.5 ? "yes" : "no",
    probability: Math.round(probability * 1000) / 1000, status: probability >= CLEAR ? "clear" : "unclear", evidence: [evidence],
  };
}
