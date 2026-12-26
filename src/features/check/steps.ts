import { askFacts, askMatch, askTranslation, CallError, type Via } from "@/lib/api";
import { MAX_TEXT, type Check, type CheckLanguage, type Side } from "@/schemas/check";
import { link, sideOf, unclearWords } from "./check";
import { compare, phrases } from "./compare";
import { clean } from "./numbers";
import { refused } from "./refuse";
import type { Word } from "./words";

/* The steps that ask the server. Each one starts from a press, is never repeated by itself, and gives back a reason in plain words when it fails. */

/** Something a person can put right, said in one of our own sentences. */
export class Problem extends Error { constructor(readonly word: Word) { super(word); } }
const WHY: Partial<Record<CallError["code"], Word>> = { refused: "refuse", no_translation: "cant4", timeout: "err_time", offline: "err_time", unauthorised: "err_closed", live_off: "err_closed", budget: "err_limit", no_credits: "err_limit", rate_limited: "err_limit", too_large: "long" };
export const problemOf = (e: unknown): Word => (e instanceof Problem ? e.word : e instanceof CallError ? (WHY[e.code] ?? "err_failed") : "err_failed");

/** The parts of one sentence. The other side is not sent, so no answer can be pulled towards it. */
export async function read(raw: string, language: CheckLanguage, input: Side["input"], via: Via): Promise<Side> {
  const text = clean(raw); if (text.length > MAX_TEXT) throw new Problem("long"); if (refused(text)) throw new Problem("refuse");
  const { facts, source } = await askFacts({ text, language }, via); return sideOf(language, text, input, facts, source);
}
type Pairs = ReturnType<typeof phrases>;
/** Asked only for words our own list doesn't know. Without an answer such a part stays open, so a failure here never settles anything. */
async function score(pairs: Pairs, a: CheckLanguage, b: CheckLanguage, via: Via): Promise<Record<string, number>> {
  if (via.source !== "live" || !pairs.length) return {};
  try { return Object.fromEntries((await askMatch({ pairs: pairs.map((p) => ({ id: p.id, a: { text: p.a, language: a }, b: { text: p.b, language: b } })) }, via)).answers.map((x) => [x.id, x.probability])); } catch { return {}; }
}
export type Translated = { message: Side; scores: Record<string, number>; /** Set when a part changed. Then nothing is passed on. */ lines: ReturnType<typeof compare> | null };
export async function translate({ said, listener }: Pick<Check, "said" | "listener">, via: Via): Promise<Translated> {
  if (said.language === listener) return { message: { ...said, input: "translation" }, scores: {}, lines: null };
  const t = await askTranslation({ text: said.text, from: said.language, to: listener, style: "everyday", latin: false }, via), message = await read(t.text, listener, "translation", via);
  const scores = await score(phrases(compare(said, message)), said.language, listener, via), l = link(said, message, scores);
  return { message, scores, lines: l.ok ? null : l.lines };
}
export async function weighAnswer(c: Check, via: Via) {
  const d = c.draft!, side = await read(d.text, d.language, d.input, via); return { side, scores: await score(unclearWords(c, side), c.listener, c.listener, via) };
}
