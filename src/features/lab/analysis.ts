import { languageName } from "@/features/languages/registry";
import type { Condition, DeliveryIntent, Language } from "@/schemas";
import { StudyExport, type BlindCorpus, type CorpusKey, type HeardAs, type PairMarks, type StudyRun } from "@/schemas/study";
import { canonical, itemsOf, sha256 } from "./corpus";
import { HEARD, INCLUSION, PAIR_SCALES, QUESTIONNAIRE, SINGLE_SCALES } from "./questionnaire";

/**
 * Puts listeners' files together by the rules in docs/17, which were fixed before anybody took part.
 * It counts. It never tests for significance, never repairs an answer, and names every file it leaves out and why.
 */
type Counts = { a: number; b: number; none: number };
type Spread = [number, number, number, number, number];
type Checks = Record<"words" | "reading", "passed" | "failed" | "unsure">;
export type Listener = { id: string; pairs: number; singles: number; checks: Checks; passedBoth: boolean; device: string; languages: Language[] } & Counts;
export type Tables = {
  listeners: number; all: Counts; languages: ({ language: Language } & Counts)[]; scripts: ({ scriptId: string } & Counts)[];
  ratings: { id: string; label: string; a: Spread; b: Spread }[];
  /** Rows are what was asked for, columns what was heard. */ delivery: { language: Language | null; intended: DeliveryIntent; by: "wording" | "control"; heard: Record<HeardAs, number>; warmth: Spread; firmness: Spread; natural: Spread }[];
};
export type Results = {
  format: "ananta.study-results"; version: 1; questionnaire: number; corpus: { id: string; checksum: string; kind: string } | null; sides: { a: Condition; b: Condition } | null;
  rules: string[]; listeners: Listener[]; everyone: Tables; passedBoth: Tables; comments: { listener: string; item: string; text: string }[]; leftOut: { file: string; why: string; synthetic: boolean }[];
};

const zero = (): Counts => ({ a: 0, b: 0, none: 0 }), flat = (): Spread => [0, 0, 0, 0, 0];
type Corpus = { blind: BlindCorpus; key: CorpusKey };

function tables(runs: StudyRun[], { blind, key }: Corpus): Tables {
  const language = (clip: string) => blind.stimuli.find((s) => s.id === clip)!.language, isA = (clip: string) => canonical(key.clips[clip]!.condition) === canonical(key.sides.a);
  const all = zero(), languages = new Map<Language, Counts>(), scripts = new Map<string, Counts>(), delivery = new Map<string, Tables["delivery"][number]>();
  const into = <K,>(m: Map<K, Counts>, k: K) => m.get(k) ?? m.set(k, zero()).get(k)!;
  const ratings = PAIR_SCALES.map(({ id, label }) => ({ id, label, a: flat(), b: flat() }));
  for (const x of runs.flatMap((r) => r.answers)) {
    if (x.kind === "pair") {
      const firstIs = isA(x.first) ? "a" : "b", other = firstIs === "a" ? "b" : "a", chose = x.preferred === "none" ? "none" : x.preferred === "first" ? firstIs : other;
      all[chose]++; into(languages, language(x.first))[chose]++; into(scripts, x.scriptId)[chose]++;
      for (const r of ratings) for (const [side, marks] of [[firstIs, x.firstMarks], [other, x.secondMarks]] as const) { const n = marks[r.id as keyof PairMarks]; if (n) r[side][n - 1]!++; }
    }
    if (x.kind === "single") {
      const { intended, by } = key.clips[x.clip]!;
      for (const l of [null, language(x.clip)]) {
        const k = `${l}|${by}|${intended}`, row = delivery.get(k) ?? delivery.set(k, { language: l, intended, by, heard: { neutral: 0, warm: 0, firm: 0, curious: 0, hesitant: 0, unsure: 0 }, warmth: flat(), firmness: flat(), natural: flat() }).get(k)!;
        row.heard[x.heard]++; for (const s of SINGLE_SCALES) row[s.id][x[s.id] - 1]!++;
      }
    }
  }
  return { listeners: runs.length, all, languages: [...languages].map(([l, c]) => ({ language: l, ...c })), scripts: [...scripts].map(([scriptId, c]) => ({ scriptId, ...c })).sort((p, q) => p.scriptId.localeCompare(q.scriptId)), ratings, delivery: [...delivery.values()] };
}

