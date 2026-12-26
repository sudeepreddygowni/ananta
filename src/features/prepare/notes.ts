import { CLEAR, locateQuote } from "@/features/review/evidence";
import { BANK } from "@/features/scenarios/questions";
import type { Judgement } from "@/schemas";

/** At most one thing that worked and one to try. Every note about the answer quotes it, and an unclear judgement says nothing. */
export type Note = { id: string; text: string; quote: string | null };
export type Notes = { worked: Note | null; next: (Note & { /** One of their own facts that would answer it, in their words. */ fact: string | null }) | null };
type Asked = "direct" | "why" | "heard" | "ask";
const WORKED: Record<Asked, string> = { why: "You gave a reason.", ask: "You asked them for something.", heard: "You showed that you heard them.", direct: "You answered what they said." };
const WORKED_FIRST: Asked[] = ["why", "ask", "heard", "direct"], NEXT_FIRST: Asked[] = ["direct", "why", "ask", "heard"];

const COMMON = new Set("that this with have from were what when they them your about would could should then than been will just more there their since because into look very hard work working worked much many some also only want need says said make made take took like know think really still even over after before every other which while where being doing going".split(" "));
const words = (t: string) => new Set((t.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) ?? []).filter((w) => !COMMON.has(w)));
const figures = (t: string) => new Set(t.normalize("NFKC").match(/\p{Nd}+(?:[.,]\p{Nd}+)*/gu) ?? []);
const parts = (t: string) => t.split(/(?<=[.!?।])\s+/).map((x) => x.trim()).filter(Boolean);
const shared = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;

/** The sentence that uses one of the person's facts, or null. It needs the fact's figure or two of its words, so it says nothing when it isn't sure. */
export function factUsed(text: string, facts: string[]): string | null {
  for (const f of facts) for (const s of parts(text)) if (shared(figures(s), figures(f)) || shared(words(s), words(f)) >= 2) return s;
  return null;
}

/** How much two texts are about the same thing, from 0 to 1. */
export const likeness = (a: string, b: string) => { const x = words(a), y = words(b), n = Math.min(x.size, y.size); return n ? shared(x, y) / n : 0; };
/** A fact they gave and haven't used in this answer: the one closest to what was asked, or the first. */
export function factToUse(line: string, text: string, facts: string[]): string | null {
  const left = facts.filter((f) => !factUsed(text, [f]));
  return left.reduce<string | null>((best, f) => (best === null || likeness(line, f) > likeness(line, best) ? f : best), null);
}

export function pickNotes(text: string, judgements: Judgement[], facts: string[], line = ""): Notes {
  const clear = (id: Asked, says: "yes" | "no") => judgements.find((j) => j.questionId === id && j.answer === says && j.status === "clear" && j.probability >= CLEAR);
  const fact = factUsed(text, facts), good = WORKED_FIRST.map((id) => ({ id, j: clear(id, "yes") })).find((x) => x.j), next = NEXT_FIRST.find((id) => clear(id, "no"));
  const quote = good?.j?.evidence[0]?.quote ?? null;
  return {
    worked: fact ? { id: "fact", text: "You used a fact they can check.", quote: locateQuote(text, fact)?.quote ?? null } : good ? { id: good.id, text: WORKED[good.id], quote } : null,
    next: next ? { id: next, text: BANK[next].tip, quote: null, fact: next === "why" ? factToUse(line, text, facts) : null } : null,
  };
}
