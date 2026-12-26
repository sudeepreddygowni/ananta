import { hash } from "@/lib/rng";
import { LANGUAGE_CODES, writtenIn } from "@/features/languages/registry";
import { pathTo } from "@/features/simulation/engine/tree";
import { newSession } from "@/features/simulation/session";
import type { ConversationNode, Language, ScenarioId, Session, SessionSettings } from "@/schemas";
import type { HardLine, Preparation, Topic } from "@/schemas/prepare";
import { likeness } from "./notes";
import { ticked, type Exchange } from "./preparation";

const ENGLISH = /\b(?:the|and|we|you|my|our|this|that|for|of|can|what|when|have|with|would|because|it's|i'll|i'm)\b/gi;
/** Our own rules read English only. Hindi in Latin letters is not English, so it takes two plain English words to count. */
const readsEnglish = (text: string) => !/(?!\p{Script=Latin})\p{L}/u.test(text) && new Set(text.toLowerCase().match(ENGLISH)).size >= 2;

/** The language of an answer, from its script. It only departs from what they speak when the script says so. */
export function languageOf(text: string, theirs: Language): Language {
  if (readsEnglish(text)) return "en-IN";
  return writtenIn(text, theirs) ? theirs : (LANGUAGE_CODES.find((l) => l !== "en-IN" && l !== "hi-en" && writtenIn(text, l)) ?? theirs);
}

/** What goes along with an answer when we ask for notes on it: what they told us, and the lines they ticked. */
export const settingsFor = (p: Preparation, answer: string): SessionSettings => ({
  scenarioId: "own", language: p.situation.language, inputLanguage: languageOf(answer, p.situation.language), characterId: p.speaker === "two" ? "own-b" : "own-a", difficulty: "firm", seed: hash(p.id),
  own: { who: p.situation.who, want: p.situation.want, facts: p.situation.facts, lines: ticked(p).slice(0, 8).map((l) => l.text) },
});

/** A ready-made conversation on much the same subject. Null where none of ours is close. */
export const SIMILAR: Record<Topic, ScenarioId | null> = { raise: "offer", "more-work": "scope", late: "scope", leaving: null, other: null };

/** A whole conversation with a made-up character. It takes a copy of what they told us, so later changes to the preparation don't reach it. */
export function startTalk(p: Preparation, now = p.situation.language) {
  const { scenarioId, characterId, difficulty, own } = settingsFor(p, "");
  return newSession({ scenarioId, characterId, difficulty, own, language: now, inputLanguage: now, mode: "practice", voice: "stable", source: "live" });
}
/** What was said on the path the conversation is on now, one pair at a time. */
export const exchangesOf = ({ session, nodes }: { session: Session; nodes: ConversationNode[] }): Exchange[] => pathTo(nodes, session.currentNodeId).flatMap((n) => exchangeAt(session, nodes, n) ?? []);
export function exchangeAt(session: Session, nodes: ConversationNode[], n: ConversationNode): Exchange | null {
  const before = nodes.find((x) => x.id === n.parentId);
  return before && n.user ? { sessionId: session.id, nodeId: n.id, they: before.character.text, you: n.user.text, input: n.user.input, helped: n.user.helped ?? false, judgements: n.judgements, source: n.source } : null;
}
/** The line somebody would probably keep this under. They still choose. */
export const closestLine = (they: string, lines: HardLine[]): HardLine | null => lines.map((l) => ({ l, n: likeness(l.text, they) })).filter((x) => x.n >= 0.5).sort((a, b) => b.n - a.n)[0]?.l ?? null;