/** Why a file can't be counted, or the run it holds. Order matters: the first true reason is the one reported. */
async function read(file: unknown, corpora: Corpus[]): Promise<{ run: StudyRun; corpus: Corpus } | { why: string; synthetic?: boolean }> {
  const version = (file as { run?: { questionnaire?: unknown } } | null)?.run?.questionnaire;
  if (typeof version === "number" && version !== QUESTIONNAIRE) return { why: `It answers version ${version} of the questionnaire, not ${QUESTIONNAIRE}. Report it on its own.` };
  const p = StudyExport.safeParse(file);
  if (!p.success) return { why: `It is not a complete study file${p.error.issues[0] ? ` (${p.error.issues[0].path.join(".") || "whole file"})` : ""}.` };
  const { run } = p.data;
  if (run.synthetic) return { why: "It is a rehearsal, not a person's answers.", synthetic: true };
  if ((await sha256(canonical(run))) !== p.data.checksum) return { why: "It was changed after it was saved." };
  const corpus = corpora.find((c) => c.blind.id === run.corpus.id);
  if (!corpus) return { why: `Its clips, ${run.corpus.id}, are not on this machine.` };
  if (corpus.blind.checksum !== run.corpus.checksum) return { why: `It was made with another version of the clips ${run.corpus.id}.` };
  const items = itemsOf(corpus.blind, run.about.languages, run.seed);
  if (!run.finishedAt || run.answers.length < items.length) return { why: `It was not finished: ${run.answers.length} of ${items.length} answers.` };
  const fits = run.answers.length === items.length && run.answers.every((x, n) => {
    const i = items[n]!;
    if (x.item !== i.id || x.kind !== i.kind) return false;
    if (x.kind === "pair" && i.kind === "pair") return x.first === i.first && x.second === i.second && (corpus.blind.stimuli.find((s) => s.id === x.first)!.language !== "hi-en" || !!(x.firstMarks.switching && x.secondMarks.switching));
    return x.kind !== "single" || i.kind !== "single" || x.clip === i.clip;
  });
  if (!fits) return { why: "Its answers don't match the questions this listener was given, or one is missing." };
  if (!run.agreement) return { why: "There is no record that the person agreed to take part." };
  if (run.repeat) return { why: "The person had taken part before." };
  return { run, corpus };
}

export async function analyse(files: { name: string; data: unknown }[], corpora: Corpus[]): Promise<Results> {
  const leftOut: Results["leftOut"] = [], kept: StudyRun[] = [];
  let used: Corpus | null = null;
  for (const { name, data } of files) {
    const r = await read(data, corpora), no = (why: string, synthetic = false) => leftOut.push({ file: name, why, synthetic });
    if ("why" in r) no(r.why, r.synthetic);
    else if (kept.some((k) => k.id === r.run.id)) no("The same answers were given twice. Counted once.");
    else if (used && used.blind.id !== r.corpus.blind.id) no(`It used different clips (${r.corpus.blind.id}). Report it on its own.`);
    else { used = r.corpus; kept.push(r.run); }
  }
  const checksOf = (r: StudyRun) => Object.fromEntries(r.answers.flatMap((x) => (x.kind === "check" ? [[x.check, x.result]] : []))) as Checks, both = (r: StudyRun) => Object.values(checksOf(r)).every((x) => x === "passed");
  const none: Tables = { listeners: 0, all: zero(), languages: [], scripts: [], ratings: [], delivery: [] }, on = used;
  return {
    format: "ananta.study-results", version: 1, questionnaire: QUESTIONNAIRE, corpus: on && { id: on.blind.id, checksum: on.blind.checksum, kind: on.blind.kind }, sides: on && on.key.sides, rules: [...INCLUSION],
    listeners: kept.map((r) => ({ id: r.listenerId, pairs: r.answers.filter((x) => x.kind === "pair").length, singles: r.answers.filter((x) => x.kind === "single").length, checks: checksOf(r), passedBoth: both(r), device: r.about.device, languages: r.about.languages, ...tables([r], on!).all })),
    everyone: on ? tables(kept, on) : none, passedBoth: on ? tables(kept.filter(both), on) : none,
    comments: kept.flatMap((r) => r.answers.flatMap((x) => (x.comment ? [{ listener: r.listenerId, item: x.item, text: x.comment }] : []))), leftOut,
  };
}

