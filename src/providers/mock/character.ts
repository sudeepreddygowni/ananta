import { hash } from "@/lib/rng";
import { hiddenLimits, MAX_MOVES, MAX_TURNS, maxTurnsOf, OPENING_LPA, TOPICS } from "@/features/simulation/engine/reducer";
import { modeOf } from "@/features/scenarios/data";
import type { ModelTurn, Reason } from "@/schemas";
import type { CharacterModel, RespondInput } from "../types";
import { isPlayable, sampledIn } from "@/features/languages/registry";
import { ProviderError } from "@/lib/http";
import { analyse, type Analysis } from "./analyse";
import { INTERVIEW, OFFER, type InterviewLines, type OfferLines } from "./lines";
import { clientReply, clientClose, clientTopics } from "./client";
import { COMMON, heardIn, isTalk, TALKS, type TalkId } from "./talks";

type Topic = keyof InterviewLines["ask"];
const nextOffer = (from: number) => Math.floor(from * 1.035 * 100) / 100;
/** A tougher character moves fewer times. */
const MOVES = { steady: MAX_MOVES, firm: MAX_MOVES, tough: MAX_MOVES - 1 };
/** Every figure the sample version can offer. There are few, because each one is said in a recording. */
export const sampleOffers = (): number[] => { const out: number[] = []; for (let at = OPENING_LPA, i = 0; i < MAX_MOVES; i++) out.push((at = nextOffer(at))); return out; };

/** Rule-based stand-in for the character model. Same input, same turn. */
export const mockCharacter: CharacterModel = {
  respond: async (i) => {
    const { language } = i.settings;
    const { scenarioId } = i.settings;
    if (!isPlayable(language) || !sampledIn(scenarioId).includes(language)) throw new ProviderError("unsupported_language");
    if (isTalk(scenarioId)) return talk(i, scenarioId, analyse(i.reply));
    return i.settings.scenarioId === "interview" ? interview(i, INTERVIEW[language], analyse(i.reply)) : offer(i, OFFER[language], analyse(i.reply));
  },
};

/** Picks a line not yet used on this path, starting from a point fixed by the seed and turn. */
function picker(i: RespondInput) {
  const used = i.history.map((h) => h.character).join("\n");
  const start = hash(`${i.settings.seed}|${i.state.turn}|${i.settings.characterId}`);
  return (...pools: string[][]) => {
    for (const pool of pools) for (let k = 0; k < pool.length; k++) {
      const line = pool[(start + k) % pool.length]!;
      if (!used.includes(line.split("{")[0]!.length > 12 ? line.split("{")[0]! : line)) return line;
    }
    return pools[0]![start % pools[0]!.length]!;
  };
}

/** The first of these lines that has not been said yet. Once all have been, the one said longest ago, so nobody hears a line twice running. */
function unsaid(i: RespondInput, lines: string[]): string {
  const last = (line: string) => i.history.findLastIndex((h) => h.character.endsWith(line));
  return lines.reduce((best, line) => (last(line) < last(best) ? line : best), lines[0]!);
}

const none: ModelTurn["proposal"] = { patienceDelta: 0, trustDelta: 0, topicsCovered: [], newFacts: [], offerLpa: null, reasonGiven: null, userDecision: "none", wantsToEnd: false };

