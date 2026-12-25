import { hash, randomSeed, rng, shuffle } from "@/lib/rng";
import type { Condition, DeliveryIntent, Language } from "@/schemas";
import { BlindCorpus, CorpusKey, type Stimulus, type StudyAnswer, type StudyRun } from "@/schemas/study";
import { AGREEMENT, checkFor, QUESTIONNAIRE, resultOf, WORDS_CHECK } from "./questionnaire";
import { DELIVERY_SCRIPTS, scriptById, SCRIPTS } from "./scripts";

/** Same content, same text, whatever order the fields were written in. */
export const canonical = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
export async function sha256(data: string | ArrayBuffer): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type Spec = { id: string; kind: BlindCorpus["kind"]; languages: Language[]; /** Only these lines are heard in pairs. Every line of the languages when left out. */ lines?: string[]; sides: { a: Condition; b: Condition }; singles: { scriptId: string; condition: Condition }[]; /** How a delivery is asked for. */ by: "wording" | "control" };
export type Wanted = { id: string; scriptId: string; condition: Condition };
const plain: Condition = { voice: "stable", speaker: "one", delivery: "neutral", settings: {} };

/** Two released Bulbul speakers, from recordings that already exist. Costs nothing, and is safe to publish. */
export const SAMPLE: Spec = {
  id: "sample-1", kind: "sample", languages: ["en-IN", "hi-IN", "hi-en", "te-IN"], sides: { a: plain, b: { ...plain, speaker: "two" } }, by: "wording",
  singles: ["EN-2", "EN-4", "HI-1", "HI-4", "MX-2", "MX-3", "TE-1", "TE-4"].map((scriptId) => ({ scriptId, condition: plain })),
};
/** Bulbul against the latest checkpoint of Sarvam's TTS model, and four lines whose words suit any delivery, each spoken three ways. */
export const experimental = (id: string): Spec => ({
  id, kind: "experimental", languages: ["en-IN", "hi-IN", "hi-en"], sides: { a: plain, b: { ...plain, voice: "latest" } }, by: "control",
  singles: DELIVERY_SCRIPTS.flatMap(({ id: scriptId }) => (["neutral", "warm", "firm"] as const).map((delivery) => ({ scriptId, condition: { ...plain, voice: "latest", delivery } }))),
});

/** A small first set: one line with numbers or a switch of language in each of four languages, in both voices with the same speaker name. */
export const pilot = (id: string): Spec => ({ id, kind: "experimental", languages: ["en-IN", "hi-IN", "hi-en", "te-IN"], lines: ["EN-2", "HI-2", "MX-4", "TE-2"], sides: { a: plain, b: { ...plain, voice: "latest" } }, by: "control", singles: [] });
const pairLines = (spec: Spec) => SCRIPTS.filter((x) => spec.languages.includes(x.language) && (!spec.lines || spec.lines.includes(x.id)));

