// One paid request to Sarvam's latest TTS model, run by hand on the owner's machine. Never part of the site, the tests or CI.
//   npm run smoke:tts                                             checks the settings and shows the estimate; sends nothing
//   npm run smoke:tts -- --price-ceiling=20                       the same, with a price the owner is willing to assume, in credits per 1,000 characters
//   npm run smoke:tts -- --send --max-credits=2 --balance=1100    sends one request, after the owner has approved it
// The record and the audio go to private/smoke/, which Git ignores. This prints no private value.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, root } from "./ts-loader.mjs";

const send = process.argv.includes("--send"), balance = Number(flag("balance")), out = resolve(root, "private/smoke");

if (send && !(balance > 0)) { console.error("Refused. Give the balance the dashboard shows now, as --balance=NUMBER."); process.exit(1); }
if (send && existsSync(out) && readdirSync(out).some((f) => f.endsWith(".json")) && !process.argv.includes("--again")) { console.error("Refused. A request was already recorded in private/smoke. A second one needs a new approval, and --again."); process.exit(1); }

const { smoke } = await import("../src/server/smoke.ts");
const { LatestTtsConfig } = await import("../src/providers/sarvam/latestConfig.ts");
const value = process.env.SARVAM_LATEST_TTS_CONFIG?.trim(), config = value ? LatestTtsConfig.fromEnv(value) : null, ceiling = Number(flag("price-ceiling"));
// The price is not published. An assumed one is used for this test only, and is written into the record as an assumption.
const assumed = config && config.creditsPer1000Chars === null && ceiling > 0 ? ceiling : null;
const latest = assumed ? { ...config, creditsPer1000Chars: assumed } : config;
const at = new Date().toISOString(), name = resolve(out, at.replace(/[:.]/g, "-"));
if (send) { mkdirSync(out, { recursive: true }); writeFileSync(`${name}.json`, JSON.stringify({ at, outcome: "started", balanceBefore: balance }, null, 2)); }
const { audio, raw, ...facts } = await smoke({ apiKey: process.env.SARVAM_API_KEY?.trim() ?? "", latest, fetch, maxCredits: Number(flag("max-credits")), send });
if (send) {
  writeFileSync(`${name}.json`, JSON.stringify({ at, ...facts, assumedCreditsPer1000Chars: assumed, balanceBefore: balance, balanceAfter: null }, null, 2));
  if (audio) writeFileSync(`${name}.wav`, Buffer.from(audio));
  if (raw) writeFileSync(`${name}.raw.txt`, raw);
}
const { warnings, ...shown } = facts;
console.log(JSON.stringify({ ...shown, ...(assumed && { assumedCreditsPer1000Chars: assumed }), ...(warnings && { warnings: warnings.length }), keySet: Boolean(process.env.SARVAM_API_KEY?.trim()) }, null, 2));
if (send) console.log("Now read the balance on the Sarvam dashboard and put it in balanceAfter. That is the only real figure for the cost.");
process.exitCode = facts.outcome === "ok" || facts.outcome === "dry-run" ? 0 : 1;