function interview(i: RespondInput, L: InterviewLines, a: Analysis): ModelTurn {
  const pick = picker(i);
  const { state, settings } = i;
  const hard = modeOf(settings) === "challenge";
  const left = TOPICS.interview.filter((t) => !state.topicsCovered.includes(t)) as Topic[];
  const topic = left[0] ?? "reflection";
  const answered = !a.vague && {
    ownership: a.owns, action: a.words >= (a.owns ? 8 : 12), result: a.result, reflection: a.reflects || a.words >= 10,
  }[topic];

  /** In an interview about their own work, the question written for this topic that has not been asked yet. */
  const prepared = (t: Topic) => settings.plan?.questions.find((q) => q.topic === t && !i.history.some((h) => h.character.includes(q.text)))?.text;
  const loss = a.unclear ? 0 : settings.difficulty === "steady" ? -1 : settings.difficulty === "firm" ? (a.vague ? -2 : -1) : -2;
  const patienceDelta = answered ? 1 : loss;
  const proposal = {
    ...none, patienceDelta, trustDelta: answered ? (a.number ? 2 : 1) : a.vague ? -1 : 0, topicsCovered: answered ? [topic] : [],
    newFacts: answered && a.number ? [{ claim: `Gave a figure: ${a.number}`, quote: a.number }] : [],
  };

  if (answered && left.length === 1) return { dialogue: pick(L.completed), delivery: "warm", followUpIntent: "close", proposal: { ...proposal, wantsToEnd: true } };
  if (state.patience + patienceDelta <= 0) return { dialogue: pick(L.early), delivery: "firm", followUpIntent: "close", proposal: { ...proposal, wantsToEnd: true } };
  if (state.turn + 1 >= MAX_TURNS) return { dialogue: pick(L.limit), delivery: "neutral", followUpIntent: "close", proposal: { ...proposal, wantsToEnd: true } };

  // Asking what a question means is a fair thing to do, so it costs nothing.
  if (a.unclear && !answered) return { dialogue: L.clarify[topic], delivery: "warm", followUpIntent: "clarify", proposal: none };
  if (answered) {
    return { dialogue: `${pick(L.ack[topic])} ${prepared(left[1]!) ?? (hard ? pick(L.hard[left[1]!]) : pick(L.ask[left[1]!]))}`, delivery: a.number ? "curious" : "warm", followUpIntent: "probe", proposal };
  }
  return { dialogue: pick(L.push[topic], L.stall, L.ask[topic], ...TOPICS.interview.map((t) => L.push[t as Topic])), delivery: a.vague ? "firm" : "curious", followUpIntent: "challenge", proposal };
}

/** Every scenario after the first two. The lines are data (talks.ts); these rules are the same for all of them. */
function talk(i: RespondInput, id: TalkId, a: Analysis): ModelTurn {
  const pick = picker(i), { state, settings } = i, T = TALKS[id], all = TOPICS[id], of = (t: string) => T.topics[all.indexOf(t)]!;
  const open = all.filter(t => !state.topicsCovered.includes(t));
  const covered = a.unclear || a.hostile ? [] : id === "scope"
    ? clientTopics(i.reply).filter(t => open.includes(t))
    : heardIn(id, i.reply, open, all, modeOf(settings) === "challenge" ? 12 : 3);
  const left = open.filter(t => !covered.includes(t));
  const patienceDelta = covered.length ? 1 : a.unclear ? 0 : a.hostile || settings.difficulty === "tough" ? -2 : settings.difficulty === "firm" && a.vague ? -2 : -1;
  const proposal = { ...none, patienceDelta, trustDelta: covered.length ? 1 : a.hostile ? -2 : a.vague ? -1 : 0, topicsCovered: covered, newFacts: covered.length && a.number ? [{ claim: `Gave a figure: ${a.number}`, quote: a.number }] : [] };
  const close = (dialogue: string, delivery: ModelTurn["delivery"]): ModelTurn => ({ dialogue, delivery, followUpIntent: "close", proposal: { ...proposal, wantsToEnd: true } });
  if (!left.length) return close(id === "scope" ? clientClose : T.done, "warm");
  if (state.patience + patienceDelta <= 0) return close(COMMON.early, "firm");
  if (state.turn + 1 >= maxTurnsOf(id)) return close(COMMON.limit, "neutral");
  if (id === "scope" && !a.hostile) {
    const dialogue = clientReply(i);
    return { dialogue, delivery: "curious", followUpIntent: a.unclear ? "clarify" : "probe", proposal: a.unclear ? none : proposal };
  }
  const { ask, push } = of(left[0]!), next = unsaid(i, ask ? [ask, push] : [push]);
  if (covered.length) return { dialogue: T.acks ? `${pick(COMMON.ack)} ${next}` : next, delivery: a.number ? "curious" : "warm", followUpIntent: "probe", proposal };
  if (a.unclear) return { dialogue: `${COMMON.clarify} ${push}`, delivery: "warm", followUpIntent: "clarify", proposal: none };
  return { dialogue: unsaid(i, [push, COMMON.stall, ...left.slice(1).map((t) => of(t).push)]), delivery: a.vague ? "firm" : "curious", followUpIntent: "challenge", proposal };
}

