// Makes the recordings that the sample version plays, with Sarvam's released Bulbul model. Each line is paid for once and then kept.
//   npm run record                                    shows what is missing and what it would cost. Sends nothing.
//   npm run record -- --send --max-credits=N          records what is missing, and stops before N credits
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { meter } from "./meter.mjs";
import { flag, root } from "./ts-loader.mjs";

const { everythingSpoken } = await import("../src/providers/mock/spoken.ts"), { clipId } = await import("../src/lib/recordings.ts"), { parseWav, peaks } = await import("../src/lib/wav.ts");
const { speakCost } = await import("../src/server/prices.ts"), { createSarvamProviders } = await import("../src/providers/sarvam/index.ts");
// Fixed places, so another program called lame is never picked up by accident.
const lame = ["/opt/homebrew/bin/lame", "/usr/local/bin/lame", "/usr/bin/lame"].find((f) => existsSync(f)) ?? "/usr/bin/lame";
const index = resolve(root, "src/lib/recordings.json"), voice = resolve(root, "public/voice"), masters = resolve(root, "private/recordings"), log = resolve(masters, "spent.jsonl");
const made = JSON.parse(readFileSync(index, "utf8")), lines = everythingSpoken(), missing = lines.filter((x) => !(clipId(x) in made.clips)), max = Number(flag("max-credits")) * 1000;
const cost = (x) => speakCost(x.text.length, "stable", null);
console.log(JSON.stringify({ lines: lines.length, recorded: lines.length - missing.length, missing: missing.length, characters: missing.reduce((n, x) => n + x.text.length, 0), credits: missing.reduce((n, x) => n + cost(x), 0) / 1000 }));
if (!process.argv.includes("--send")) process.exit(0);
if (!(max > 0) || !process.env.SARVAM_API_KEY) { console.error("Refused. Needs --max-credits and a key."); process.exit(1); }

mkdirSync(voice, { recursive: true }); mkdirSync(masters, { recursive: true });
const { synth } = createSarvamProviders({ apiKey: process.env.SARVAM_API_KEY, latest: null, fetch: globalThis.fetch });
let held = 0, failed = 0, stop = false;
const queue = [...missing];
/** One request for each line, and none is sent twice. A failure is counted as paid for. */
async function worker() {
  const { spend, close } = await meter("record", "demo", max / 1000); // one for each worker, because an access runs one request at a time
  for (let x; !stop && (x = queue.shift());) {
    if (held + cost(x) > max) { stop = true; break; }
    held += cost(x);
    const id = clipId(x), wavFile = resolve(masters, `${id}.wav`);
    try {
      if (existsSync(wavFile)) held -= cost(x); // paid for already
      else {
        writeFileSync(wavFile, Buffer.from(await spend({ service: "tts", milli: cost(x), units: x.text.length }, (t) => {
          appendFileSync(log, `${JSON.stringify({ id, milli: cost(x), at: new Date().toISOString() })}\n`);
          return synth.synthesize({ ...x, voice: "stable", delivery: "neutral", settings: {} }, { signal: AbortSignal.timeout(30_000), ...t });
        })));
      }
      const bytes = readFileSync(wavFile), wav = parseWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      if (Math.max(...peaks(wav.samples, 50)) < 0.05) throw new Error("silent");
      if (spawnSync(lame, ["--silent", "-m", "m", "-b", "48", wavFile, resolve(voice, `${id}.mp3`)]).status !== 0) throw new Error("mp3");
      made.clips[id] = Math.round(wav.durationSec * 100) / 100;
    } catch (e) { failed++; if (e.limit || ["no_credits", "forbidden", "unauthorised"].includes(e.code)) stop = true; console.error(`failed: ${id} ${e.code ?? e.message}`); }
  }
  await close();
}
await Promise.all([worker(), worker(), worker()]);
const wanted = new Set(lines.map(clipId));
made.clips = Object.fromEntries(Object.entries(made.clips).filter(([id]) => wanted.has(id)).sort(([a], [b]) => (a < b ? -1 : 1)));
for (const f of readdirSync(voice)) if (f.endsWith(".mp3") && !wanted.has(f.slice(0, -4))) unlinkSync(resolve(voice, f)); // lines nobody says any more; the masters stay
writeFileSync(index, `${JSON.stringify(made, null, 1)}\n`);
console.log(JSON.stringify({ recordedNow: Object.keys(made.clips).length, failed, creditsAtMost: held / 1000, stopped: stop }));
process.exit();
