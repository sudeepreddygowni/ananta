// Compares Sarvam 105B with an open-weight model on Token Factory at one job: planning an interview. Three invented people, one request each.
//   npm run plans                                                     lists the six requests and their cost; sends nothing
//   npm run plans -- --send --max-credits=N --balance=N               after the owner has approved these six requests
//   npm run plans -- --run=NAME --chose=support:A,student:B,nurse:A   after reading the blind sheet; prints the decision
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { meter } from "./meter.mjs";
import { flag, root } from "./ts-loader.mjs";
import { watching } from "./watch.mjs";

const { runTrial, verdict } = await import("../src/server/planTrial.ts"), { PEOPLE } = await import("../src/server/invented.ts");
const dir = resolve(root, "private/plans"), stop = (why) => { console.error(`Refused. ${why}`); process.exit(1); };

if (flag("run")) {
  if (!/^[\w-]+$/.test(flag("run")) || !existsSync(resolve(dir, flag("run"), "rows.json"))) stop("There is no run with that name.");
  const { rows, key } = JSON.parse(readFileSync(resolve(dir, flag("run"), "rows.json"), "utf8")), chose = flag("chose") ? Object.fromEntries(flag("chose").split(",").map((x) => x.split(":"))) : null;
  if (chose && !PEOPLE.every((p) => ["A", "B"].includes(chose[p.id]))) stop("Choose A or B for each person.");
  const of = (e) => rows.filter((r) => r.engine === e).map((r) => ({ ms: r.ms ?? Infinity, score: r.score ?? { valid: false, invented: 0, forTheJob: 0, detailsUsed: 0 } }));
  console.log(verdict(of("105B"), of("GLM"), chose ? PEOPLE.filter((p) => key[p.id][chose[p.id]] === "GLM").length : null)); process.exit();
}
const send = process.argv.includes("--send"), most = Number(flag("max-credits"));
if (send && !(most > 0)) stop("Give the approved limit, as --max-credits=NUMBER.");
if (send && !(Number(flag("balance")) > 0)) stop("Give the balance the dashboard shows now, as --balance=NUMBER.");
const permit = send ? await meter("plans", "demo", most) : null;
const watch = watching(), rows = await runTrial({ send, apiKey: process.env.SARVAM_API_KEY?.trim() ?? "", maxMilli: Math.round(most * 1000) || 0, fetch: watch.fetch, ...(permit && { spend: permit.spend }) });
console.table(rows.map((r) => ({ person: r.person, model: r.engine, outcome: r.outcome, "most (credits)": r.estimateMilli / 1000, "used (credits)": r.reportedMilli == null ? "" : r.reportedMilli / 1000, ms: r.ms ?? "", ...(r.score ?? {}) })));
console.log(`At most ${(rows.reduce((n, r) => n + r.estimateMilli, 0) / 1000).toFixed(3)} credits. ${send ? "Read the balance on the dashboard now. That is the only real figure." : "Nothing was sent."}`);
if (send) {
  const name = new Date().toISOString().replace(/[:.]/g, "-"), at = resolve(dir, name), key = Object.fromEntries(PEOPLE.map((p) => [p.id, crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? { A: "GLM", B: "105B" } : { A: "105B", B: "GLM" }]));
  mkdirSync(at, { recursive: true }); watch.save(resolve(at, "raw.json"));
  writeFileSync(resolve(at, "rows.json"), JSON.stringify({ at: name, balanceBefore: Number(flag("balance")), rows, key }, null, 2));
  const list = (p, side) => { const r = rows.find((x) => x.person === p.id && x.engine === key[p.id][side]); let q = null; try { q = JSON.parse(r.raw).questions.map((x) => `- ${x.question}`); } catch {} return `### ${side}\n${q?.join("\n") ?? "No usable answer."}\n`; };
  writeFileSync(resolve(at, "blind.md"), PEOPLE.map((p) => `## ${p.id}\n${p.request.details.map((d) => `* ${d.kind}: ${d.text}`).join("\n")}\n\nJob: ${p.request.job}\n\nWhich questions would you rather be asked, to practise for this job?\n\n${list(p, "A")}\n${list(p, "B")}`).join("\n"));
  console.log(`Read private/plans/${name}/blind.md, then: npm run plans -- --run=${name} --chose=support:A,student:B,nurse:A`);
}
await permit?.close(); process.exit();
