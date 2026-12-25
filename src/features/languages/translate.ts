import type { Via } from "@/lib/request";
import type { AnantaStore } from "@/lib/storage/types";
import type { Source } from "@/schemas";
import type { TranslateRequest, TranslateResponse, Translation } from "@/schemas/profile";

/** A name made from everything that changes the wording, and from where it came. */
export async function translationId(r: TranslateRequest, owner: string, source: Source): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([source, r.from, r.to, r.style, r.latin, r.text])));
  return `tr-${owner}-${[...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Reads a kept translation, or asks for one and keeps it. The original is never touched. */
export async function translateLine(store: AnantaStore, ask: (r: TranslateRequest, via: Via) => Promise<TranslateResponse>, r: TranslateRequest, owner: string, via: Via): Promise<TranslateResponse> {
  const id = await translationId(r, owner, via.source), kept: Translation | null = await store.getTranslation(id).catch(() => null);
  if (kept) return { text: kept.text, source: kept.source };
  const got = await ask(r, via);
  await store.saveTranslation({ format: "ananta.translation", id, owner, createdAt: new Date().toISOString(), ...got }).catch(() => {}); // still shown, only not kept
  return got;
}
