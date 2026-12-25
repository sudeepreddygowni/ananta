// Where the credits went. Reads the shared counter and the balances the owner has read on the dashboard. Sends nothing to Sarvam.
//   npm run credits                                 the whole ledger
//   npm run credits -- --import                     adds db/history to the counter. Each entry is added once.
//   npm run credits -- --balance=N --note="..."     records a balance read on the dashboard now
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, root } from "./ts-loader.mjs";

const START = 1100, readings = resolve(root, "private/credits/balances.jsonl"), url = process.env.ANANTA_DATABASE_URL?.trim(), { budgets } = await import("../src/server/config.ts"), { importHistory, ledgerOf } = await import("../src/server/usage/ledger.ts");
const history = readdirSync(resolve(root, "db/history")).sort().flatMap((f) => JSON.parse(readFileSync(resolve(root, "db/history", f), "utf8")));
if (flag("balance") !== undefined) {
  const balance = Number(flag("balance")); if (!(balance >= 0)) { console.error("Refused. --balance needs a number."); process.exit(1); }
  mkdirSync(resolve(root, "private/credits"), { recursive: true }); appendFileSync(readings, `${JSON.stringify({ at: flag("at") ?? new Date().toISOString(), balance, note: flag("note") ?? "" })}\n`);
}
if (!/^postgres/.test(url ?? "")) { console.error("ANANTA_DATABASE_URL does not name a shared database."); process.exit(1); }
const { default: { Client } } = await import("pg"), db = new Client({ connectionString: url, connectionTimeoutMillis: 10_000, query_timeout: 10_000 });
try {
  await db.connect();
  if (process.argv.includes("--import")) console.log(`Added ${(await importHistory(db, history)) / 1000} credits of earlier spending.`);
  const l = await ledgerOf(db), b = budgets(process.env), c = (milli) => Math.round(milli) / 1000, last = existsSync(readings) ? readFileSync(readings, "utf8").trim().split("\n").map((x) => JSON.parse(x)).sort((x, y) => (x.at < y.at ? -1 : 1)).at(-1) : null;
  const by = (basis) => c(history.filter((h) => h.basis === basis).reduce((n, h) => n + h.milli, 0)), confirmed = last ? Math.round((START - last.balance) * 1000) / 1000 : null;
  console.log(JSON.stringify({
    confirmedByProvider: last ? { spent: confirmed, balance: last.balance, readAt: last.at } : "no balance has been recorded",
    counted: { total: c(l.countedMilli), requestByRequest: c(l.appMilli), earlier: c(l.historyMilli), heldNow: c(l.heldMilli) },
    earlierByEvidence: { recorded: by("recorded"), measured: by("measured"), estimated: by("estimated"), remainder: by("remainder") },
    difference: confirmed === null ? null : Math.round((c(l.countedMilli) - confirmed) * 1000) / 1000,
    left: b ? { development: c(b.developmentMilli - (l.byKind.demo ?? 0)), research: c(b.researchMilli - (l.byKind.research ?? 0)), total: c(b.totalMilli - l.countedMilli) } : "the budget settings do not fit together",
  }, null, 2));
  if (confirmed !== null && l.countedMilli / 1000 < confirmed - 0.05) { console.log("NOTICE: the provider shows more spending than we counted. Find out why before anything else is sent."); process.exitCode = 1; }
} catch (e) { console.error(`The shared counter did not answer (${e.code ?? "unknown"}).`); process.exitCode = 1; } finally { await db.end().catch(() => {}); }
