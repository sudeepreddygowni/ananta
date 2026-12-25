import { z } from "zod";
import { ProviderError } from "@/lib/http";
import { parseWav } from "@/lib/wav";
import { Language, Speaker, type Capabilities } from "@/schemas";
import { listenCost, speakCost } from "@/server/prices";
import type { SpeechRecognizer, SpeechSynth } from "../types";
import type { Client } from "./client";
import { compose } from "./delivery";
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

/** Documented v4 Flash voice names, two for each language, chosen for conversation. The names and what Sarvam says about them are in features/languages/voices.ts. */
export const VOICES: Record<Language, [one: string, two: string]> = {
  "en-IN": ["roopa_en_conversational", "shubh_en_recovery"], "hi-IN": ["kavya_hi_conversational", "mohit_hi_conversational"], "hi-en": ["ishita_enhi_companion", "shubh_enhi_companion"],
  "te-IN": ["kavitha_te_conversation", "tarun_te_narration"], "ta-IN": ["nila_ta_customer", "arun_ta_customer"], "kn-IN": ["chaitra_kn_conversation", "chetan_kn_conversation"],
  "ml-IN": ["anagha_ml_companion", "midhun_ml_companion"], "bn-IN": ["roopa_bn_conversational", "arnab_bn_conversation"], "mr-IN": ["ishita_mr_conversational", "nilesh_mr_conversation"],
  "gu-IN": ["pooja_gu_conversational", "bhavik_gu_conversation"], "pa-IN": ["harpreet_pa_narration", "anand_pa_conversation"], "od-IN": ["rashmita_or_companion", "niranjan_or_companion"],
};
const nth = (s: Speaker | undefined) => (s === "two" ? 1 : 0);
const at = (value: unknown, path: string | undefined) => path?.split(".").reduce<unknown>((v, key) => (v && typeof v === "object" ? (v as Record<string, unknown>)[key] : undefined), value);
const spoken = (l: Language) => (l === "hi-en" ? "hi-IN" : l);

export const sarvamSynth = (client: Client, latest: LatestTtsConfig | null): SpeechSynth => {
  const voices: Capabilities["voices"] = [
    { key: "stable", label: "Bulbul", note: "Sarvam's released speech model.", languages: Language.options, controls: [{ id: "pace", label: "Pace", min: 0.5, max: 2, step: 0.05, default: 1, note: "Documented control. Speaks faster or slower." }] },
    ...(latest ? [{ key: "latest" as const, label: "The latest checkpoint of Sarvam's TTS model", note: "Controls have neutral names on purpose.",
      // Without a price no budget can protect it, so the server would refuse every call.
      ...(latest.creditsPer1000Chars === null && { closed: "Its price is not confirmed, so it is not open yet." }), languages: Language.options.filter((l) => latest.voices[l]),
      sameSpeaker: Language.options.flatMap((language) => Speaker.options.filter((s) => latest.voices[language]?.[nth(s)] === VOICES[language][nth(s)]).map((speaker) => ({ language, speaker }))), controls: latest.controls.map(({ id, label, min, max, step, default: d }) => ({ id, label, min, max, step, default: d, note: "Not yet checked by listening." })) }] : []),
  ];
  return {
    capabilities: () => voices,
    synthesize: async (input, ctx) => {
      const { text, language, voice, settings } = input, pick = nth(input.speaker);
      let audio: unknown, chars = text.length;
      if (voice === "stable") {
        const res = await client.post("/text-to-speech", {
          model: "bulbul:v4-flash", text: text.replace(/(r)ésumé/gi, "$1esume") /* heard spelled out as letters when accented */, language_code: spoken(language), speaker: VOICES[language][pick], ...(settings.pace !== undefined && { pace: settings.pace }), speech_sample_rate: 24000, output_audio_codec: "wav",
        }, z.object({ audios: z.array(z.string()).min(1) }), ctx);
        audio = res.audios[0];
      } else {
        if (!latest) throw new ProviderError("live_off");
        const speaker = latest.voices[language]?.[pick];
        if (!speaker) throw new ProviderError("unsupported_language");
        const { fields: f } = latest, say = compose(input, latest);
        chars = say.text.length;
        const res = await client.post(latest.url, {
          ...latest.fixed, [f.text]: say.text, [f.language]: spoken(language), [f.voice]: speaker, [f.model]: latest.model,
          ...Object.fromEntries(latest.controls.filter((c) => say.controls[c.id] !== undefined).map((c) => [c.field, say.controls[c.id]])),
        }, z.unknown(), ctx).catch((e: unknown) => { throw e instanceof ProviderError && e.status === 422 ? new ProviderError("voice_off", "no") : e; }); // documented: the account does not have this model
        audio = at(res, latest.audioPath);
        const id = at(res, latest.requestIdPath), warnings = at(res, latest.warningsPath);
        ctx?.note?.({ ...(typeof id === "string" && /^[\w-]{1,80}$/.test(id) && { providerRequestId: id }), warnings: Array.isArray(warnings) ? warnings.map((w) => (typeof w === "string" ? w : JSON.stringify(w))) : [] });
      }
      const cost = speakCost(chars, voice, latest);
      if (cost !== null) ctx?.report({ milli: cost });
      const bytes = typeof audio === "string" ? Buffer.from(audio, "base64") : null;
      const wav = bytes ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : null;
      if (!wav || !parseWav(wav)) throw new ProviderError("model_invalid");
      return wav;
    },
  };
};
