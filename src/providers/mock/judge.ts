import { toJudgement } from "@/features/review/evidence";
import type { Judgement } from "@/schemas";
import type { Judge } from "../types";
import { analyse, quoteFor } from "./analyse";

/** Rule-based stand-in for the judge. Probabilities are fixed constants, not model confidence. */
export const mockJudge: Judge = {
  assess: async ({ settings, nodeId, previousLine, reply }) => {
    const a = analyse(reply);
    const make = (questionId: string, pYes: number, quote: string) => toJudgement({ questionId, pYes, nodeId, reply, quote });
    const list = settings.scenarioId === "interview"
      ? [
          make("own", a.owns ? 0.93 : a.team ? 0.1 : 0.58, a.owns ? quoteFor(reply, "own") : a.team ? quoteFor(reply, "team") : reply),
          make("specific", a.number ? 0.95 : a.words >= 14 ? 0.36 : 0.1, a.number ? quoteFor(reply, "number") : reply),
          make("direct", a.vague ? 0.14 : overlaps(previousLine, reply) ? 0.86 : 0.67, reply),
        ]
      : [
          make("figure", a.money ? 0.95 : 0.07, a.money ? quoteFor(reply, "money") : reply),
          make("reason", a.reasons.length ? 0.9 : a.words >= 12 ? 0.3 : 0.09, a.reasons.length ? quoteFor(reply, "reason") : reply),
          make("open", a.hostile || a.decision === "declined" ? 0.08 : a.asks || a.decision === "accepted" ? 0.91 : 0.64, reply),
        ];
    return list.filter((j): j is Judgement => j !== null);
  },
};

const long = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{M}]{5,}/gu) ?? []);
const overlaps = (a: string, b: string) => { const x = long(a); return [...long(b)].some((w) => x.has(w)); };
