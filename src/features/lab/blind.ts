import { newId } from "@/features/simulation/session";
import { rng, shuffle } from "@/lib/rng";
import type { AudioSource, Condition, ListeningTest, TrialAnswer } from "@/schemas";

/** Order is fixed by the seed when the test is made, so it can be checked later and resumed after a refresh. */
export function newTest(scriptIds: string[], a: Condition, b: Condition, seed = Math.floor(Math.random() * 2 ** 31), source: AudioSource = "recorded"): ListeningTest {
  return { id: newId(), createdAt: new Date().toISOString(), seed, listenerId: `L-${newId().slice(0, 6)}`, scriptIds, a, b, answers: [], completedAt: null, source };
}

export type Trial = { trial: number; scriptId: string; firstIs: "a" | "b" };
export function trialsOf(t: Pick<ListeningTest, "scriptIds" | "seed">): Trial[] {
  const r = rng(t.seed);
  const odd = r() < 0.5 ? 0 : 1;
  const firsts = shuffle(t.scriptIds.map((_, i) => ((i + odd) % 2 ? "b" : "a") as "a" | "b"), r);
  return shuffle(t.scriptIds, r).map((scriptId, trial) => ({ trial, scriptId, firstIs: firsts[trial]! }));
}

export type Reply = Omit<TrialAnswer, "trial" | "scriptId" | "firstIs" | "answeredAt">;
export function answerTrial(t: ListeningTest, trial: number, reply: Reply): ListeningTest {
  const it = trialsOf(t)[trial];
  if (!it || t.answers.some((x) => x.trial === trial)) return t;
  const now = new Date().toISOString();
  const answers = [...t.answers, { ...it, ...reply, answeredAt: now }];
  return { ...t, answers, completedAt: answers.length === t.scriptIds.length ? now : null };
}

/** The listener said "first" or "second". This is the only place that turns it back into A or B. */
export const preferredOf = (x: TrialAnswer): "a" | "b" | "none" => (x.preferred === "none" ? "none" : (x.preferred === "first") === (x.firstIs === "a") ? "a" : "b");
/** Every rating of one trial, turned back into A and B. */
export function ratingsOf(x: TrialAnswer) {
  const first = { clarity: x.clarityFirst, natural: x.naturalFirst, words: x.wordsFirst, expressive: x.expressiveFirst, heard: x.heardFirst }, second = { clarity: x.claritySecond, natural: x.naturalSecond, words: x.wordsSecond, expressive: x.expressiveSecond, heard: x.heardSecond };
  return x.firstIs === "a" ? { a: first, b: second } : { a: second, b: first };
}
export const clarityOf = (x: TrialAnswer) => (x.firstIs === "a" ? { a: x.clarityFirst, b: x.claritySecond } : { a: x.claritySecond, b: x.clarityFirst });

export function summarise(t: ListeningTest) {
  const none = () => [0, 0, 0, 0, 0], clarityA = none(), clarityB = none(), naturalA = none(), naturalB = none(), wordsA = none(), wordsB = none(), expressiveA = none(), expressiveB = none(), tally = { a: 0, b: 0, none: 0 };
  for (const x of t.answers) { const c = clarityOf(x); tally[preferredOf(x)]++; clarityA[c.a - 1]!++; clarityB[c.b - 1]!++; const r = ratingsOf(x); for (const [n, into] of [[r.a.natural, naturalA], [r.b.natural, naturalB], [r.a.expressive, expressiveA], [r.b.expressive, expressiveB], [r.a.words, wordsA], [r.b.words, wordsB]] as const) if (n) into[n - 1]!++; }
  return { ...tally, clarityA, clarityB, naturalA, naturalB, wordsA, wordsB, expressiveA, expressiveB };
}

// A cell that starts with = + - @ can run as a formula when the file is opened in a spreadsheet.
const cell = (v: string | number) => { const s = String(v), safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };
export const csv = (rows: (string | number)[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export const answersCsv = (t: ListeningTest) => csv([
  ["test", "listener", "trial", "script", "first", "preferred", "clarity_a", "clarity_b", "natural_a", "natural_b", "words_a", "words_b", "expressive_a", "expressive_b", "heard_a", "heard_b", "comment", "replays", "answered_at", "source"],
  ...t.answers.map((x) => { const { a, b } = ratingsOf(x); return [t.id, t.listenerId, x.trial + 1, x.scriptId, x.firstIs, preferredOf(x), a.clarity, b.clarity, a.natural ?? "", b.natural ?? "", a.words ?? "", b.words ?? "", a.expressive ?? "", b.expressive ?? "", a.heard ?? "", b.heard ?? "", x.comment ?? "", x.replays, x.answeredAt, t.source]; }),
]);

export const testExport = (t: ListeningTest) => ({
  format: "ananta.listening-test", version: 1, exportedAt: new Date().toISOString(),
  notice: t.source === "live" ? "One listener heard AI voices made by Sarvam models. One listener is not a finding." : t.source === "recorded" ? "One listener heard prerecorded AI voices, made earlier with Sarvam's Bulbul. One listener is not a finding." : "An older version made this with placeholder sounds, not voices. This is not a finding about any speech model.", test: t, summary: summarise(t),
});
