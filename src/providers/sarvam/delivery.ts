import { ProviderError } from "@/lib/http";
import { hasMarkup } from "@/lib/markup";
import type { SpeechRequest } from "@/schemas";
import type { LatestTtsConfig } from "./latestConfig";

/**
 * Turns a delivery, one of five fixed words, into what the latest model is sent. This is the only place markup is added, and it
 * comes only from the private configuration. The result goes to the provider and nowhere else: not to the page, storage or logs.
 */
export function compose({ text, delivery, settings }: Pick<SpeechRequest, "text" | "delivery" | "settings">, latest: LatestTtsConfig): { text: string; controls: Record<string, number> } {
  if (hasMarkup(text) || [...latest.reserved].some((c) => text.normalize("NFKC").includes(c))) throw new ProviderError("bad_input", "no");
  const { before, after, controls } = latest.delivery[delivery];
  const spoken = `${before}${text}${after}`;
  if (spoken.length > latest.maxChars) throw new ProviderError("too_large", "no");
  const chosen = Object.fromEntries(Object.entries(settings).filter((x): x is [string, number] => typeof x[1] === "number"));
  return { text: spoken, controls: { ...controls, ...chosen } };
}
