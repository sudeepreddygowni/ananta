import { toJudgement } from "@/features/review/evidence";
import type { Judgement } from "@/schemas";
import type { Judge } from "../types";
import { SCENARIOS } from "@/features/scenarios/data";
import { TOPICS } from "@/features/simulation/engine/reducer";
import { analyse, quoteFor, sentences } from "./analyse";
import { heardIn, isTalk } from "./talks";

/** Rule-based stand-in for the judge. Probabilities are fixed constants, not model confidence. */
export const mockJudge: Judge = {
  assess: async ({ settings, nodeId, previousLine, reply }) => {
    const own = settings.scenarioId === "own";
    if (own && (settings.inputLanguage ?? settings.language) !== "en-IN") return []; // these rules read English only, so they say nothing about the rest
    const a = analyse(reply), longest = [...sentences(reply)].sort((x, y) => count(y) - count(x))[0] ?? reply;
    const direct = a.vague ? 0.14 : overlaps(previousLine, reply) || (settings.scenarioId === "offer" && (a.money || a.reasons.length || a.terms || a.time || a.decision !== "none")) ? 0.86 : 0.67;
    const make = (questionId: string, pYes: number, quote: string) => toJudgement({ questionId, pYes, nodeId, reply, quote });
    const clear = () => make("clear", count(longest) > 28 ? 0.12 : count(longest) > 22 ? 0.45 : 0.88, count(longest) > 22 ? longest : reply);
    if (own || isTalk(settings.scenarioId)) {
      const id = settings.scenarioId, about = isTalk(id) ? heardIn(id, reply, TOPICS[id], TOPICS[id], 1).length > 0 : !a.vague && overlaps(previousLine, reply), find = (r: RegExp) => sentences(reply).find((s) => r.test(s));
      const by = (id: string, r: RegExp) => { const s = find(r); return make(id, s ? 0.88 : a.words >= 14 ? 0.3 : 0.1, s ?? reply); };
      const answers: Record<string, () => Judgement | null> = {
        direct: () => make("direct", about ? 0.84 : a.vague ? 0.14 : 0.5, reply), clear, polite: () => make("polite", a.hostile ? 0.06 : 0.9, reply),
        example: () => by("example", /\d|\b(?:for example|for instance|such as|one (?:day|evening|time)|when (?:i|we|our|my)|i (?:built|made|tested|read|visited|teach|cook)|first year|second year)\b/i),
        why: () => by("why", /\b(?:because|since|so that|the reason|which is why|as a result|so i|so we)\b/i),
        heard: () => by("heard", /\b(?:you (?:want|waited|said|need|mentioned|sent)|i understand|i see|sorry|sounds|makes sense|that must|you're right|thank)\b/i),
        ask: () => (own ? make("ask", a.asks ? 0.95 : 0.05, find(/\?/) ?? reply) : by("ask", /\?/)), // a question mark is there or it isn't
        terms: () => by("terms", /\d|₹|\b(?:weeks?|months?|days?|hours?|lakh|cost|price|if (?:we|you))\b/i),
      };
      return SCENARIOS[settings.scenarioId].questions.map((q) => answers[q.id]!()).filter((j): j is Judgement => j !== null);
    }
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
    for (const { id, text } of settings.plan?.requirements ?? []) {
      const asked = long(text), need = asked.size > 2 ? 2 : 1, hit = sentences(reply).find((s) => [...long(s)].filter((w) => asked.has(w)).length >= need);
      list.push(make(id, hit ? 0.86 : 0.12, hit ?? reply));
    }
    return list.filter((j): j is Judgement => j !== null);
  },
};

const count = (s: string) => s.split(/\s+/).filter(Boolean).length;
const long = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{M}]{5,}/gu) ?? []);
const overlaps = (a: string, b: string) => { const x = long(a); return [...long(b)].some((w) => x.has(w)); };
