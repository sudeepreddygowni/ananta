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
    data = { ...data, dialogue: said.length > LIMIT ? cutAtSentence(said) : said, ...("proposal" in data && { proposal: shortLists(data.proposal) }) };
  }
  const parsed = ModelTurn.safeParse(data);
  return parsed.success ? { ok: true, turn: parsed.data } : { ok: false, reason: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}

/** Real models list more than they are asked for. Extra notes are dropped here, so they never cost the person a good reply. */
function shortLists(p: unknown): unknown {
  if (!p || typeof p !== "object") return p;
  const { topicsCovered: topics, newFacts: facts } = p as Record<string, unknown>, fact = ModelTurn.shape.proposal.shape.newFacts.element;
  return { ...p, ...(Array.isArray(topics) && { topicsCovered: topics.slice(0, 4) }), ...(Array.isArray(facts) && { newFacts: facts.filter((f) => fact.safeParse(f).success).slice(0, 3) }) };
}

/** What a turn does when the model did not say: nothing. */
const QUIET: ModelTurn["proposal"] = { patienceDelta: 0, trustDelta: 0, topicsCovered: [], newFacts: [], offerLpa: null, reasonGiven: null, userDecision: "none", wantsToEnd: false };

/**
 * A broken answer often still holds a whole spoken line, and it has been paid for. This keeps the line and every part that is right,
 * and lets the rest change nothing. Null when there is no complete line. Never asks the model again.
 */
export function rescueTurn(raw: string): ModelTurn | null {
  let data: Record<string, unknown> = {};
  try { const whole: unknown = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)); if (whole && typeof whole === "object") data = whole as Record<string, unknown>; }
  catch { const line = /"dialogue"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(raw); if (line) try { data = { dialogue: JSON.parse(line[1]!) }; } catch { return null; } }
  const proposal = shortLists(data.proposal && typeof data.proposal === "object" ? data.proposal : {}) as Record<string, unknown>, shape = ModelTurn.shape;
  const right = Object.fromEntries(Object.entries(shape.proposal.shape).flatMap(([key, rule]) => { const r = rule.safeParse(proposal[key]); return r.success ? [[key, r.data]] : []; }));
  const delivery = shape.delivery.safeParse(data.delivery), intent = shape.followUpIntent.safeParse(data.followUpIntent);
  const parsed = parseModelTurn(JSON.stringify({ dialogue: data.dialogue, delivery: delivery.data ?? "neutral", followUpIntent: intent.data ?? "probe", proposal: { ...QUIET, ...right } }));
  return parsed.ok ? parsed.turn : null;
}

/** True when a line is nearly all the person's own words. Compares letter pairs, so spelling variants of one word don't hide it. */
export function echoes(line: string, reply: string): boolean {
  const pairs = (t: string) => { const x = t.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ""); return Array.from({ length: Math.max(0, x.length - 1) }, (_, i) => x.slice(i, i + 2)); };
  const a = pairs(line), b = pairs(reply);
  if (a.length < 12) return false; // "Yes?" after "Yes." is a fair answer
  const left = new Map<string, number>();
  for (const p of b) left.set(p, (left.get(p) ?? 0) + 1);
  const shared = a.filter((p) => { const n = left.get(p) ?? 0; if (n) left.set(p, n - 1); return n > 0; }).length;
  return (2 * shared) / (a.length + b.length) > 0.8;
}

/** Last sentence end within the limit, including the Devanagari danda. Returns the text unchanged when there is none. */
function cutAtSentence(text: string): string {
  const head = text.slice(0, LIMIT);
  const end = Math.max(...[".", "!", "?", "।"].map((c) => head.lastIndexOf(c)));
  return end > 0 ? head.slice(0, end + 1) : text;
}
