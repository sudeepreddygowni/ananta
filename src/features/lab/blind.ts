import { newId } from "@/features/simulation/session";
import { rng, shuffle } from "@/lib/rng";
import type { Condition, ListeningTest, TrialAnswer } from "@/schemas";

/** Order is fixed by the seed when the test is made, so it can be checked later and resumed after a refresh. */
export function newTest(scriptIds: string[], a: Condition, b: Condition, seed = Math.floor(Math.random() * 2 ** 31)): ListeningTest {
  return { id: newId(), createdAt: new Date().toISOString(), seed, listenerId: `L-${newId().slice(0, 6)}`, scriptIds, a, b, answers: [], completedAt: null, source: "fixture" };
}

export type Trial = { trial: number; scriptId: string; firstIs: "a" | "b" };
export function trialsOf(t: Pick<ListeningTest, "scriptIds" | "seed">): Trial[] {
  const r = rng(t.seed);
  const odd = r() < 0.5 ? 0 : 1;
  const firsts = shuffle(t.scriptIds.map((_, i) => ((i + odd) % 2 ? "b" : "a") as "a" | "b"), r);
  return shuffle(t.scriptIds, r).map((scriptId, trial) => ({ trial, scriptId, firstIs: firsts[trial]! }));
}

export type Reply = Pick<TrialAnswer, "preferred" | "clarityFirst" | "claritySecond" | "replays">;
export function answerTrial(t: ListeningTest, trial: number, reply: Reply): ListeningTest {
  const it = trialsOf(t)[trial];
  if (!it || t.answers.some((x) => x.trial === trial)) return t;
  const now = new Date().toISOString();
  const answers = [...t.answers, { ...it, ...reply, answeredAt: now }];
  return { ...t, answers, completedAt: answers.length === t.scriptIds.length ? now : null };
}

/** The listener said "first" or "second". This is the only place that turns it back into A or B. */
export const preferredOf = (x: TrialAnswer): "a" | "b" | "none" => (x.preferred === "none" ? "none" : (x.preferred === "first") === (x.firstIs === "a") ? "a" : "b");
export const clarityOf = (x: TrialAnswer) => (x.firstIs === "a" ? { a: x.clarityFirst, b: x.claritySecond } : { a: x.claritySecond, b: x.clarityFirst });

export function summarise(t: ListeningTest) {
  const clarityA = [0, 0, 0, 0, 0], clarityB = [0, 0, 0, 0, 0], tally = { a: 0, b: 0, none: 0 };
  for (const x of t.answers) { const c = clarityOf(x); tally[preferredOf(x)]++; clarityA[c.a - 1]!++; clarityB[c.b - 1]!++; }
  return { ...tally, clarityA, clarityB };
}

// A cell that starts with = + - @ can run as a formula when the file is opened in a spreadsheet.
const cell = (v: string | number) => { const s = String(v), safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };
export const csv = (rows: (string | number)[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export const answersCsv = (t: ListeningTest) => csv([
  ["test", "listener", "trial", "script", "first", "preferred", "clarity_a", "clarity_b", "replays", "answered_at", "source"],
  ...t.answers.map((x) => { const c = clarityOf(x); return [t.id, t.listenerId, x.trial + 1, x.scriptId, x.firstIs, preferredOf(x), c.a, c.b, x.replays, x.answeredAt, t.source]; }),
]);

export const testExport = (t: ListeningTest) => ({
  format: "ananta.listening-test", version: 1, exportedAt: new Date().toISOString(),
  notice: "Fixture tones were compared, not real voices. This is not a finding about any speech model.", test: t, summary: summarise(t),
});
