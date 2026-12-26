// Prepares live access for the public site, and checks it. Never contacts Vercel or Sarvam, and never prints a value.
//   npm run production -- prepare    writes new secrets and small limits to private/production.env, once
//   npm run production -- check      says what is ready and what still blocks it
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { root } from "./ts-loader.mjs";

const file = resolve(root, "private/production.env"), local = process.env, what = process.argv[2] ?? "check";
if (what === "prepare") {
  if (existsSync(file)) { console.error("private/production.env already exists. Delete it yourself if you want new secrets."); process.exit(1); }
  // Its own secrets, so a leaked development code opens nothing on the public site.
  writeFileSync(file, ["# For Vercel, Production only, every one marked sensitive. Not active until the owner approves it.", "ANANTA_PROVIDER_MODE=live", "ANANTA_LIVE_ENABLED=true",
    `ANANTA_SESSION_SECRET="${randomBytes(48).toString("base64url")}"`, `ANANTA_DEMO_CODE="${randomBytes(15).toString("base64url")}"`, "# Counts everything already spent through the shared database, development included.",
    "# So: what npm run db -- status counts on the day, plus 60 for the judges. Set it then.", "ANANTA_GLOBAL_BUDGET_CREDITS=", "ANANTA_ACCESS_BUDGET_CREDITS=15", "ANANTA_SESSION_BUDGET_CREDITS=10", "ANANTA_REQUEST_BUDGET_CREDITS=1", "# The owner adds a separate Sarvam key here, so it can be revoked alone.", "SARVAM_API_KEY=", ""].join("\n"), { mode: 0o600 });
  console.log("Wrote private/production.env. Next: npm run db -- app-role");
  process.exit(0);
}
if (!existsSync(file)) { console.error("There is no private/production.env. Run: npm run production -- prepare"); process.exit(1); }

const { liveConfig } = await import("../src/server/config.ts"), { LIVE_SCOPE } = await import("../src/providers/registry.ts"), { connectStore } = await import("../src/server/deps.ts");
const env = parseEnv(readFileSync(file, "utf8")), status = liveConfig(env), rows = [];
const say = (ok, name, fix) => rows.push(`${ok ? "ready  " : "BLOCKED"}  ${name}${ok ? "" : `: ${fix}`}`);
const needs = status.ready ? [] : status.missing;
say(!needs.length, "settings", `missing or malformed: ${needs.join(", ")}`);
say(["ANANTA_SESSION_SECRET", "ANANTA_DEMO_CODE"].every((k) => env[k] && env[k] !== local[k]), "secrets differ from this machine's", "make new ones");
say(!env.SARVAM_API_KEY || env.SARVAM_API_KEY !== local.SARVAM_API_KEY, "Sarvam key is not the development key", "create a separate key");
say(!env.SARVAM_LATEST_TTS_CONFIG, "the latest checkpoint of Sarvam's TTS model is left out", "remove it until its price and public use are confirmed");
try {
  const own = new URL(env.ANANTA_DATABASE_URL ?? ""); say(own.username === "ananta_app", "the site has its own limited database user", "run npm run db -- app-role");
  const store = await connectStore({ ANANTA_DATABASE_URL: env.ANANTA_DATABASE_URL }), s = await store.summary();
  say(s.usedMilli < Number(env.ANANTA_GLOBAL_BUDGET_CREDITS) * 1000, `database answers, ${s.usedMilli / 1000} of ${env.ANANTA_GLOBAL_BUDGET_CREDITS} credits counted`, "the budget is already used");
} catch { say(false, "database", "it could not be reached with these settings"); }
say(LIVE_SCOPE === "all", "code allows the public site", "LIVE_SCOPE is local. Only the owner's yes changes it");
console.log(rows.join("\n")); process.exit(0);
