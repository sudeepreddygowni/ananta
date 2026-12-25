import { withoutDirections } from "@/lib/markup";
import { ModelTurn } from "@/schemas";

const LIMIT = 400;

/** Turns raw model text into a validated turn. Never throws. */
export function parseModelTurn(raw: string): { ok: true; turn: ModelTurn } | { ok: false; reason: string } {
  const from = raw.indexOf("{");
  const to = raw.lastIndexOf("}");
  if (from < 0 || to <= from) return { ok: false, reason: "no JSON object" };
  let data: unknown;
  try { data = JSON.parse(raw.slice(from, to + 1)); } catch { return { ok: false, reason: "invalid JSON" }; }
  if (data && typeof data === "object" && "dialogue" in data && typeof data.dialogue === "string") {
    const said = withoutDirections(data.dialogue);
    data = { ...data, dialogue: said.length > LIMIT ? cutAtSentence(said) : said };
  }
  const parsed = ModelTurn.safeParse(data);
  return parsed.success ? { ok: true, turn: parsed.data } : { ok: false, reason: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}

/** Last sentence end within the limit, including the Devanagari danda. Returns the text unchanged when there is none. */
function cutAtSentence(text: string): string {
  const head = text.slice(0, LIMIT);
  const end = Math.max(...[".", "!", "?", "।"].map((c) => head.lastIndexOf(c)));
  return end > 0 ? head.slice(0, end + 1) : text;
}
