import type { Language, Settings, Speaker, VoiceKey } from "@/schemas";
import { hash } from "./rng";
import made from "./recordings.json" with { type: "json" };
import { encodeWav } from "./wav";

/**
 * Real speech for the sample version, recorded once with Sarvam's Bulbul (npm run record) and kept in public/voice.
 * A line that was not recorded is not spoken. Nothing else is ever played in its place: no tone, and no other voice.
 */
const clips: Record<string, number> = made.clips;
export type Said = { text: string; language: Language; voice?: VoiceKey; speaker?: Speaker; settings?: Settings };

/** Names a recording by exactly what is said, in which language, by which speaker. Change a word and it is a different recording. */
export const clipId = ({ text, language, speaker = "one" }: Said) => `${hash(`${language}|${speaker}|${text}`).toString(36)}-${hash(`${text}|${speaker}|${language}`).toString(36)}`;

/** The recordings that together say this line, in order. A line can be one recording, or two sentences recorded apart. Null when any word is missing. */
export function recordingOf(line: Said): string[] | null {
  // These were made with Bulbul at its normal pace, so they can't stand for anything else.
  if (line.voice === "latest" || Object.keys(line.settings ?? {}).length) return null;
  const whole = clipId(line);
  if (whole in clips) return [whole];
  for (const { index } of line.text.matchAll(/(?<=[.!?।]) /g)) {
    const parts = [line.text.slice(0, index), line.text.slice(index + 1)].map((text) => clipId({ ...line, text }));
    if (parts.every((p) => p in clips)) return parts;
  }
  return null;
}

const RATE = 24000, GAP = 0.22;

async function samplesOf(id: string): Promise<Float32Array> {
  const res = await fetch(`/voice/${id}.mp3`);
  if (!res.ok) throw new Error("The recording didn't load.");
  return (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await res.arrayBuffer())).getChannelData(0);
}

/** The recorded line as a WAV file, like every other clip in the app. */
export async function playRecording(line: Said): Promise<ArrayBuffer> {
  const ids = recordingOf(line);
  if (!ids) throw new Error("not recorded");
  const parts = await Promise.all(ids.map(samplesOf)), gap = Math.round(GAP * RATE);
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, gap * (parts.length - 1)));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length + gap; }
  return encodeWav(out, RATE);
}