/** An opaque name. It stands for one line in one condition of one corpus, and says none of it. */
export const stimulusId = (corpus: string, scriptId: string, c: Condition) => { const t = canonical([corpus, scriptId, c]); return `s${hash(t).toString(36)}${hash(`${t}#`).toString(36)}`; };

/** Every clip a corpus needs, once each, with the two voices taking turns so that both are made in the same conditions. */
export function clipsOf(spec: Spec): Wanted[] {
  const want = (scriptId: string, condition: Condition): Wanted => ({ id: stimulusId(spec.id, scriptId, condition), scriptId, condition });
  const all = [...pairLines(spec).flatMap((x) => [want(x.id, spec.sides.a), want(x.id, spec.sides.b)]), ...spec.singles.map((x) => want(x.scriptId, x.condition))];
  return [...new Map(all.map((x) => [x.id, x])).values()];
}

/**
 * Clips of an earlier set that say the same line in the same way. They are taken over, so nobody pays for them twice.
 * `said` is that set's own list. A line reworded since then is left out, because its recording says the old words.
 */
export const sameClips = (spec: Spec, earlier: Spec, said: BlindCorpus) => clipsOf(spec).flatMap(({ id, scriptId, condition }) => {
  if (said.stimuli.find((s) => s.scriptId === scriptId)?.text !== scriptById(scriptId)!.text) return [];
  const from = clipsOf(earlier).find((w) => w.scriptId === scriptId && canonical(w.condition) === canonical(condition));
  return from ? [{ id, scriptId, from: from.id }] : [];
});

export type Made = Pick<Stimulus, "file" | "sha256" | "bytes" | "durationSec"> & { generationMs: number | null };

/** Puts finished clips into a list for listeners and a separate key. In each language, side A sits in place `x` for half the lines. */
export async function assemble(spec: Spec, made: ReadonlyMap<string, Made>, createdAt: string): Promise<{ blind: BlindCorpus; key: CorpusKey }> {
  const wanted = clipsOf(spec), missing = wanted.filter((w) => !made.has(w.id));
  if (missing.length) throw new Error(`${missing.length} of ${wanted.length} clips are missing.`);
  const random = rng(hash(spec.id)), at = (scriptId: string, c: Condition) => stimulusId(spec.id, scriptId, c);
  const pairs = spec.languages.flatMap((language) => shuffle(pairLines(spec).filter((x) => x.language === language), random).map(({ id: scriptId }, n) => {
    const a = at(scriptId, spec.sides.a), b = at(scriptId, spec.sides.b);
    return n % 2 ? { scriptId, x: b, y: a } : { scriptId, x: a, y: b };
  }));
  const checks = spec.languages.flatMap((language) => { const c = WORDS_CHECK[language]; return c ? [{ language, clip: at(c.scriptId, spec.sides.a) }] : []; });
  const stimuli = shuffle(wanted, random).map(({ id, scriptId }): Stimulus => { const s = scriptById(scriptId)!, { file, sha256: sum, bytes, durationSec } = made.get(id)!; return { id, scriptId, language: s.language, text: s.text, file, sha256: sum, bytes, durationSec }; });
  const open = { format: "ananta.corpus", version: 1, id: spec.id, kind: spec.kind, createdAt, stimuli, pairs, singles: spec.singles.map((x) => at(x.scriptId, x.condition)), checks } as const;
  const blind = BlindCorpus.parse({ ...open, checksum: await sha256(canonical(open)) });
  const intended = (w: Wanted): DeliveryIntent => (spec.by === "control" && w.condition.voice === "latest" ? w.condition.delivery : scriptById(w.scriptId)!.intended);
  return { blind, key: CorpusKey.parse({
    format: "ananta.corpus-key", version: 1, corpusId: spec.id, corpusChecksum: blind.checksum, sides: spec.sides,
    clips: Object.fromEntries(wanted.map((w) => [w.id, { condition: w.condition, intended: intended(w), by: spec.by === "control" && w.condition.voice === "latest" ? "control" : "wording", generationMs: made.get(w.id)!.generationMs }])),
  }) };
}

/** Everything wrong with a corpus. Empty means every clip is the one that was listed when it was made. */
export async function checkCorpus(blind: BlindCorpus, key: CorpusKey | null, read?: (s: Stimulus) => Promise<ArrayBuffer>): Promise<string[]> {
  const out: string[] = [], { checksum, ...open } = blind, ids = new Set(blind.stimuli.map((s) => s.id));
  if ((await sha256(canonical(open))) !== checksum) out.push("The list of clips was changed after it was made.");
  if (ids.size !== blind.stimuli.length) out.push("A clip is listed twice.");
  if ([...blind.pairs.flatMap((p) => [p.x, p.y]), ...blind.singles, ...blind.checks.map((c) => c.clip)].some((id) => !ids.has(id))) out.push("A question points to a clip that is not listed.");
  for (const s of blind.stimuli) if (scriptById(s.scriptId)?.text !== s.text) out.push(`${s.scriptId} no longer says what was recorded.`);
  if (key && (key.corpusId !== blind.id || key.corpusChecksum !== checksum)) out.push("The key belongs to a different list.");
  if (key && [...ids].some((id) => !key.clips[id])) out.push("The key does not cover every clip.");
  if (read) for (const s of blind.stimuli) {
    const bytes = await read(s).catch(() => null);
    if (!bytes) out.push(`The clip ${s.id} is missing.`);
    else if (bytes.byteLength !== s.bytes || (await sha256(bytes)) !== s.sha256) out.push(`The clip ${s.id} was changed or damaged.`);
  }
  return [...new Set(out)];
}

export type Item =
  | { kind: "single"; id: string; scriptId: string; clip: string }
  | { kind: "pair"; id: string; scriptId: string; first: string; second: string }
  | { kind: "check"; id: string; check: "words"; language: Language; clip: string }
  | { kind: "check"; id: string; check: "reading"; language: Language; clip: null };

/**
 * One listener's questions, in order: single clips first, then pairs, with a check a third and two thirds of the way through the pairs.
 * The seed decides everything. In each language, every pair is played either as listed or the other way round, so each voice opens half of them.
 */
export function itemsOf(blind: BlindCorpus, languages: readonly Language[], seed: number): Item[] {
  const random = rng(seed), of = new Map(blind.stimuli.map((s) => [s.id, s])), chosen = blind.checks.map((c) => c.language).filter((l) => languages.includes(l));
  const singles = shuffle(blind.singles.map((id) => of.get(id)!).filter((s) => languages.includes(s.language)), random).map((s): Item => ({ kind: "single", id: `single:${s.id}`, scriptId: s.scriptId, clip: s.id }));
  const turned = new Map(chosen.map((l) => [l, random() < 0.5]));
  const pairs = shuffle(blind.pairs.filter((p) => languages.includes(of.get(p.x)!.language)), random).map(({ scriptId, x, y }): Item => (turned.get(of.get(x)!.language) ? { kind: "pair", id: `pair:${scriptId}`, scriptId, first: y, second: x } : { kind: "pair", id: `pair:${scriptId}`, scriptId, first: x, second: y }));
  const language = chosen[0], third = Math.ceil(pairs.length / 3);
  if (!language) return [];
  const clip = blind.checks.find((c) => c.language === language)!.clip;
  return [...singles, ...pairs.slice(0, third), { kind: "check", id: "check:words", check: "words", language, clip }, ...pairs.slice(third, third * 2), { kind: "check", id: "check:reading", check: "reading", language, clip: null }, ...pairs.slice(third * 2)];
}

type Common = "item" | "at" | "kind" | "scriptId" | "clip" | "first" | "second" | "check" | "result";
type Sent<T> = T extends unknown ? Omit<T, Common> : never;
export type StudyReply = Sent<StudyAnswer>;

/** Adds the answer to the next question. A question is answered once, and a finished run never changes. */
export function answerItem(run: StudyRun, items: Item[], itemId: string, reply: StudyReply, now = new Date().toISOString()): StudyRun {
  const item = items[run.answers.length];
  if (run.finishedAt || !item || item.id !== itemId) return run;
  const { id, ...place } = item, base = { item: id, at: now, ...reply };
  const answer = (item.kind === "check" ? { ...base, kind: "check", check: item.check, result: resultOf(checkFor(item.check, item.language), (reply as { chose: string }).chose) } : { ...base, ...place }) as StudyAnswer;
  const answers = [...run.answers, answer];
  return { ...run, answers, finishedAt: answers.length === items.length ? now : null };
}

export function newRun(blind: BlindCorpus, about: StudyRun["about"], o: { synthetic: boolean; repeat: boolean; seed?: number; /** The person agreed, and heard the sound check to its end. */ agreed?: boolean }): StudyRun {
  const code = crypto.randomUUID().replaceAll("-", "");
  const at = new Date().toISOString();
  return { schema: "ananta.study-run", id: `r-${code}`, listenerId: `L-${code.slice(0, 6)}`, createdAt: at, finishedAt: null, questionnaire: QUESTIONNAIRE, corpus: { id: blind.id, checksum: blind.checksum, kind: blind.kind },
    seed: o.seed ?? randomSeed(), synthetic: o.synthetic || blind.kind === "rehearsal", repeat: o.repeat, ...(o.agreed && { agreement: { version: AGREEMENT.version, adult: true, soundCheck: true, at } }), about, answers: [] };
}

export async function exportRun(run: StudyRun) {
  const notice = run.synthetic ? "SYNTHETIC. A rehearsal, not a person's answers. It is never counted as a result."
    : `One listener's answers to ${run.corpus.kind === "sample" ? "recordings made earlier with Sarvam's Bulbul" : "AI voices"}. One listener is not a finding.`;
  return { format: "ananta.study", version: 1, exportedAt: new Date().toISOString(), notice, run, checksum: await sha256(canonical(run)) } as const;
}
