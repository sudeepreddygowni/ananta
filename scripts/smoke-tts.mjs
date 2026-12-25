// One paid request to the latest checkpoint of Sarvam's TTS model, run by hand on the owner's machine. Never part of the site, the tests or CI.
//   npm run smoke:tts                          shows how many requests it would send, how long, and the cost when it is known. Sends nothing.
//   npm run smoke:tts -- --assume=N            shows the same plan at a guessed price of N credits per 1,000 characters. Only for the plan: it can't be sent with.
//   npm run smoke:tts -- --rehearse            goes through the whole path against a stand-in. Sends nothing, costs nothing.
//   npm run smoke:tts -- --send --max-credits=N --balance=N --approved="the owner's words"
//                                              sends one request. Refused without a price or a planning figure, and without a research budget.
// The full record and the audio go to private/smoke/latest/, which Git ignores, beside a copy with nothing private in it. This prints no private value.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { meter } from "./meter.mjs";
import { flag, root } from "./ts-loader.mjs";

const send = process.argv.includes("--send"), rehearse = process.argv.includes("--rehearse"), balance = Number(flag("balance")), out = resolve(root, "private/smoke/latest");
const assume = Number(flag("assume")) || null; if (send && assume) { console.error("Refused. A guessed price is only for the plan."); process.exit(1); }
if (send && rehearse) { console.error("Refused. Choose --send or --rehearse."); process.exit(1); }
if (send && !(balance > 0)) { console.error("Refused. Give the balance the dashboard shows now, as --balance=NUMBER."); process.exit(1); }
if (send && existsSync(out) && readdirSync(out).some((f) => f.endsWith(".json")) && !process.argv.includes("--again")) { console.error("Refused. A request to this model was already recorded. A second one needs a new approval, and --again."); process.exit(1); }

const { sanitised, smoke } = await import("../src/server/smoke.ts"), { fakeLatest } = await import("../src/providers/mock/latestFake.ts");
const { LatestTtsConfig } = await import("../src/providers/sarvam/latestConfig.ts");
const value = process.env.SARVAM_LATEST_TTS_CONFIG?.trim(), real = value ? LatestTtsConfig.fromEnv(value) : null, latest = rehearse && real ? { ...real, creditsPer1000Chars: 0 } : real;
const options = { apiKey: rehearse ? "rehearsal" : process.env.SARVAM_API_KEY?.trim() ?? "", latest, fetch: rehearse && latest ? fakeLatest(latest) : fetch, maxCredits: rehearse ? 1 : Number(flag("max-credits")), approved: rehearse ? "rehearsal" : flag("approved") };
if (!rehearse) {
  // The plan is always shown, even when the price is missing.
  const plan = await smoke({ ...options, latest: latest && latest.creditsPer1000Chars === null ? { ...latest, creditsPer1000Chars: assume ?? 0 } : latest, send: false });
  console.log(JSON.stringify({ requests: plan.requests ?? 0, characters: plan.chars, language: "English", delivery: "neutral, with nothing added", expected: "WAV, 16-bit mono, 24,000 samples a second",
    estimatedCredits: latest?.creditsPer1000Chars == null && !assume ? "unknown, so nothing can be sent" : plan.estimatedCredits, creditsPer1000Characters: latest?.creditsPer1000Chars ?? assume, canBeSent: latest?.creditsPer1000Chars != null, priceConfirmed: Boolean(latest?.priceConfirmed),
    limit: options.maxCredits || "not given", ifItFails: "Nothing is sent again. After 110 seconds we stop waiting, and a request that may have been billed stays counted in full.", privateSettings: Boolean(latest), keySet: Boolean(options.apiKey) }));
}
const permit = send && latest?.creditsPer1000Chars != null && options.approved?.trim() && options.maxCredits > 0 ? await meter("latest-smoke", "research", options.maxCredits) : null; if (permit) options.spend = permit.spend;
const at = new Date().toISOString(), name = resolve(out, at.replace(/[:.]/g, "-")), started = Boolean(permit);
if (started) { mkdirSync(out, { recursive: true }); writeFileSync(`${name}.json`, JSON.stringify({ at, outcome: "started", balanceBefore: balance }, null, 2)); }
const result = await smoke({ ...options, send: send || rehearse }), { audio, raw, ...facts } = result;
if (started) {
  writeFileSync(`${name}.json`, JSON.stringify({ at, ...facts, approved: options.approved, balanceBefore: balance, balanceAfter: null }, null, 2));
  writeFileSync(`${name}.sanitised.json`, JSON.stringify({ at, ...sanitised(result) }, null, 2));
  if (audio) writeFileSync(`${name}.wav`, Buffer.from(audio));
  if (raw) writeFileSync(`${name}.raw.txt`, raw);
}
console.log(JSON.stringify({ ...sanitised(result), ...(rehearse && { note: "A rehearsal against a stand-in. Nothing was sent, and this says nothing about the model." }) }, null, 2));
if (started) console.log("Now read the balance on the Sarvam dashboard and record it: npm run credits -- --balance=NUMBER. That is the only real figure for the cost.");
await permit?.close();
process.exit(facts.outcome === "ok" || facts.outcome === "dry-run" || (!send && !rehearse) ? 0 : 1);
