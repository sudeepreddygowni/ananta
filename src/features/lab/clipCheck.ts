import { parseWav } from "@/lib/wav";

/** The limits were set before the full set was made. A clip outside one is reported and kept: docs/16 does not allow rejecting clips. */
const RATE = 24000, QUIET = 0.01, EDGE = 1.5, GAP = 1.2, SLOW = 4, FAST = 30, STEP = 0.02;
export type ClipFacts = { sampleRate: number; seconds: number; peak: number; level: number; clipped: number; lead: number; tail: number; longestGap: number; charsPerSec: number };

/** What arithmetic can say about a clip. It can't tell whether a word is right or a voice sounds natural. Only a person can. */
export function inspectClip(bytes: ArrayBuffer, text: string): { problems: string[]; facts: ClipFacts | null } {
  const wav = parseWav(bytes);
  if (!wav?.samples.length) return { problems: ["It is not a complete sound file."], facts: null };
  const { samples: x, sampleRate, durationSec } = wav, size = Math.round(STEP * sampleRate), loud: number[] = [];
  let peak = 0, sum = 0, clipped = 0, run = 0;
  for (const v of x) { const a = Math.abs(v); peak = Math.max(peak, a); sum += v * v; run = a >= 0.999 ? run + 1 : 0; if (run >= 3) clipped++; }
  for (let i = 0; i < x.length; i += size) { let s = 0; const end = Math.min(x.length, i + size); for (let k = i; k < end; k++) s += x[k]! * x[k]!; loud.push(Math.sqrt(s / (end - i))); }
  const first = loud.findIndex((v) => v > QUIET), last = loud.findLastIndex((v) => v > QUIET), two = (n: number) => Math.round(n * 100) / 100;
  let gap = 0, still = 0;
  for (let i = Math.max(0, first); i <= last; i++) { still = loud[i]! > QUIET ? 0 : still + 1; gap = Math.max(gap, still); }
  const facts: ClipFacts = { sampleRate, seconds: two(durationSec), peak: two(peak), level: Math.round(Math.sqrt(sum / x.length) * 1000) / 1000, clipped, lead: two(Math.max(0, first) * STEP), tail: two((loud.length - 1 - last) * STEP), longestGap: two(gap * STEP), charsPerSec: two(text.length / durationSec) };
  const problems: string[] = [], say = (wrong: boolean, what: string) => { if (wrong) problems.push(what); };
  say(sampleRate !== RATE, `It has ${sampleRate} samples a second, not ${RATE}.`);
  if (first < 0) return { problems: [...problems, "It is silent."], facts };
  say(clipped > 0, `${clipped} samples are clipped.`);
  say(facts.lead > EDGE, `It starts with ${facts.lead} seconds of silence.`); say(facts.tail > EDGE, `It ends with ${facts.tail} seconds of silence.`); say(facts.longestGap > GAP, `It has a gap of ${facts.longestGap} seconds.`);
  say(facts.charsPerSec > FAST, "It is too short for its text."); say(facts.charsPerSec < SLOW, "It is too long for its text."); say(loud.at(-1)! > 0.05, "It ends loudly, so it may be cut off.");
  return { problems, facts };
}
