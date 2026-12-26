import { newId } from "@/features/simulation/session";
import { normalise } from "@/features/review/evidence";
import type { Language, Speaker } from "@/schemas";
import type { Answer, HardLine, Preparation, Situation, Topic } from "@/schemas/prepare";
import { commonFor } from "./common";

/** Everything that changes a preparation. Each function takes one and returns the next, so nothing here loads, saves or asks. */
export const MAX_LINES = 12, /** Ticked by hand. */ MAX_TICKED = 5, /** With what whole conversations bring back. */ MOST_TICKED = 8;
const FIRST = 3;

export const same = (a: string, b: string) => plain(a) === plain(b);
const plain = (t: string) => normalise(t).toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
export const ticked = (p: Preparation) => p.lines.filter((l) => l.on);
export const chosenOf = (l: HardLine): Answer | null => l.answers.find((a) => a.id === l.chosen) ?? null;
export const readyCount = (p: Preparation) => ticked(p).filter(chosenOf).length;
/** The first ticked line that has no chosen answer, or the first line. */
export const nextOpen = (p: Preparation, after = -1) => { const l = ticked(p), at = l.findIndex((x, i) => i > after && !x.chosen); return Math.max(0, at >= 0 ? at : l.findIndex((x) => !x.chosen)); };

const withLines = (p: Preparation, lines: HardLine[]): Preparation => ({ ...p, lines });
const onLine = (p: Preparation, id: string, f: (l: HardLine) => HardLine) => withLines(p, p.lines.map((l) => (l.id === id ? f(l) : l)));
const make = (text: string, from: HardLine["from"], on: boolean, more: Partial<HardLine> = {}): HardLine => ({ id: newId(), text, kind: null, from, common: null, means: null, on, answers: [], chosen: null, ...more });

export function start(situation: Situation, example: Topic | null = null, now = new Date(), speaker: Speaker = "one"): Preparation {
  const at = now.toISOString();
  return { format: "ananta.preparation", version: 1, id: newId(), createdAt: at, updatedAt: at, example, situation, speaker, lines: situation.dread ? [make(situation.dread, "you", true)] : [], card: { opening: "", leaveWith: "", stuck: "" }, draft: null, sessionIds: [] };
}

export function addLine(p: Preparation, text: string, from: HardLine["from"], more: Partial<HardLine> = {}): Preparation {
  if (p.lines.length >= MAX_LINES || p.lines.some((l) => same(l.text, text))) return p;
  return withLines(p, [...p.lines, make(text, from, ticked(p).length < MAX_TICKED, more)]);
}
/** Common lines nobody has answered make room. The person's own, and everything they worked on, stay. */
const kept = (p: Preparation) => p.lines.filter((l) => l.from !== "common" || l.answers.length);
function fill(p: Preparation, on: (commonId: string, already: number) => boolean): Preparation {
  return commonFor(p.situation.topic, p.situation.language).reduce((q, { id, kind, text, means }) => (q.lines.some((l) => l.common === id) ? q : addLine(q, text, "common", { common: id, kind, means, on: on(id, ticked(q).length) })), withLines(p, kept(p)));
}
export function addTopic(p: Preparation, topic: Topic): Preparation {
  if (p.situation.topic === topic && p.lines.some((l) => l.from === "common")) return p;
  return fill({ ...p, situation: { ...p.situation, topic } }, (_, n) => n < FIRST);
}
/** Lines the person wrote or answered stay as they are. Common ones are shown in the new language, where somebody has written them. */
export function inLanguage(p: Preparation, language: Language): Preparation {
  const was = new Set(p.lines.flatMap((l) => (l.common && l.on ? [l.common] : []))), had = p.lines.some((l) => l.common);
  return fill({ ...p, situation: { ...p.situation, language } }, (id, n) => (had ? was.has(id) && n < MAX_TICKED : n < FIRST));
}
export const tick = (p: Preparation, id: string, on: boolean): Preparation => (on && ticked(p).length >= MAX_TICKED ? p : onLine(p, id, (l) => ({ ...l, on })));
export const reword = (p: Preparation, id: string, text: string): Preparation =>
  p.lines.some((l) => l.id !== id && same(l.text, text)) ? p : onLine(p, id, (l) => (l.text === text ? l : { ...l, text, from: "you", kind: null, common: null, means: null }));
export const withoutLine = (p: Preparation, id: string): Preparation => withLines(p, p.lines.filter((l) => l.id !== id));

type Said = Pick<Answer, "text" | "input" | "helped"> & Partial<Answer>;
const MAX_ANSWERS = 30;
/** An answer is only ever added. A correction is a new answer. */
export const addAnswer = (p: Preparation, lineId: string, a: Said, id = newId(), at = new Date().toISOString()): Preparation =>
  onLine(p, lineId, (l) => (l.answers.length >= MAX_ANSWERS ? l : { ...l, answers: [...l.answers, { id, at, fromTalk: null, judgements: [], checked: "none", source: null, ...a }] }));
export const setNotes = (p: Preparation, lineId: string, answerId: string, notes: Pick<Answer, "judgements" | "checked" | "source">): Preparation =>
  onLine(p, lineId, (l) => ({ ...l, answers: l.answers.map((a) => (a.id === answerId ? { ...a, ...notes } : a)) }));
export const choose = (p: Preparation, lineId: string, answerId: string): Preparation => onLine(p, lineId, (l) => (l.answers.some((a) => a.id === answerId) ? { ...l, chosen: answerId } : l));

export type Exchange = { sessionId: string; nodeId: string; they: string; you: string };
/** Keeps one exchange of a whole conversation, under a line or as a new one. The same exchange is kept once. */
export function keepExchange(p: Preparation, x: Exchange, under: string | "new"): Preparation {
  const fromTalk = { sessionId: x.sessionId, nodeId: x.nodeId }, has = (l: HardLine) => l.answers.some((a) => a.fromTalk?.nodeId === x.nodeId && a.fromTalk.sessionId === x.sessionId);
  if (under !== "new" ? p.lines.some((l) => l.id === under && has(l)) : p.lines.some((l) => l.from === "conversation" && has(l))) return p;
  const said: Said = { text: x.you, input: "text", helped: false, fromTalk };
  if (under !== "new") return addAnswer(p, under, said);
  const known = p.lines.find((l) => same(l.text, x.they));
  if (known) return addAnswer(p, known.id, said);
  if (p.lines.length >= MAX_LINES) return p;
  const line = make(x.they, "conversation", ticked(p).length < MOST_TICKED);
  return addAnswer(withLines(p, [...p.lines, line]), line.id, said);
}
