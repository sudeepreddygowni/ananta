import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { clipsOf, experimental, pilot } from "@/features/lab/corpus";
import { applyChange, newReview, pairsFor } from "@/features/lab/review";
import { SCRIPT_NOTES } from "@/features/lab/scriptNotes";
import { DELIVERY_SCRIPTS, SCRIPTS } from "@/features/lab/scripts";
import { handle, ProviderError } from "@/lib/http";
import { OwnerReview, ReviewChange, ReviewSheet } from "@/schemas/review";
import { BlindCorpus } from "@/schemas/study";
import { checkOrigin, json, readBody } from "./gateway";
import { PEOPLE } from "./invented";
import { gone, onThisMachine } from "./onThisMachine";

const readJson = async (file: string): Promise<unknown> => JSON.parse(await readFile(file, "utf8"));
const conflict = (message: string) => Response.json({ error: { code: "conflict", message } }, { status: 409 });
const spoken = (spec: ReturnType<typeof pilot>) => new Set(clipsOf(spec).map((w) => w.scriptId));
const NEEDED = spoken(experimental("exp-1")), RECORDED = spoken(pilot("pilot-1"));

type Side = "A" | "B";
type Rows = { rows: { person: string; engine: string; raw?: string }[]; key: Record<string, Record<Side, string>> };
/** The same questions, in the same places, as the sheet written when they were made. Which model wrote them stays in this function. */
function plansOf({ rows, key }: Rows): ReviewSheet["plans"] {
  return PEOPLE.map(({ id, request }) => {
    const side = (s: Side) => (JSON.parse(rows.find((r) => r.person === id && r.engine === key[id]![s])!.raw!) as { questions: { question: string }[] }).questions.map((q) => q.question);
    return { person: id, details: request.details.map((d) => d.text), job: request.job, A: side("A"), B: side("B") };
  });
}
const linesOf = (): ReviewSheet["lines"] => [...SCRIPTS, ...DELIVERY_SCRIPTS].filter((s) => s.draft).map((s) => ({
  scriptId: s.id, language: s.language, text: s.text, delivery: DELIVERY_SCRIPTS.includes(s) ? "Three times: neutral, warm, firm" : s.intended, needed: NEEDED.has(s.id), recorded: RECORDED.has(s.id), ...SCRIPT_NOTES[s.id]!,
}));

/** Reads and saves the owner's private review. Only on this machine, only from its own page. It calls no provider, and no answer key leaves it. */
export async function reviewRoute(req: Request, o: { root?: string; deployed?: boolean } = {}): Promise<Response> {
  if (!onThisMachine(req, o.deployed)) return gone();
  return handle("review", async () => {
    const root = join(/* turbopackIgnore: true */ o.root ?? process.cwd(), "private"), file = join(root, "review", "owner.json"), saving = req.method === "PUT";
    let change: ReviewChange | null = null;
    if (saving) { checkOrigin(req, true); change = json(ReviewChange)(await readBody(req, 16_000)); }

    const saved = await readFile(file, "utf8").catch((e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return null; throw new ProviderError("provider_down"); });
    let review: OwnerReview | null = null;
    if (saved !== null) { try { review = OwnerReview.parse(JSON.parse(saved)); } catch { return conflict("The saved review can't be read, so nothing was changed. It is private/review/owner.json."); } }

    let blind: BlindCorpus, plans: ReviewSheet["plans"], run: string;
    try {
      blind = BlindCorpus.parse(await readJson(join(root, "corpora", "pilot-1", "blind.json")));
      run = review?.run ?? (await readdir(join(root, "plans"))).sort().at(-1)!;
      plans = plansOf((await readJson(join(root, "plans", run, "rows.json"))) as Rows);
    } catch { return gone(); }
    if (review && review.corpus.checksum !== blind.checksum) return conflict("The recordings are not the ones this review was started with, so nothing was changed.");

    const keep = async (next: OwnerReview) => { await mkdir(join(root, "review"), { recursive: true }); await writeFile(`${file}.new`, `${JSON.stringify(OwnerReview.parse(next), null, 1)}\n`); await rename(`${file}.new`, file); return next; };
    review ??= await keep(newReview(blind, run));
    if (change) {
      const out = applyChange(review, change, { blind, people: PEOPLE.map((p) => p.id), at: new Date().toISOString() });
      if (!out.ok) return conflict(out.why);
      review = await keep(out.review);
    }
    const heard = (id: string) => blind.stimuli.find((s) => s.id === id)!, clip = (id: string) => { const { file: at, sha256 } = heard(id); return { file: at, sha256 }; }, { seed, ...shown } = review;
    return Response.json(ReviewSheet.parse({ pairs: pairsFor(blind, seed).map((p) => ({ scriptId: p.scriptId, language: heard(p.first).language, text: heard(p.first).text, first: clip(p.first), second: clip(p.second) })), plans, lines: linesOf(), review: shown }));
  });
}
