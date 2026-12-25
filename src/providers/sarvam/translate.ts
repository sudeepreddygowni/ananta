import { z } from "zod";
import { writtenIn } from "@/features/languages/registry";
import { ProviderError } from "@/lib/http";
import type { Language } from "@/schemas";
import { translateCost } from "@/server/prices";
import type { Translator } from "../types";
import { workBegun, type Client } from "./client";

/** The most Mayura takes in one request. */
const MOST = 1000;
/** Pieces no longer than `most`, cut at the end of a sentence where there is one, then at a space, then anywhere. */
export function splitText(text: string, most = MOST): string[] {
  const parts: string[] = [];
  for (let rest = text.trim(); rest; ) {
    if (rest.length <= most) { parts.push(rest); break; }
    const head = rest.slice(0, most + 1), ends = [...head.matchAll(/[.!?।॥]+(?=\s)/g)].map((m) => m.index + m[0].length).filter((n) => n <= most);
    const cut = ends.at(-1) ?? (head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : most);
    parts.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
  }
  return parts;
}

const Answer = z.object({ translated_text: z.string().trim().min(1) });
/** Mixed Hindi and English is a wording of Hindi, not a language code. As a source, the service works it out. That has not been tried yet. */
const target = (l: Language) => (l === "hi-en" ? "hi-IN" : l), origin = (l: Language) => (l === "hi-en" ? "auto" : l);

export const sarvamTranslator = (client: Client): Translator => ({
  translate: async ({ text, from, to, style, latin }, ctx) => {
    const done: string[] = [];
    let chars = 0;
    for (const input of splitText(text)) {
      const asked = client.post("/translate", {
        input, source_language_code: origin(from), target_language_code: target(to), model: "mayura:v1",
        mode: to === "hi-en" ? "code-mixed" : style === "formal" ? "formal" : "modern-colloquial", ...(latin && { output_script: "roman" }),
      }, Answer, ctx);
      done.push((await (done.length ? workBegun(asked) : asked)).translated_text);
      ctx?.report({ milli: translateCost(chars += input.length) });
    }
    const whole = done.join(" ");
    if (!writtenIn(whole, latin ? "en-IN" : to)) throw new ProviderError("model_invalid");
    return whole;
  },
});