function offer(i: RespondInput, L: OfferLines, a: Analysis): ModelTurn {
  const pick = picker(i);
  const { state, settings } = i;
  const { currentLpa, movesUsed } = state.offer!;
  const say = (line: string, lpa = currentLpa) => line.replace("{o}", String(lpa));
  const make = (dialogue: string, delivery: ModelTurn["delivery"], followUpIntent: ModelTurn["followUpIntent"], p: Partial<ModelTurn["proposal"]> = {}): ModelTurn =>
    ({ dialogue, delivery, followUpIntent, proposal: { ...none, topicsCovered: covered(a), ...p } });

  if (a.decision === "accepted") return make(say(pick(L.accepted)), "warm", "close", { trustDelta: 1, userDecision: "accepted", wantsToEnd: true });
  if (a.decision === "declined") return make(say(pick(L.declined)), "neutral", "close", { userDecision: "declined", wantsToEnd: true });

  const spent = new Set(i.history.flatMap((h) => (h.user ? analyse(h.user).reasons : [])));
  const fresh = a.reasons.find((r) => !spent.has(r)) as Exclude<Reason, "none"> | undefined;
  const ceiling = hiddenLimits("offer", settings.seed)!.ceilingLpa;
  const target = nextOffer(currentLpa);
  const canMove = fresh && movesUsed < MOVES[settings.difficulty] && target <= ceiling;

  const asksForMore = a.money !== null || /\b(?:more|higher|increase|better|raise)\b|ज़्यादा|बढ़ा|ఎక్కువ|పెంచ/i.test(i.reply);
  const patienceDelta = a.hostile ? -2 : fresh ? 1 : a.terms || a.time || a.unclear ? 0 : settings.difficulty === "tough" ? -2 : -1;
  const reached = state.turn + 1 >= MAX_TURNS;
  const mood = { patienceDelta, trustDelta: a.hostile ? -2 : fresh ? 1 : 0, reasonGiven: a.reason };

  if (state.patience + patienceDelta <= 0) return make(say(pick(L.early)), "firm", "close", { ...mood, wantsToEnd: true });
  if (reached) return make(say(pick(L.limit)), "neutral", "close", { ...mood, wantsToEnd: true });
  if (a.hostile) return make(say(pick(L.hostile, L.probe)), "firm", "hold", mood);
  if (a.unclear && !fresh) return make(say(L.clarify), "warm", "clarify", mood);
  if (canMove) return make(`${L.because[fresh][0]} ${say(pick(L.raise), target)}`, "warm", "concede", { ...mood, offerLpa: target, reasonGiven: fresh });
  if (fresh) return make(say(pick(L.full, L.probe)), "hesitant", "hold", mood);
  if (a.reasons.length) return make(say(pick(L.same, L.full, L.probe)), "firm", "hold", mood);
  if (a.terms) return make(say(pick(L.terms, L.probe)), "warm", "clarify", mood);
  if (a.time) return make(say(pick(L.time, L.probe)), "warm", "clarify", mood);
  return make(say(pick(...(modeOf(settings) === "challenge" ? [L.hard] : []), asksForMore ? L.noReason : L.probe, L.probe, L.noReason)), asksForMore ? "hesitant" : "curious", asksForMore ? "hold" : "probe", mood);
}

const covered = (a: Analysis) => [a.money && "salary", a.reasons.length && "reason", a.terms && "terms", a.time && "timeline"].filter((t): t is string => typeof t === "string");
