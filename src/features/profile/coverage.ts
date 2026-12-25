import type { ConversationNode, InterviewPlan } from "@/schemas";

export type Covered = InterviewPlan["requirements"][number] & { shown: { nodeId: string; quote: string } | null };
/** For each thing the job asks for, the first reply on this path that clearly showed it. An unclear answer does not count. */
export const shownFor = (requirements: InterviewPlan["requirements"], said: ConversationNode[]): Covered[] => requirements.map((r) => {
  for (const n of said) { const j = n.judgements.find((x) => x.questionId === r.id); if (j && j.answer === "yes" && j.status !== "unclear") return { ...r, shown: { nodeId: n.id, quote: j.evidence[0]!.quote } }; }
  return { ...r, shown: null };
});
