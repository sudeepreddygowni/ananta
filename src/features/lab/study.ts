import { languageName } from "@/features/languages/registry";
import { ListeningTest, type Condition, type Language } from "@/schemas";
import { preferredOf, ratingsOf, summarise } from "./blind";
import { RATINGS } from "./comparison";
import { scriptById } from "./scripts";

/** Puts several listeners' exported tests together, as docs/17 set out before any were collected. It counts and never tests for significance. */
type Counts = { a: number; b: number; none: number };
type Tally = { given: number; a: number[]; b: number[] };
export type Study = { listeners: ({ id: string; lines: number } & Counts)[]; all: Counts; languages: ({ language: Language } & Counts)[]; scripts: ({ scriptId: string } & Counts)[]; ratings: ({ label: string } & Tally)[]; heard: { side: "a" | "b"; as: string; n: number }[]; sides: { a: Condition; b: Condition } | null; source: string | null; problems: string[] };

const zero = (): Counts => ({ a: 0, b: 0, none: 0 });
const voicesOf = (t: ListeningTest) => JSON.stringify([t.a, t.b, t.source]);

export function combine(files: unknown[]): Study {
  const problems: string[] = [], kept: ListeningTest[] = [];
  files.forEach((f, i) => {
    const n = `File ${i + 1}`, t = ListeningTest.safeParse((f as { test?: unknown } | null)?.test).data;
    if (!t) problems.push(`${n} is not an exported listening test. Left out.`);
    else if (t.source === "fixture") problems.push(`${n} used placeholder sounds, not voices. Left out.`);
    else if (!t.completedAt) problems.push(`${n} was not finished (${t.answers.length} of ${t.scriptIds.length} lines). Left out.`);
    else if (kept.some((k) => k.id === t.id)) problems.push(`${n} was given twice. Counted once.`);
    else if (kept[0] && voicesOf(kept[0]) !== voicesOf(t)) problems.push(`${n} compared different voices from the first file. Left out: report it on its own.`);
    else kept.push(t);
  });
  const answers = kept.flatMap((t) => t.answers), all = zero(), languages = new Map<Language, Counts>(), scripts = new Map<string, Counts>(), heard = new Map<string, number>();
  const into = <K,>(m: Map<K, Counts>, k: K) => m.get(k) ?? m.set(k, zero()).get(k)!;
  for (const x of answers) {
    const p = preferredOf(x), language = scriptById(x.scriptId)?.language, r = ratingsOf(x);
    all[p]++; into(scripts, x.scriptId)[p]++; if (language) into(languages, language)[p]++;
    for (const side of ["a", "b"] as const) { const as = r[side].heard; if (as) heard.set(`${side}:${as}`, (heard.get(`${side}:${as}`) ?? 0) + 1); }
  }
  const ratings = RATINGS.map(({ id, label }) => {
    const spread = (side: "a" | "b") => [1, 2, 3, 4, 5].map((n) => answers.filter((x) => ratingsOf(x)[side][id] === n).length), a = spread("a");
    return { label, given: a.reduce((x, y) => x + y, 0), a, b: spread("b") };
  });
  return {
    listeners: kept.map((t) => { const { a, b, none } = summarise(t); return { id: t.listenerId, lines: t.answers.length, a, b, none }; }), all,
    languages: [...languages].map(([language, c]) => ({ language, ...c })), scripts: [...scripts].map(([scriptId, c]) => ({ scriptId, ...c })).sort((x, y) => x.scriptId.localeCompare(y.scriptId)),
    ratings, heard: [...heard].map(([k, n]) => ({ side: k[0] as "a" | "b", as: k.slice(2), n })), sides: kept[0] ? { a: kept[0].a, b: kept[0].b } : null, source: kept[0]?.source ?? null, problems,
  };
}

const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const side = (c: Condition) => `${c.voice === "stable" ? "Bulbul" : "The latest checkpoint of Sarvam's TTS model"}, ${c.speaker === "two" ? "second" : "first"} speaker, ${c.delivery}${Object.entries(c.settings).map(([k, v]) => `, ${k} ${v}`).join("")}`;

/** Plain counts, with their limits beside them. */
export function report(s: Study): string {
  const left = s.problems.length ? `\n\n**Left out or changed**\n\n${s.problems.map((p) => `- ${p}`).join("\n")}` : "";
  if (!s.sides) return `No finished tests, so there is nothing to report.${left}\n`;
  const n = s.all.a + s.all.b + s.all.none, count = (c: Counts) => [c.a, c.b, c.none], HEAD = ["A", "B", "No difference"];
  return [
    `**Rated.** ${many(s.listeners.length, "listener")}, ${many(n, "blind answer")}, ${s.source === "live" ? "clips made live" : "clips recorded earlier"}.`,
    `- A: ${side(s.sides.a)}\n- B: ${side(s.sides.b)}`,
    `A was chosen in ${s.all.a} of ${n} answers, B in ${s.all.b}, and ${s.all.none} said no difference.`,
    `These answers are not independent: the same people and lines repeat. They describe these listeners and nobody else.${s.listeners.length < 5 ? " There are fewer than five listeners, which is below the minimum set in the protocol." : ""}`,
    table(["Language", ...HEAD], s.languages.map((x) => [languageName(x.language), ...count(x)])),
    table(["Listener", ...HEAD], s.listeners.map((x) => [x.id, ...count(x)])),
    table(["Script", ...HEAD], s.scripts.map((x) => [x.scriptId, ...count(x)])),
    `Ratings, as the number of answers from 1 to 5:\n\n${table(["Rating", "Side", "1", "2", "3", "4", "5"], s.ratings.filter((r) => r.given).flatMap((r) => [[r.label, "A", ...r.a], [r.label, "B", ...r.b]]))}`,
    ...(s.heard.length ? [`How a clip came across, where the listener said so:\n\n${table(["Side", "Heard as", "Answers"], s.heard.map((h) => [h.side.toUpperCase(), h.as, h.n]))}`] : []),
  ].join("\n\n") + left + "\n";
}
