import { checkPlan } from "@/features/profile/plan";
import { ProviderError } from "@/lib/http";
import type { Found } from "@/schemas/profile";
import type { Describer, DocumentReader, InterviewPlanner } from "../types";

/** An invented person. The sample cannot read or listen, so it shows this instead and says so. */
const EXAMPLE: Found[] = [
  { kind: "role", text: "Support engineer, Chandpur Telecom", confidence: 0.96, page: 1 }, { kind: "project", text: "Complaints dashboard for the night shift", confidence: 0.91, page: 1 },
  { kind: "result", text: "Cut the weekly report from 6 hours to 20 minutes", confidence: 0.58, page: 1 }, { kind: "skill", text: "SQL and spreadsheets", confidence: 0.93, page: 2 },
  { kind: "skill", text: "Explaining numbers to people who are not analysts", confidence: 0.88, page: 2 }, { kind: "education", text: "BSc Statistics", confidence: 0.97, page: 2 },
];
export const mockReader: DocumentReader = { read: async ({ pages }) => ({ status: "done", details: EXAMPLE.map((d) => ({ ...d, page: Math.min(d.page!, pages) })), partial: false }), collect: async () => { throw new ProviderError("bad_input", "no"); } };
export const mockDescriber: Describer = {
  describe: async () => ({
    heard: "I was a support engineer at Chandpur Telecom. I built a complaints dashboard for the night shift, and the weekly report went from 6 hours to 20 minutes.", degraded: false,
    details: EXAMPLE.filter((d) => d.kind === "role" || d.kind === "project" || d.kind === "result").map((d) => ({ ...d, confidence: null, page: null })),
  }),
};

/** Lines of a job description that say what somebody must do or know. */
const ASKS = /\b(?:need|will|must|should|able to|can|experience|skills?|knowledge|familiar|comfortable|understand\w*|responsible)\b/i;
const withoutEnd = (l: string) => { let end = l.length; while (end && /[\s.;]/.test(l[end - 1]!)) end--; return l.slice(0, end); };
export const askedFor = (job: string): string[] => job.split(/\n+|(?<=[.;])\s+/).map((l) => withoutEnd(l).replace(/^[\s•*·–-]+/, "")).filter((l) => l.length >= 12 && l.length <= 200 && ASKS.test(l)).slice(0, 5);

/** Fixed questions around the person's own words. No model wrote them. They exist in English only. */
export const mockPlanner: InterviewPlanner = {
  plan: async (i) => {
    if (i.language !== "en-IN") throw new ProviderError("unsupported_language", "no");
    const pick = (...kinds: string[]) => { for (const k of kinds) { const n = i.details.findIndex((d) => d.kind === k); if (n >= 0) return n; } return 0; };
    const work = pick("project", "role", "result"), role = pick("role", "project"), result = pick("result", "project", "role"), about = (n: number) => `“${i.details[n]!.text}”`, requirements = askedFor(i.job);
    const plan = checkPlan({ requirements, questions: [
      { topic: "ownership", question: `You've noted ${about(role)}. Which part of that work was yours?`, detail: role + 1 },
      { topic: "action", question: `Take ${about(work)}. What did you do first, and why?`, detail: work + 1 },
      { topic: "result", question: `Tell me more about ${about(result)}. What was different afterwards, and how do you know?`, detail: result + 1 },
      ...(requirements[0] ? [{ topic: "result", question: "This job has its own demands. Which of them have you already met, and what came of it?", requirement: requirements[0] }] : []),
      { topic: "reflection", question: `Looking back at ${about(work)}, what would you do differently?`, detail: work + 1 },
    ] }, i);
    if (!plan) throw new ProviderError("model_invalid", "no");
    return plan;
  },
};
