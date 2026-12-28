// The first live run for “Say it back”: seven small text cases, eight requests, each sent once.
//   npm run sayback                                              lists every request and the most it can cost; sends nothing
//   npm run sayback -- --send --max-credits=N --balance=N        (or --balance=unread) only after the owner has approved these requests (gate G4)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, root } from "./ts-loader.mjs";
import { meter } from "./meter.mjs";

const { runCheckTrial, JOURNEY, CASES } = await import("../src/server/checkTrial.ts");
const stop = (why) => { console.error(`Refused. ${why}`); process.exit(1); };
const send = process.argv.includes("--send"), most = Number(flag("max-credits")), dir = resolve(root, "experiments/check"), out = resolve(dir, `${new Date().toISOString().slice(0, 10)}-first-run.json`), balance = flag("balance") === "unread" ? null : Number(flag("balance")), credits = (rows, key) => (rows.reduce((n, r) => n + r[key], 0) / 1000).toFixed(3);
if (send && !(most > 0)) stop("Give the approved limit, as --max-credits=NUMBER.");
if (send && balance !== null && !(balance > 0)) stop("Give the balance the dashboard shows now, as --balance=NUMBER, or say --balance=unread.");
if (send && existsSync(out)) stop("Today's run is already saved. It is done once.");
const permit = send ? await meter("sayback", "demo", most) : null;
const rows = await runCheckTrial({ send, apiKey: process.env.SARVAM_API_KEY?.trim() ?? "", maxMilli: Math.round(most * 1000) || 0, fetch, ...(permit && { spend: permit.spend }) });
console.table(rows.map((r) => ({ case: r.id, request: r.request, outcome: r.outcome, "most (credits)": r.estimateMilli / 1000, "used (credits)": r.reportedMilli == null ? "" : r.reportedMilli / 1000, "as expected": r.asExpected ?? "", reason: r.reason ?? "" })));
console.log(`${rows.length} requests, at most ${credits(rows, "estimateMilli")} credits. ${send ? "Read the balance on the dashboard now. That is the only real figure." : "Nothing was sent."}`);
// A run that was refused before its first request isn't the run.
if (send && rows.every((r) => r.outcome === "refused")) console.log("Nothing was sent, so nothing was saved.");
else if (send) {
  mkdirSync(dir, { recursive: true }); writeFileSync(out, `${JSON.stringify({ about: "First run of “Say it back” with real models. One attempt each. Expectations were written before it. No fluent reader has checked the wording.", at: new Date().toISOString(), balanceBefore: balance ?? "not read", cases: CASES.map(({ id, why, expect, language, text }) => ({ id, why, expect, language, text })), rows }, null, 2)}\n`);
  console.log(`Saved in ${out}.`);
} else { console.table(JOURNEY.map((r, i) => ({ step: i + 1, request: r.what, "most (credits)": r.milli / 1000 }))); console.log(`The voice journey, done by two people in the app: up to ${JOURNEY.length} requests, at most ${credits(JOURNEY, "milli")} credits. This script never sends it.`); }
await permit?.close(); process.exit();
