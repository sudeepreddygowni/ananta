// The shared clips of the listening study. Each clip is made once, and every listener hears the same one.
//   npm run corpus                                              checks every set on this machine, and shows what the next one would cost. Sends nothing.
//   npm run corpus -- --sample                                  lists the recordings we already have as the published sample set. Free.
//   npm run corpus -- --rehearse                                makes a whole set from placeholder tones in a temporary folder. Free.
//                                                               add --first=FOLDER of a rehearsed pilot to practise taking its clips over
//   npm run corpus -- --send --max-credits=N --approved="..."   makes the missing clips of the experimental set, after the owner has approved it
//   npm run corpus -- --name=exp-2                              works on another version. A finished set is never changed.
//   npm run corpus -- --pilot                                   works on the small first set: 4 lines in 2 voices. Also with --rehearse and --send.
//   npm run corpus -- --inspect                                 measures every clip of a finished set: format, length, clipping, silence, gaps. Add --pilot for the first set.
//                                                               add --play=http://localhost:3200 to also play each one to its end in Chromium
//   npm run corpus -- --assume=N                                shows the plan at a guessed price for the latest model. Only for the plan.
//   add --again to ask once more for clips whose request failed. They may be paid for twice.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { meter } from "./meter.mjs";
import { flag, root } from "./ts-loader.mjs";

const { assemble, checkCorpus, clipsOf, experimental, pilot, sameClips, SAMPLE, sha256 } = await import("../src/features/lab/corpus.ts"), { scriptById } = await import("../src/features/lab/scripts.ts");
const { BlindCorpus, CorpusKey } = await import("../src/schemas/study.ts"), { clipId } = await import("../src/lib/recordings.ts"), { BATCHES, buildCorpus, outsideBatch, planBuild, setupOf } = await import("../src/server/corpusBuild.ts");
const { notReady } = await import("../src/features/lab/review.ts"), { OwnerReview } = await import("../src/schemas/review.ts");
const { LatestTtsConfig } = await import("../src/providers/sarvam/latestConfig.ts"), { createSarvamProviders } = await import("../src/providers/sarvam/index.ts"), { parseWav } = await import("../src/lib/wav.ts");
const has = (x) => process.argv.includes(`--${x}`), json = (f) => JSON.parse(readFileSync(f, "utf8")), whole = (f) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, save = (f, v) => writeFileSync(f, `${JSON.stringify(v, null, 1)}\n`);
const published = resolve(root, "src/features/lab/corpora"), kept = resolve(root, "private/corpora"), small = has("pilot"), name = flag("name") ?? (small ? "pilot-1" : "exp-1"), plan = small ? pilot(name) : experimental(name);
if (!/^[a-z0-9-]{1,40}$/.test(name)) { console.error("Refused. A name has only small letters, digits and dashes."); process.exit(1); }

if (has("sample")) {
  const { clips } = json(resolve(root, "src/lib/recordings.json")), made = new Map(), out = resolve(published, `${SAMPLE.id}.json`);
  for (const w of clipsOf(SAMPLE)) { const s = scriptById(w.scriptId), id = clipId({ text: s.text, language: s.language, speaker: w.condition.speaker }), bytes = whole(resolve(root, `public/voice/${id}.mp3`)); made.set(w.id, { file: `/voice/${id}.mp3`, sha256: await sha256(bytes), bytes: bytes.byteLength, durationSec: clips[id], generationMs: null }); }
  if (existsSync(out)) {
    const old = json(out), again = await assemble(SAMPLE, made, old.createdAt);
    if (again.blind.checksum === old.checksum) { console.log(`${SAMPLE.id} is already listed, and nothing has changed.`); process.exit(0); }
    console.error(`Refused. ${SAMPLE.id} was already listed with other clips. Give the new set a new id in corpus.ts, so old answers keep their meaning.`); process.exit(1);
  }
  const { blind, key } = await assemble(SAMPLE, made, new Date().toISOString());
  mkdirSync(published, { recursive: true }); save(out, blind); save(resolve(published, `${SAMPLE.id}.key.json`), key);
  console.log(`Listed ${blind.stimuli.length} recordings as ${SAMPLE.id}. Nothing was sent.`); process.exit(0);
}

const value = process.env.SARVAM_LATEST_TTS_CONFIG?.trim(), real = value ? LatestTtsConfig.fromEnv(value) : null, rehearse = has("rehearse");
const latest = rehearse && real ? { ...real, creditsPer1000Chars: 0 } : real, spec = rehearse ? { ...plan, kind: "rehearsal" } : plan;
const folder = rehearse ? mkdtempSync(resolve(tmpdir(), "ananta-corpus-")) : resolve(kept, name), journalFile = resolve(folder, "journal.jsonl"), list = resolve(folder, "blind.json");
const wavOf = (id) => resolve(folder, `${id}.wav`), have = new Set(clipsOf(spec).filter((w) => existsSync(wavOf(w.id))).map((w) => w.id)), journal = existsSync(journalFile) ? readFileSync(journalFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];

