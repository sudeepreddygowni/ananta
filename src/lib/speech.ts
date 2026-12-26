import type { ConversationNode, DeliveryIntent, Language, Settings, Speaker, SpeechVariant, VoiceKey } from "@/schemas";
import { askSpeech, type Via } from "./api";
import { recordingOf } from "./recordings";
import { hash } from "./rng";
import { getStore } from "./storage";
import { parseWav } from "./wav";

type Line = { text: string; language: Language; voice: VoiceKey; speaker?: Speaker; delivery: DeliveryIntent; settings: Settings };
/** Audio belongs to one owner (a session, an experiment or a test), so deleting the owner deletes its audio. */
export const audioKey = (owner: string, l: Line) => `${owner}:${hash(JSON.stringify([l.text, l.language, l.voice, l.delivery, l.settings, ...(l.speaker === "two" ? ["two"] : [])])).toString(36)}`;

/** The server makes one voice at a time for each person, so live lines wait here for the one before. */
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(work: () => Promise<T>): Promise<T> => { const mine = queue.then(work, work); queue = mine.catch(() => {}); return mine; };

/** Whether this line can be heard at all. Live voices can say anything; the sample version has only what was recorded. */
export const canHear = (line: Pick<Line, "text" | "language" | "voice" | "speaker">, via: Via) => via.source === "live" || recordingOf(line) !== null;
/** The clip kept for a turn in the voice now chosen. Tones saved by older versions don't count. */
export const clipOf = (node: ConversationNode, voice: VoiceKey) => node.speech.find((v) => v.voice === voice && v.delivery === node.character.delivery && v.source !== "fixture");

/** Fetches a line's audio once and keeps it for replay. */
export async function speak(owner: string, line: Line, via: Via): Promise<Omit<SpeechVariant, "id"> & { bytes: ArrayBuffer; costMilli: number }> {
  const key = audioKey(owner, line);
  const made = await (via.source === "live" ? inTurn(() => askSpeech(line, via)) : askSpeech(line, via));
  const wav = parseWav(made.bytes);
  if (!wav) throw new Error("bad audio");
  await (await getStore()).putAudio(key, owner, made.bytes);
  return { voice: line.voice, delivery: line.delivery, settings: line.settings, audioKey: key, chars: line.text.length, audioSec: Math.round(wav.durationSec * 100) / 100, latencyMs: made.latencyMs, source: made.source, costMilli: made.costMilli, bytes: made.bytes };
}

/** Audio for a stored line: from this browser when we have it, otherwise made again. */
export async function lineAudio(sessionId: string, node: ConversationNode, language: Language, voice: VoiceKey, speaker: Speaker, via: Via, onMade: (v: SpeechVariant) => Promise<void>): Promise<ArrayBuffer> {
  const known = clipOf(node, voice);
  const saved = known && (await (await getStore()).getAudio(known.audioKey));
  if (saved) return saved;
  const { bytes, costMilli, ...clip } = await speak(sessionId, { text: node.character.text, language, voice, speaker, delivery: node.character.delivery, settings: {} }, via);
  const variant = { ...clip, ...(costMilli && { credits: costMilli / 1000 }) };
  if (!known) await onMade({ id: crypto.randomUUID(), ...variant });
  return bytes;
}

/** A line that belongs to no conversation, such as one being rehearsed. It is fetched once and kept with its owner. */
export async function sayLine(owner: string, line: Line, via: Via): Promise<ArrayBuffer> {
  return (await (await getStore()).getAudio(audioKey(owner, line))) ?? (await speak(owner, line, via)).bytes;
}
