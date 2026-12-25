// First real requests to Sarvam's released models, run by hand on the owner's machine. Never part of the site, the tests or CI.
//   npm run smoke                                              lists every case with its estimate; sends nothing
//   npm run smoke -- --ecosystem                               the same for translation, documents, Dictate and planning
//   npm run smoke -- --send --only=speak-en,hear-en --max-credits=0.5 --balance=1100    after the owner has approved those cases
// Each case is one request and is never repeated on its own. Records go to private/smoke/, which Git ignores.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { meter } from "./meter.mjs";
import { flag, root } from "./ts-loader.mjs";
import { watching } from "./watch.mjs";

const { CASES: FIRST, ECOSYSTEM, runCase } = await import("../src/server/matrix.ts");
const CASES = process.argv.includes("--ecosystem") ? ECOSYSTEM : flag("only") ? [...FIRST, ...ECOSYSTEM] : FIRST;
const send = process.argv.includes("--send"), only = flag("only")?.split(","), balance = Number(flag("balance")), out = resolve(root, "private/smoke");
const chosen = only ? CASES.filter((c) => only.includes(c.id)) : CASES;
const stop = (why) => { console.error(`Refused. ${why}`); process.exit(1); };
if (only && chosen.length !== only.length) stop("--only names a case that does not exist.");
if (send && !only) stop("Name the approved cases with --only.");
if (send && !(balance > 0)) stop("Give the balance the dashboard shows now, as --balance=NUMBER.");
if (send && !(Number(flag("max-credits")) > 0)) stop("Give the approved limit, as --max-credits=NUMBER.");
if (send) mkdirSync(out, { recursive: true });
const permit = send ? await meter("smoke", "demo", Number(flag("max-credits"))) : null;

const wavOf = (id) => resolve(out, `${id}.wav`);
const audio = (id) => { if (!existsSync(wavOf(id))) return null; const b = readFileSync(wavOf(id)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const file = (name) => { const b = readFileSync(resolve(root, "experiments/ecosystem", name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let left = Math.round(Number(flag("max-credits")) * 1000) || 0, total = 0;
const rows = [], watch = watching();
for (const c of chosen) {
  const record = resolve(out, `${c.id}.json`);
  if (send && existsSync(record) && !process.argv.includes("--again")) { rows.push({ case: c.id, outcome: "skipped, already run once" }); continue; }
  const at = new Date().toISOString();
  if (send) writeFileSync(record, JSON.stringify({ at, ...c, outcome: "started" }, null, 2));
  const { audio: wav, ...r } = await runCase(c, { apiKey: process.env.SARVAM_API_KEY?.trim() ?? "", latest: null, fetch: watch.fetch, send, maxMilli: left, audio, file, ...(permit && { spend: permit.spend }) });
  if (send) { watch.save(resolve(out, "raw", `${c.id}.json`)); writeFileSync(record, JSON.stringify({ at, ...r }, null, 2)); if (wav) writeFileSync(wavOf(c.id), Buffer.from(wav)); }
  if (r.outcome === "ok" || r.outcome === "failed") left -= r.reportedMilli ?? r.estimateMilli; // a failure may have been billed
  total += r.estimateMilli;
  rows.push({ case: c.id, language: c.language, service: c.service, outcome: r.outcome, "estimate (credits)": r.estimateMilli / 1000, "reported (credits)": r.reportedMilli == null ? "" : r.reportedMilli / 1000, status: r.status ?? "", ms: r.latencyMs ?? "", valid: r.valid ?? "", reason: r.reason ?? "" });
  if (r.outcome === "failed" && r.reason === "no_credits") { console.error("Stopped: the key was refused or the balance is empty."); break; }
}
console.table(rows);
console.log(`Estimated total ${(total / 1000).toFixed(3)} credits. ${send ? "Now read the balance on the dashboard. That is the only real figure for the cost." : "Nothing was sent."}`);
await permit?.close(); process.exit();