// Clips the pilot already made with the same private settings are taken over by the whole set.
const first = (rehearse && flag("first")) || resolve(kept, "pilot-1"), setup = latest ? await setupOf(latest) : null, setupIn = (dir) => (existsSync(resolve(dir, "setup.txt")) ? readFileSync(resolve(dir, "setup.txt"), "utf8").trim() : null);
const taken = !small && (!rehearse || flag("first")) && setup && setupIn(first) === setup && existsSync(resolve(first, "blind.json")) ? sameClips(spec, pilot("pilot-1"), BlindCorpus.parse(json(resolve(first, "blind.json")))).filter((c) => !have.has(c.id) && existsSync(resolve(first, `${c.from}.wav`))) : [];

if (has("inspect")) {
  if (!existsSync(list)) { console.error(`There is no finished set called ${name}.`); process.exit(1); }
  const { inspectClip } = await import("../src/features/lab/clipCheck.ts"), blind = BlindCorpus.parse(json(list)), wrong = await checkCorpus(blind, CorpusKey.parse(json(resolve(folder, "key.json"))), async (s) => whole(wavOf(s.id)));
  const rows = blind.stimuli.map((s) => ({ id: s.id, scriptId: s.scriptId, ...inspectClip(whole(wavOf(s.id)), s.text), played: null })), at = flag("play");
  if (at) {
    if (!/^http:\/\/localhost:\d+$/.test(at)) { console.error("Refused. Clips are played only from this machine, as --play=http://localhost:3200"); process.exit(1); }
    const browser = await (await import("@playwright/test")).chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] }), page = await browser.newPage(); await page.goto(`${at}/lab`);
    await Promise.all(rows.map(async (r) => {
      r.played = await page.evaluate((src) => new Promise((done) => { const a = new Audio(src), end = (v) => { clearTimeout(late); done(v); }, late = setTimeout(() => end(null), 60_000); a.onended = () => end(a.currentTime); a.onerror = () => end(null); a.play().catch(() => end(null)); }), `/api/corpus/${name}/${r.id}`);
      if (r.played === null || Math.abs(r.played - r.facts.seconds) > 0.25) r.problems.push("It did not play to its end in Chromium.");
    }));
    await browser.close();
  }
  save(resolve(folder, "checked.json"), rows);
  // Only faults are printed. The measurements could give a voice away, and those of the unreleased model stay private.
  console.log(JSON.stringify({ set: name, clips: rows.length, asListed: wrong.length === 0, faulty: rows.filter((r) => r.problems.length).map((r) => `${r.id}: ${r.problems.join(" ")}`), played: at ? rows.filter((r) => r.played !== null).length : "not asked", saved: `private/corpora/${name}/checked.json`, note: "Nobody has listened. This says nothing about words or naturalness." }));
  if (wrong.length) console.error(wrong.join(" ")); process.exit(wrong.length ? 1 : 0);
}

// The other clips wait for the owner's private review: both blind parts handed in, and every Hindi and mixed line approved word for word.
const reviewFile = resolve(root, "private/review/owner.json"), waiting = small ? [] : notReady(spec, existsSync(reviewFile) ? OwnerReview.parse(json(reviewFile)) : null);

if (!has("send") && !rehearse) {
  const sets = [[published, "", (s) => resolve(root, `public${s.file}`)], ...(existsSync(kept) ? readdirSync(kept).map((d) => [resolve(kept, d), "blind.json", (s) => resolve(kept, d, `${s.id}.wav`)]) : [])];
  for (const [dir, only, at] of sets) for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => (only ? x === only : x.endsWith(".json") && !x.endsWith(".key.json"))) : []) {
    const blind = BlindCorpus.parse(json(resolve(dir, f))), key = CorpusKey.parse(json(resolve(dir, only ? "key.json" : f.replace(".json", ".key.json")))), wrong = await checkCorpus(blind, key, async (s) => whole(at(s)));
    console.log(`${blind.id}: ${blind.kind}, ${blind.stimuli.length} clips, ${wrong.length ? `DAMAGED. ${wrong.join(" ")}` : "whole"}`); if (wrong.length) process.exitCode = 1;
  }
  if (existsSync(list)) { console.log(`${name} is finished. For new clips, use another name.`); process.exit(); }
  const { clips, requests, characters, credits } = planBuild(spec, new Set([...have, ...taken.map((c) => c.id)]), latest && latest.creditsPer1000Chars === null && Number(flag("assume")) > 0 ? { ...latest, creditsPer1000Chars: Number(flag("assume")) } : latest);
  console.log(JSON.stringify({ next: name, clips, fromPilot: taken.length, requests, characters, creditsAtMost: credits ?? "unknown, because there is no figure for the latest model", priceConfirmed: Boolean(latest?.priceConfirmed), privateSettings: Boolean(latest), approvedAtMost: BATCHES[name] ? { requests: BATCHES[name].requests, credits: BATCHES[name].milli / 1000 } : "nothing", waitingFor: waiting, sent: 0 })); process.exit();
}

