import { z } from "zod";
import { inventsFigures } from "@/features/assist/placeholders";
import { writtenIn } from "@/features/languages/registry";
import { inventsNames, NEVER } from "@/features/profile/plan";
import { plainText } from "@/lib/markup";
import { PushKind, type Situation } from "@/schemas/prepare";
import { same } from "./preparation";

/** A model sometimes leaves the quotes and commas of its own JSON around a line. */
const tidy = (t: string) => t.replace(/^[\s",]+|[\s",]+$/g, "").replace(/^“([^“”]*)”$/, "$1");
const Suggested = z.object({ text: z.string().max(600).transform((t) => tidy(plainText(t))).pipe(z.string().min(8).max(160)), kind: PushKind.catch("doubts") });
/** Advice to the person, where a line of the other person belongs. */
const ADVICE = /\byou (?:should|could|can) (?:say|tell|answer|reply|respond|mention)\b/i;
const MOST = 5;

/** What a model suggested, one line at a time. A line that invents a figure or a name, or is about something we never ask, is dropped. */
export function checkLines(raw: unknown, s: Situation): { text: string; kind: PushKind }[] {
  const list = (raw as { lines?: unknown } | null)?.lines, known = [s.who, s.want, s.enough, s.dread, ...s.facts].filter(Boolean).join("\n"), good: { text: string; kind: PushKind }[] = [];
  for (const one of Array.isArray(list) ? list : []) {
    const l = Suggested.safeParse(one);
    if (!l.success) continue;
    const { text } = l.data;
    if (NEVER.test(text) || ADVICE.test(text) || !writtenIn(text, s.language) || inventsFigures(text, known) || inventsNames(text, known) || (s.dread && same(text, s.dread)) || good.some((x) => same(x.text, text))) continue;
    good.push(l.data);
  }
  const first = good.slice(0, MOST), yes = good.find((l) => l.kind === "opens");
  return yes && !first.includes(yes) ? [...first.slice(0, MOST - 1), yes] : first;
}
