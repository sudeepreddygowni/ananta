import { newId } from "@/features/simulation/session";
import { MAX_ROUNDS, type Check, type CheckLanguage, type Fact, type Line, type Party, type Side, type Step } from "@/schemas/check";
import { compare, phrases, REST, restOf } from "./compare";
import { blockers, readSide } from "./facts";
import { clean, numbersIn } from "./numbers";

/**
 * What can happen to one check. Pure: nothing here asks a server, and nothing outside can write a verdict.
 * An action that isn't allowed now changes nothing, so no order of taps leads to a confirmation while a part is open.
 */
type Scores = Readonly<Record<string, number>>;
export type Action =
  | { do: "restate"; said: Side; sample: Check["sample"] } // the instruction itself was put right, so everything after it starts over
  | { do: "approve" } // the speaker says the parts are right
  | { do: "translated"; message: Side; scores?: Scores }
  | { do: "ready" } | { do: "putAway" } | { do: "hearAgain" }
  | { do: "answer"; side: Side } | { do: "redo" } | { do: "ownWords"; /** The same words, with the parts found in them. */ side?: Side; scores?: Scores } | { do: "notSure" }
  | { do: "clarify" } | { do: "sameMeaning"; id: string; who: Party } | { do: "fixAnswer" }
  | { do: "agree"; who: Party } | { do: "disagree" } | { do: "leaveOpen" } | { do: "stop" } | { do: "goBack" };

export const isOpen = (l: Pick<Line, "verdict">) => l.verdict !== "same";
export const openLines = (c: Check) => c.lines.filter(isOpen);
/** In the order they were said. Anything that wasn't in the instruction comes last. */
export const asSaid = <T,>(text: string, list: readonly T[], quote: (x: T) => string | undefined): T[] => { const at = (x: T) => { const q = quote(x), i = q === undefined ? -1 : text.indexOf(q); return i < 0 ? text.length : i; }; return [...list].sort((a, b) => at(a) - at(b)); };
export const lastRound = (c: Check) => c.round >= MAX_ROUNDS;
/** The words as they are kept and compared: one spelling, so that a part can always be found in them again. */
export const sideOf = (language: CheckLanguage, text: string, input: Side["input"], facts: Fact[], source: Side["source"]): Side => ({ language, text: clean(text), input, facts, source });

export function newCheck(said: Side, listener: CheckLanguage, sample: Check["sample"], now = new Date(), id = newId()): Check {
  const at = now.toISOString();
  return { format: "ananta.check", version: 1, engine: 2, id, createdAt: at, updatedAt: at, sample, speaker: said.language, listener, step: "confirm", from: null, said, message: null, likely: [], draft: null, heard: [], lines: [], asked: null, round: 1, agreed: { speaker: false, listener: false } };
}
export const canApprove = (said: Side) => blockers(readSide(said)).length === 0;

/** Whether the translation kept every part. Each part of the message then carries the name of the part it came from. */
export function link(said: Side, message: Side, scores: Scores = {}): { ok: true; message: Side; likely: string[] } | { ok: false; lines: ReturnType<typeof compare> } {
  const lines = compare(said, message, { scores }), likely = lines.filter((l) => l.why === "score" && (scores[l.id] !== undefined || l.id === REST)).map((l) => l.id);
  if (lines.some((l) => isOpen(l) && !likely.includes(l.id)) || !said.facts.length) return { ok: false, lines };
  // Words that no part covers can only be looked at by people, so they are carried along and stay open.
  const facts = lines.filter((l) => l.id !== REST).flatMap((l) => { const own = message.facts.find((f) => f.id === l.heard?.id); return own ? [{ ...own, id: l.id }] : []; });
  return facts.length === said.facts.length ? { ok: true, message: { ...message, facts }, likely } : { ok: false, lines };
}

