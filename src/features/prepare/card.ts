import type { Preparation } from "@/schemas/prepare";
import { chosenOf, ticked } from "./preparation";

/** The two sentences on the card that are ours, until the person changes them. The page marks them. */
export const SUGGEST = { leaveWith: "Ask what happens next, and when.", stuck: "Can I take a second to think about that?" };
const ours = (own: string, suggestion: string) => ({ text: own || suggestion, ours: !own });

/** The card holds what the person wrote or chose, and those two suggestions. No model writes any of it. */
export function buildCard(p: Preparation) {
  return {
    title: titleOf(p), who: p.situation.who, date: p.situation.date, want: p.situation.want, enough: p.situation.enough, facts: p.situation.facts, opening: p.card.opening,
    pairs: ticked(p).map((l) => { const a = chosenOf(l); return { lineId: l.id, say: l.text, answer: a?.text ?? null, nth: a ? l.answers.indexOf(a) + 1 : 0, fromTalk: Boolean(a?.fromTalk) }; }),
    leaveWith: ours(p.card.leaveWith, SUGGEST.leaveWith), stuck: ours(p.card.stuck, SUGGEST.stuck),
  };
}
export const titleOf = (p: Pick<Preparation, "situation">) => p.situation.want.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
/** A day, in words. The date has no time zone, so it is read as noon here and never slips to the day before. */
export const dayOf = (date: string, short = false) => new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { weekday: short ? "short" : "long", day: "numeric", month: short ? "short" : "long" });
const pad = (n: number) => String(n).padStart(2, "0");
/** The reader's own date, not the one in London. */
export const todayIs = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const whoAndWhen = ({ situation: { who, date } }: Pick<Preparation, "situation">, today = todayIs()) => [who, date && (date < today ? `was on ${dayOf(date)}` : dayOf(date))].filter(Boolean).join(", ");
/** The next one first. One without a day comes after those with one, and days that have passed come last. */
export const comingUp = (all: Preparation[], today = todayIs()): Preparation[] => {
  const rank = (p: Preparation) => { const d = p.situation.date; return !d ? 1 : d < today ? 2 : 0; };
  return [...all].sort((a, b) => rank(a) - rank(b) || (a.situation.date ?? "").localeCompare(b.situation.date ?? ""));
};

export function asText(p: Preparation): string {
  const c = buildCard(p), block = (...rows: (string | null | false)[]) => rows.filter(Boolean).join("\n");
  return [
    block(c.title, whoAndWhen(p)), block(`I want: ${c.want}`, c.enough && `Enough for now: ${c.enough}`, c.opening && `I'll start with: ${c.opening}`),
    c.facts.length > 0 && block("What's true", ...c.facts.map((f) => `- ${f}`)),
    c.pairs.length > 0 && ["If they say this, I'll say that", ...c.pairs.map((x) => `They: ${x.say}\nMe: ${x.answer ?? "(not answered yet)"}`)].join("\n\n"),
    block(`Before I leave: ${c.leaveWith.text}`, `If I get stuck: ${c.stuck.text}`),
  ].filter(Boolean).join("\n\n");
}
