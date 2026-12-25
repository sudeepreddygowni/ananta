import { toJudgement } from "@/features/review/evidence";
import type { Judgement } from "@/schemas";
import type { Judge } from "../types";
import { analyse, quoteFor, sentences } from "./analyse";

/** Rule-based stand-in for the judge. Probabilities are fixed constants, not model confidence. */
export const mockJudge: Judge = {
  assess: async ({ settings, nodeId, previousLine, reply }) => {
    const a = analyse(reply), longest = [...sentences(reply)].sort((x, y) => count(y) - count(x))[0] ?? reply;
    const direct = a.vague ? 0.14 : overlaps(previousLine, reply) || (settings.scenarioId === "offer" && (a.money || a.reasons.length || a.terms || a.time || a.decision !== "none")) ? 0.86 : 0.67;
    const make = (questionId: string, pYes: number, quote: string) => toJudgement({ questionId, pYes, nodeId, reply, quote });
    const clear = () => make("clear", count(longest) > 28 ? 0.12 : count(longest) > 22 ? 0.45 : 0.88, count(longest) > 22 ? longest : reply);
    const list = settings.scenarioId === "interview"
      ? [
          make("own", a.owns ? 0.93 : a.team ? 0.1 : 0.58, a.owns ? quoteFor(reply, "own") : a.team ? quoteFor(reply, "team") : reply),
          make("specific", a.number ? 0.95 : a.words >= 14 ? 0.36 : 0.1, a.number ? quoteFor(reply, "number") : reply),
          make("direct", direct, reply),
          clear(),
          make("polite", a.hostile ? 0.06 : 0.9, reply),
        ]
      : [
          make("figure", a.money ? 0.95 : 0.07, a.money ? quoteFor(reply, "money") : reply),
          make("reason", a.reasons.length ? 0.9 : a.words >= 12 ? 0.3 : 0.09, a.reasons.length ? quoteFor(reply, "reason") : reply),
          make("open", a.hostile || a.decision === "declined" ? 0.08 : a.asks || a.decision === "accepted" ? 0.91 : 0.64, reply),
          make("direct", direct, reply),
          clear(),
        ];
    return list.filter((j): j is Judgement => j !== null);
  },
};

const count = (s: string) => s.split(/\s+/).filter(Boolean).length;
const long = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{M}]{5,}/gu) ?? []);
const overlaps = (a: string, b: string) => { const x = long(a); return [...long(b)].some((w) => x.has(w)); };
