import { describeVoice } from "@/features/languages/voices";
import { FIXTURE, type Via } from "@/lib/api";
import type { AudioSource, Capabilities, Condition, Language } from "@/schemas";

export type Voices = Capabilities["voices"];
/** Lab calls are counted together, apart from any conversation. */
export const labVia = (source: AudioSource): Via => (source === "live" ? { source, conversation: "lab" } : FIXTURE);
export const speakerLabel = (c: Pick<Condition, "voice" | "speaker">, language: Language) => (c.voice === "stable" ? describeVoice(language, c.speaker) : c.speaker === "two" ? "Second speaker" : "First speaker");
export const describe = (c: Condition, voices: Voices | null, language?: Language) => {
  const pace = c.settings.pace;
  return `${voices?.find((v) => v.key === c.voice)?.label ?? c.voice}, ${language ? speakerLabel(c, language) : c.speaker === "two" ? "second speaker" : "first speaker"}${c.voice === "latest" ? `, ${c.delivery}` : ""}${pace !== undefined ? `, pace ${pace}` : ""}`;
};
