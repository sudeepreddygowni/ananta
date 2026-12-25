import { z } from "zod";
import { ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { Language, type Capabilities } from "@/schemas";
import { listenCost, speakCost } from "@/server/prices";
import type { SpeechRecognizer, SpeechSynth } from "../types";
import type { Client } from "./client";
import type { LatestTtsConfig } from "./latestConfig";

const Heard = z.object({ transcript: z.string(), language_code: z.string().nullish() });

export const sarvamRecognizer = (client: Client): SpeechRecognizer => ({
  transcribe: async ({ wav, durationSec, settings: { language } }, ctx) => {
    const form = new FormData(), mixed = language === "hi-en";
    form.set("file", new File([wav], "reply.wav", { type: "audio/wav" }));
    form.set("model", "saaras:v4");
    form.set("mode", mixed ? "codemix" : "transcribe");
    form.set("language_code", mixed ? "unknown" : language);
    const heard = await client.post("/speech-to-text", form, Heard, ctx);
    ctx?.report({ milli: listenCost(durationSec) });
    const text = heard.transcript.trim(), code = Language.safeParse(heard.language_code);
    if (!text) throw new ProviderError("bad_input");
    return { text: text.slice(0, 1200), languageCode: code.success ? code.data : null };
  },
});

/** Documented v4 Flash voice names. Nobody on this project has heard them yet. */
export const VOICES: Record<Language, string> = {
  "en-IN": "roopa_en_conversational", "hi-IN": "kavya_hi_conversational", "hi-en": "ishita_enhi_companion", "te-IN": "kavitha_te_conversation", "ta-IN": "nila_ta_customer",
  "kn-IN": "chaitra_kn_conversation", "ml-IN": "anagha_ml_companion", "bn-IN": "roopa_bn_conversational", "mr-IN": "ishita_mr_conversational", "gu-IN": "pooja_gu_conversational",
  "pa-IN": "anand_pa_conversation", "od-IN": "rashmita_or_companion",
};
const spoken = (l: Language) => (l === "hi-en" ? "hi-IN" : l);

export const sarvamSynth = (client: Client, latest: LatestTtsConfig | null): SpeechSynth => {
  const voices: Capabilities["voices"] = [
    { key: "stable", label: "Bulbul", note: "Sarvam's released speech model.", controls: [{ id: "pace", label: "Pace", min: 0.5, max: 2, step: 0.05, default: 1, note: "Documented control. Speaks faster or slower." }] },
    ...(latest ? [{ key: "latest" as const, label: "Sarvam's latest TTS model", note: "Controls have neutral names on purpose.", controls: latest.controls.map(({ id, label, min, max, step, default: d }) => ({ id, label, min, max, step, default: d, note: "Not yet checked by listening." })) }] : []),
  ];
  return {
    capabilities: () => voices,
    synthesize: async ({ text, language, voice, settings }, ctx) => {
      let audio: unknown;
      if (voice === "stable") {
        const res = await client.post("/text-to-speech", {
          model: "bulbul:v4-flash", text, language_code: spoken(language), speaker: VOICES[language], ...(settings.pace !== undefined && { pace: settings.pace }), speech_sample_rate: 24000, output_audio_codec: "wav",
        }, z.object({ audios: z.array(z.string()).min(1) }), ctx);
        audio = res.audios[0];
      } else {
        if (!latest) throw new ProviderError("live_off");
        const speaker = latest.voices[language]?.[0];
        if (!speaker) throw new ProviderError("unsupported_language");
        if (text.length > latest.maxChars) throw new ProviderError("too_large");
        const { fields: f } = latest;
        const res = await client.post(latest.url, {
          [f.text]: text, [f.language]: spoken(language), [f.voice]: speaker, [f.model]: latest.model,
          ...Object.fromEntries(latest.controls.filter((c) => settings[c.id] !== undefined).map((c) => [c.field, settings[c.id]])),
        }, z.unknown(), ctx);
        audio = latest.audioPath.split(".").reduce<unknown>((at, key) => (at && typeof at === "object" ? (at as Record<string, unknown>)[key] : undefined), res);
      }
      const cost = speakCost(text.length, voice, latest);
      if (cost !== null) ctx?.report({ milli: cost });
      const bytes = typeof audio === "string" ? Buffer.from(audio, "base64") : null;
      const wav = bytes ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : null;
      if (!wav || !parseWav(wav)) throw new ProviderError("model_invalid");
      return wav;
    },
  };
};