if (existsSync(list)) { console.error(`Refused. ${name} is finished, and a finished set is never changed. Use another name.`); process.exit(1); }
if (!latest) { console.error("Refused. The private model settings are missing or do not fit."); process.exit(1); }
if (!rehearse && !process.env.SARVAM_API_KEY?.trim()) { console.error("Refused. The API key is missing."); process.exit(1); }
if (!rehearse) {
  if (waiting.length) { console.error(`Refused. ${waiting.join(" ")}`); process.exit(1); }
  const past = outsideBatch(planBuild(spec, new Set([...have, ...taken.map((c) => c.id), ...(has("again") ? [] : journal.filter((e) => e.outcome === "sent").map((e) => e.id))]), latest), journal, BATCHES[name]);
  if (past) { console.error(`Refused. ${past}`); process.exit(1); }
}
mkdirSync(folder, { recursive: true });
// The words are fixed when the first clip is made. Later runs must say the same ones.
const words = await sha256(clipsOf(spec).map((w) => `${w.id} ${scriptById(w.scriptId).text}`).join("\n")), wordsFile = resolve(folder, "lines.txt");
if (existsSync(wordsFile) && readFileSync(wordsFile, "utf8").trim() !== words) { console.error(`Refused. A line was reworded after ${name} was started. Use another name.`); process.exit(1); }
if (setupIn(folder) && setupIn(folder) !== setup) { console.error(`Refused. The private settings changed since ${name} was started. Use another name.`); process.exit(1); }
const { fakeLatest } = await import("../src/providers/mock/latestFake.ts"), fake = fakeLatest(latest);
const standIn = async (url, init) => (JSON.parse(init.body)[latest.fields.model] === latest.model ? fake(url, init) : fake(latest.url, { body: JSON.stringify({ [latest.fields.text]: JSON.parse(init.body).text, [latest.fields.voice]: Object.values(latest.voices)[0][0], [latest.fields.model]: latest.model }) }).then(async (r) => Response.json({ audios: [latest.audioPath.split(".").reduce((v, k) => v[k], await r.json())] })));
const permit = !rehearse && flag("approved")?.trim() ? await meter(`corpus-${name}`, "research", Number(flag("max-credits"))) : null;
if (permit || rehearse) {
  writeFileSync(resolve(folder, "setup.txt"), `${setup}\n`); writeFileSync(wordsFile, `${words}\n`);
  const before = taken.length ? new Map(readFileSync(resolve(first, "journal.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((e) => e.outcome === "made").map((e) => [e.id, e])) : new Map();
  for (const c of taken) { copyFileSync(resolve(first, `${c.from}.wav`), wavOf(c.id)); appendFileSync(journalFile, `${JSON.stringify({ ...before.get(c.from), id: c.id, outcome: "made", takenFrom: "pilot-1" })}\n`); have.add(c.id); }
}
const result = await buildCorpus({
  ...(permit && { spend: permit.spend }),
  spec, latest, have, journal, again: has("again"), maxCredits: rehearse ? 1e6 : Number(flag("max-credits")), approved: rehearse ? "rehearsal" : flag("approved") ?? "",
  synth: createSarvamProviders({ apiKey: rehearse ? "rehearsal" : process.env.SARVAM_API_KEY.trim(), latest, fetch: rehearse ? standIn : fetch }).synth,
  record: (e) => appendFileSync(journalFile, `${JSON.stringify({ ...e, ...(e.outcome === "sent" && { approved: rehearse ? "rehearsal" : flag("approved") }) })}\n`), save: (id, wav) => { writeFileSync(wavOf(id), Buffer.from(wav), { flag: "wx" }); return `/api/corpus/${name}/${id}`; },
});
const { made, ...facts } = result;
if (result.outcome === "complete") {
  // Clips from earlier runs are read back from disk, with the time the journal kept for each.
  const times = new Map((existsSync(journalFile) ? readFileSync(journalFile, "utf8").trim().split("\n").filter(Boolean) : []).map((l) => JSON.parse(l)).filter((e) => e.outcome === "made").map((e) => [e.id, e.generationMs]));
  for (const id of have) { const wav = whole(wavOf(id)); made.set(id, { file: `/api/corpus/${name}/${id}`, sha256: await sha256(wav), bytes: wav.byteLength, durationSec: Math.round(parseWav(wav).durationSec * 100) / 100, generationMs: times.get(id) ?? null }); }
  const { blind, key } = await assemble(spec, made, new Date().toISOString());
  save(list, blind); save(resolve(folder, "key.json"), key);
  const wrong = await checkCorpus(blind, key, async (s) => whole(wavOf(s.id))); if (wrong.length) { console.error(wrong.join(" ")); process.exitCode = 1; }
} else process.exitCode = 1;
console.log(JSON.stringify({ set: name, kind: spec.kind, clips: clipsOf(spec).length, ...facts, ...(rehearse && { note: "Placeholder tones in a temporary folder. Nothing was sent.", folder }) }));
await permit?.close(); process.exit();