const fresh = { speaker: false, listener: false }, rank = ["different", "missing", "unsure", "same"];
/** Puts a new answer beside the message. A later answer settles only the parts that were asked about, but it can open any part again. */
function weigh(c: Check, side: Side, scores: Scores): Line[] {
  const now = compare(c.message!, side, { asked: c.asked, scores }).map((l) => ({ ...l, said: l.id === REST ? restOf(c.said) : (c.said.facts.find((f) => f.id === l.id) ?? null) })), before = c.lines;
  // Nothing could vouch for the translation of these words, so both people see them once, also when they came back unchanged.
  if (c.likely.includes(REST) && !c.asked && !now.some((l) => l.id === REST)) now.push({ id: REST, said: restOf(c.said), heard: restOf(side), verdict: "unsure", why: "score" });
  const full = (l: (typeof now)[number], old?: Line): Line => {
    // A probability stood in for the translation of this part, so both people look at it.
    const held = l.verdict === "same" && c.likely.includes(l.id) && !(old?.meant.length === 2) ? { verdict: "unsure" as const, why: "score" as const } : {}, line = { ...l, ...held, round: c.round, meant: [], cleared: false };
    return { ...line, cleared: !isOpen(line) && !!old && (old.cleared || isOpen(old)) };
  };
  // An edit replaces the previous response. In a follow-up, only an explicit
  // exclusive restatement of the full task can withdraw prior additions.
  const additions = before.filter(l => !l.said && isOpen(l));
  const exclusive = /^(?:only |सिर्फ़? |केवल |కేవలం )/iu.test(side.text) || /(?: మాత్రమే| ही)[.।!]?$/u.test(side.text);
  const replaced = additions.length > 0 && (exclusive || !c.asked)
    && compare(c.message!, side).every(l => !isOpen(l)) && !c.likely.length;
  const retained = replaced ? [] : additions.filter(l => !now.some(n => !n.said && n.heard?.kind === l.heard?.kind && n.heard?.quote === l.heard?.quote));
  const parts = !c.asked || !before.length ? [...retained, ...now.map((l) => full(l))] : [
    ...retained,
    ...before.filter((l) => l.said).map((old) => { const l = now.find((x) => x.id === old.id); return l && (c.asked!.includes(old.id) || (l.verdict !== "missing" && isOpen(l))) ? full(l, old) : old; }),
    ...now.filter((l) => !l.said || (isOpen(l) && !before.some((x) => x.id === l.id))).map((l) => full(l)),
  ];
  return parts.map((l, i) => (l.said ? l : { ...l, id: `x${i + 1}` })).sort((a, b) => rank.indexOf(a.verdict) - rank.indexOf(b.verdict));
}
/** What a probability may be asked about before an answer is weighed. */
export const unclearWords = (c: Check, answer = c.draft) => (c.message && answer ? phrases(compare(c.message, answer, { asked: c.asked })) : []);

