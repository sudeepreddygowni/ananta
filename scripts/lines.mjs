// Asks Sarvam 105B for hard lines in 20 invented situations, one request each, so that a person can read what it suggests.
//   npm run lines                                                lists the 20 requests and their cost; sends nothing
//   npm run lines -- --send --max-credits=N --balance=N          after the owner has approved these 20 requests
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { meter } from "./meter.mjs";
import { flag, root } from "./ts-loader.mjs";

const { runLines, SITUATIONS } = await import("../src/server/linesTrial.ts");
const stop = (why) => { console.error(`Refused. ${why}`); process.exit(1); };
const send = process.argv.includes("--send"), most = Number(flag("max-credits")), out = resolve(root, `experiments/integration/${new Date().toISOString().slice(0, 10)}-lines.json`);
if (send && !(most > 0)) stop("Give the approved limit, as --max-credits=NUMBER.");
if (send && !(Number(flag("balance")) > 0)) stop("Give the balance the dashboard shows now, as --balance=NUMBER.");
if (send && existsSync(out)) stop("Today's run is already saved. It is done once.");
const permit = send ? await meter("lines", "demo", most) : null;
const rows = await runLines({ send, apiKey: process.env.SARVAM_API_KEY?.trim() ?? "", maxMilli: Math.round(most * 1000) || 0, fetch, ...(permit && { spend: permit.spend }) });
console.table(rows.map((r) => ({ situation: r.id, outcome: r.outcome, "most (credits)": r.estimateMilli / 1000, "used (credits)": r.reportedMilli == null ? "" : r.reportedMilli / 1000, ms: r.ms ?? "", written: r.asked ?? "", usable: r.lines?.length ?? "", reason: r.reason ?? "" })));
console.log(`${rows.length} requests, at most ${(rows.reduce((n, r) => n + r.estimateMilli, 0) / 1000).toFixed(3)} credits. ${send ? "Read the balance on the dashboard now. That is the only real figure." : "Nothing was sent."}`);
if (send) {
  writeFileSync(out, `${JSON.stringify({ about: "Lines suggested by Sarvam 105B for invented situations. One attempt each. Not yet read by a person.", at: new Date().toISOString(), balanceBefore: Number(flag("balance")), rows: rows.map((r) => ({ ...r, situation: SITUATIONS.find((s) => s.id === r.id).request })) }, null, 2)}\n`);
  console.log(`Saved in ${out}. A person reads them: natural, hard to answer, nothing invented. The target is no invented fact, and three usable lines in at least 16 of 20.`);
}
await permit?.close(); process.exit();
