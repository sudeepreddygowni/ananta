// Opens Sarvam's latest TTS model once the provider has confirmed what it costs. Sends nothing and prints no private value.
//   npm run latest                                          shows what is ready
//   npm run latest -- --price=N --source="who said so"      records a confirmed price, in credits per 1,000 characters
//   npm run latest -- --free --source="who said so"         records a confirmed free allowance
//   npm run latest -- --close                               forgets the price, which closes the voice again
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, root } from "./ts-loader.mjs";

const { LatestTtsConfig } = await import("../src/providers/sarvam/latestConfig.ts");
const name = "SARVAM_LATEST_TTS_CONFIG", file = resolve(root, ".env.local"), has = (x) => process.argv.includes(x), config = LatestTtsConfig.fromEnv(process.env[name] ?? "");
if (!config) { console.error(`${name} is missing or does not fit its shape.`); process.exit(1); }

const price = has("--close") ? null : has("--free") ? 0 : flag("price") !== undefined ? Number(flag("price")) : undefined, source = flag("source")?.trim();
if (price !== undefined) {
  if (price !== null && !(Number.isFinite(price) && price >= 0 && price <= 1000)) { console.error("Refused. The price must be a number of credits per 1,000 characters."); process.exit(1); }
  if (price === 0 && !has("--free")) { console.error("Refused. Use --free for a confirmed free allowance."); process.exit(1); }
  if (price !== null && !source) { console.error('Refused. Say where the price was confirmed, as --source="...".'); process.exit(1); }
  const value = Buffer.from(JSON.stringify({ ...config, creditsPer1000Chars: price })).toString("base64"), text = readFileSync(file, "utf8"), line = new RegExp(`^${name}=.*$`, "m");
  if (!LatestTtsConfig.fromEnv(value) || !line.test(text)) { console.error("The setting could not be changed safely, so nothing was."); process.exit(1); }
  writeFileSync(file, text.replace(line, () => `${name}="${value}"`)); chmodSync(file, 0o600); config.creditsPer1000Chars = price;
  writeFileSync(resolve(root, "private/latest-price.json"), JSON.stringify({ at: new Date().toISOString(), creditsPer1000Chars: price, source: source ?? null }, null, 2));
}
const p = config.creditsPer1000Chars;
console.log(JSON.stringify({ price: p === null ? "not confirmed, so the voice is closed" : p === 0 ? "confirmed free" : `${p} credits per 1,000 characters`, languages: Object.keys(config.voices).length, controls: config.controls.length, deliveries: Object.keys(config.delivery).length, keySet: Boolean(process.env.SARVAM_API_KEY) }, null, 2));
console.log(p === null ? "Next: record the confirmed price with --price or --free." : "Next: npm run smoke:tts shows the first request and its cost. Then restart npm run live, and the voice is open.");