export function act(c: Check, a: Action): Check {
  const at = (step: Step, more: Partial<Check> = {}): Check => ({ ...c, step, ...more }), on = (...s: Step[]) => s.includes(c.step), who = (x: Party) => ({ ...c.agreed, [x]: true });
  switch (a.do) {
    case "restate": return on("confirm", "translate", "result") && a.said.language === c.speaker ? { ...newCheck(a.said, c.listener, a.sample, new Date(c.createdAt), c.id), updatedAt: c.updatedAt } : c;
    case "approve": return on("confirm") && canApprove(c.said) ? at("translate", { message: null, likely: [] }) : c;
    case "translated": {
      if (!on("translate") || a.message.language !== c.listener) return c;
      const l = link(c.said, a.message, a.scores); return l.ok ? at("handover", { message: l.message, likely: l.likely }) : c;
    }
    case "ready": return on("handover") ? at("listen") : c;
    case "putAway": return on("listen") ? at("answer") : c;
    case "hearAgain": return on("answer") ? at("listen") : c;
    case "answer": return on("answer") && a.side.language === c.listener && a.side.text ? at("own", { draft: a.side }) : c;
    case "redo": return on("own") ? at("answer") : c;
    case "ownWords": {
      const side = a.side ?? c.draft; // only the words they just agreed to
      return on("own") && c.draft && side && c.message && side.text === c.draft.text && side.language === c.listener ? at("result", { lines: weigh(c, side, a.scores ?? {}), heard: [...c.heard, side].slice(-MAX_ROUNDS), draft: null, agreed: fresh }) : c;
    }
    case "notSure": {
      if (!on("answer") || !c.message) return c;
      const asked = c.asked ?? c.said.facts.map((f) => f.id), line = (said: Fact): Line => ({ id: said.id, said, heard: null, verdict: "unsure", why: "help", round: c.round, meant: [], cleared: false });
      return at("result", { draft: null, agreed: fresh, lines: [...c.said.facts.filter((f) => asked.includes(f.id)).map(line), ...c.lines.filter((l) => !l.said || l.id === REST || !asked.includes(l.id))] });
    }
    case "clarify": return on("result") && openLines(c).length && !lastRound(c) ? at("handover", { round: c.round + 1, asked: openLines(c).map((l) => l.id), agreed: fresh }) : c;
    case "sameMeaning": {
      if (!on("result")) return c;
      return at("result", { agreed: fresh, lines: c.lines.map((l) => { if (l.id !== a.id || l.why !== "score" || l.meant.includes(a.who)) return l; const meant = [...l.meant, a.who]; return meant.length === 2 ? { ...l, meant, verdict: "same" as const, why: null, cleared: true } : { ...l, meant }; }) });
    }
    // The person who answered puts their own words right. It is the same round, and everything is compared again.
    case "fixAnswer": return on("result") && c.heard.length ? at("answer", { asked: c.lines.some(l => !l.said) ? null : c.asked, draft: c.heard.at(-1)!, heard: c.heard.slice(0, -1), agreed: fresh }) : c;
    case "agree": {
      if (c.engine !== 2 || !on("result") || !c.lines.length || openLines(c).length) return c;
      const agreed = who(a.who); return at(agreed.speaker && agreed.listener ? "agreed" : "result", { agreed });
    }
    case "disagree": return on("result") ? at("open", { from: "result", agreed: fresh }) : c;
    case "leaveOpen": return on("result") && openLines(c).length ? at("open", { from: "result", agreed: fresh }) : c;
    case "stop": return on("agreed", "stopped", "open") ? c : at("stopped", { from: c.step, agreed: fresh });
    case "goBack": return on("open", "stopped") && c.from ? at(c.from, { from: null }) : c;
  }
}

/** The one sentence of the message that holds a part, for asking about only that. */
export function partOfMessage(message: Side, ids: string[]): string {
  const text = message.text, r = readSide(message).readings.filter((x) => ids.includes(x.fact.id)), ends = [...text.matchAll(/[.!?।](?=\s|$)/g)].map((m) => m.index + 1), stops = ends.at(-1) === text.length ? ends : [...ends, text.length];
  const sentences = stops.map((e, i) => ({ start: i ? stops[i - 1]! : 0, end: e }));
  const own = sentences.filter((s) => r.some((x) => x.start < s.end && x.end > s.start));
  return own.length ? own.map((s) => text.slice(s.start, s.end).trim()).join(" ") : text;
}

export type Ask = { kind: Fact["kind"] | "other"; /** What is counted, without its number. */ about: string | null; /** Their own words, when it was theirs that weren't clear. */ own: string | null };
/**
 * Everything the answer screen is given. It has no message, no number, no translation and nothing the other person expects,
 * so the screen can't show what it was never handed.
 */
export type AnswerView = { language: CheckLanguage; round: number; asks: Ask[] | null; draft: string; /** Set in a sample, whose answers were written beforehand. */ sample: Check["sample"] };
export function answerView(c: Check): AnswerView {
  const asks = c.asked?.flatMap((id): Ask[] => {
    const l = c.lines.find((x) => x.id === id), f = c.message?.facts.find((x) => x.id === id);
    if (!l) return [];
    if (!f) return l.heard ? [{ kind: "other", about: null, own: l.heard.quote }] : [];
    const about = f.kind === "quantity" && f.about && !numbersIn(clean(f.about), c.listener).length ? f.about : null;
    return [{ kind: f.kind, about, own: null }];
  });
  return { language: c.listener, round: c.round, asks: asks?.length ? asks : null, draft: c.draft?.text ?? "", sample: c.sample };
}
/** Only what was asked is shown again in a later round. */
export const messageNow = (c: Check) => (c.message ? (c.asked ? partOfMessage(c.message, c.asked) : c.message.text) : "");

