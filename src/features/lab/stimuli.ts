import { encodeWav, matchLoudness } from "@/lib/wav";
import { BlindCorpus, type Stimulus } from "@/schemas/study";
import { sha256 } from "./corpus";

/** The clips for a study: the published sample set, or a set kept on the researcher's own machine. */
export async function loadCorpus(id: string | null): Promise<BlindCorpus | null> {
  if (!id || id === "sample-1") return BlindCorpus.parse((await import("./corpora/sample-1.json")).default);
  if (!/^[a-z0-9-]{1,40}$/.test(id)) return null;
  const res = await fetch(`/api/corpus/${id}/list`);
  return res.ok ? (BlindCorpus.safeParse(await res.json()).data ?? null) : null;
}

const RATE = 24000;
export type Playable = Pick<Stimulus, "file" | "sha256">;
/** Fetches a clip, makes sure it is the one that was listed, and turns it into sound. A changed clip is never played. */
async function sound(s: Playable): Promise<ArrayBuffer> {
  const res = await fetch(s.file);
  if (!res.ok) throw new Error("load");
  const bytes = await res.arrayBuffer();
  if ((await sha256(bytes)) !== s.sha256) throw new Error("changed");
  return encodeWav((await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes)).getChannelData(0), RATE);
}

/** One or two clips, set to the same loudness, with the time this browser took to load them. */
export async function loadClips(stimuli: readonly Playable[]): Promise<{ clips: ArrayBuffer[]; loadMs: number }> {
  const began = performance.now(), wavs = await Promise.all(stimuli.map(sound)), loadMs = Math.round(performance.now() - began);
  const [a, b = a] = wavs as [ArrayBuffer, ArrayBuffer?], matched = matchLoudness(a, b);
  return { clips: matched.slice(0, wavs.length), loadMs };
}