const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.map((c) => String(c).replaceAll("|", "\\|").replace(/\s+/g, " ")).join(" | ")} |`).join("\n");
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const side = (c: Condition) => `${c.voice === "stable" ? "Bulbul" : "The latest checkpoint of Sarvam's TTS model"}, ${c.speaker === "two" ? "second" : "first"} speaker, ${c.delivery} delivery${Object.entries(c.settings).map(([k, v]) => `, ${k} ${v}`).join("")}`;
const sum = (c: Counts) => c.a + c.b + c.none;
/** A share is shown only when there are at least twenty answers behind it. */
export const share = (n: number, of: number) => (of >= 20 ? `${n} of ${of} (${(n / of).toFixed(2)})` : `${n} of ${of}`);
const CHOICE = ["A", "B", "No difference"], row = (c: Counts) => [share(c.a, sum(c)), share(c.b, sum(c)), share(c.none, sum(c))];

function part(t: Tables): string[] {
  const n = sum(t.all);
  return [
    ...(n ? [`A was preferred in ${share(t.all.a, n)} answers, B in ${share(t.all.b, n)}, and there was no difference in ${share(t.all.none, n)}.`,
      table(["Language", ...CHOICE], t.languages.map((x) => [languageName(x.language), ...row(x)])), table(["Line", ...CHOICE], t.scripts.map((x) => [x.scriptId, ...row(x)])),
      `Ratings of the paired clips, as the number of answers from 1 to 5:\n\n${table(["Rating", "Side", "1", "2", "3", "4", "5"], t.ratings.filter((r) => r.a.some(Boolean)).flatMap((r) => [[r.label, "A", ...r.a], [r.label, "B", ...r.b]]))}`] : []),
    ...(["control", "wording"] as const).flatMap((by) => {
      const rows = t.delivery.filter((d) => d.by === by && d.language === null), total = (h: Record<HeardAs, number>) => Object.values(h).reduce((x, y) => x + y, 0);
      if (!rows.length) return [];
      const right = rows.reduce((x, d) => x + d.heard[d.intended], 0), of = rows.reduce((x, d) => x + total(d.heard), 0);
      return [
        `${by === "control" ? "**Delivery asked for through the model's documented controls.**" : "**Delivery suggested only by the words.** The model was given no instruction about how to say them, so this describes the lines as much as the voice."} The intended delivery was heard in ${share(right, of)} answers. Picking one of the five deliveries at random would be right one time in five.`,
        table(["Intended", ...HEARD.options.map(([, label]) => label)], rows.map((d) => [d.intended, ...HEARD.options.map(([id]) => d.heard[id])])),
        table(["Intended", "Rating", "1", "2", "3", "4", "5"], rows.flatMap((d) => SINGLE_SCALES.map((s) => [d.intended, s.label, ...d[s.id]]))),
      ];
    }),
  ];
}

/** Plain counts, with their limits beside them. */
export function reportStudy(r: Results): string {
  const left = r.leftOut.length ? [`## Left out`, r.leftOut.map((x) => `- ${x.file}: ${x.why}`).join("\n")] : [];
  if (!r.sides) return [`No finished study files from real listeners, so there is nothing to report.`, ...left].join("\n\n") + "\n";
  const n = r.everyone.listeners, passed = r.passedBoth.listeners;
  return [
    `**Rated by people.** ${many(n, "listener")}. Clips: ${r.corpus!.id}. Questionnaire version ${r.questionnaire}.`, `- A: ${side(r.sides.a)}\n- B: ${side(r.sides.b)}`,
    ...(r.sides.a.voice !== r.sides.b.voice ? ["**The two sides are different speakers as well as different models.** No speaker is available in both, so a preference is for a model together with its voice, never the model alone."] : []),
    `This is a convenience sample. The answers are not independent, because the same people and lines repeat. They describe these listeners and nobody else.${n < 5 ? " There are fewer than five listeners, which is below the minimum set in the protocol." : ""}`,
    `## Everyone who finished`, ...part(r.everyone),
    `## Listeners who passed both attention checks`, ...(passed === n ? [`All ${n} passed both, so the counts are the same.`] : passed ? [`${passed} of ${n}.`, ...part(r.passedBoth)] : ["None did."]),
    `## Each listener`, table(["Listener", "Words check", "Reading check", "Listened on", ...CHOICE], r.listeners.map((x) => [x.id, x.checks.words, x.checks.reading, x.device, x.a, x.b, x.none])),
    ...(r.comments.length ? [`## Comments, unedited`, r.comments.map((c) => `- ${c.listener}, ${c.item}: ${c.text.replace(/\s+/g, " ")}`).join("\n")] : []),
    ...left, `## Rules, fixed before anybody took part`, r.rules.map((x) => `- ${x}`).join("\n"),
  ].join("\n\n") + "\n";
}
