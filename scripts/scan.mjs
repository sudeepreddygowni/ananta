// Stops private material from being published. Reports where a problem is and never prints the matched text.
//   node scripts/scan.mjs            tracked and new files, plus the browser bundle when a build exists
//   node scripts/scan.mjs --history  also every commit
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const RULES = [
  ["api key", /\bsk[_-][A-Za-z0-9_-]{16,}/],
  ["github token", /\b(?:gh[oprsu]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ["cloud key", /\b(?:AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|xox[abp]-[0-9A-Za-z-]{10,})/],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["web token", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./],
  ["filled secret variable", /\b(?:SARVAM_API_KEY|SARVAM_LATEST_TTS_CONFIG|ANANTA_SESSION_SECRET|ANANTA_DEMO_CODE|VERCEL_TOKEN)\s*[=:]\s*["']?[A-Za-z0-9+/_-]{6,}/],
  ["email address", /\b(?!(?<![\w.+-])noreply@github\.com\b)[\w.+-]+@(?!example\.(?:com|org)|users\.noreply\.github\.com|anthropic\.com)[\w-]+\.(?:com|in|org|net|io|ai|dev)\b/],
  ["local path", /(?:\/Users\/|\/home\/)(?!runner\b)[a-z][\w.-]+\//i],
  ["unpublished model name", /\bbulbul:(?!v1\b|v2\b|v3(?:-beta)?(?![\w-])|v4-flash\b)[\w.-]+/i],
];
const PATHS = /(?:^|\/)(?:private|node_modules|\.next|\.vercel|playwright-report|test-results|experiments\/(?:runs|audio|listeners))\/|(?:^|\/)\.env(?!\.example$)[^/]*$|\.(?:wav|mp3|m4a|ogg|webm|pem|key|har|log)$|(?:^|\/)(?:horizon-reference|ananta-00.*)\.html$|\.private\./;

export const badPath = (p) => PATHS.test(p);
/** The only sound files that may be published: synthetic lines listed in the recordings index. Any other recording could be a person's voice. */
export const isSampleVoice = (p, clips) => { const m = /^public\/voice\/([a-z0-9]+-[a-z0-9]+)\.mp3$/.exec(p); return !!m && Object.hasOwn(clips, m[1]); };

export function findProblems(file, text, terms = []) {
  const lowered = terms.map((t) => t.toLowerCase());
  return text.split("\n").flatMap((line, i) => {
    const rules = RULES.filter(([, r]) => r.test(line)).map(([name]) => name);
    if (lowered.some((t) => line.toLowerCase().includes(t))) rules.push("private term");
    return rules.map((rule) => ({ file, line: i + 1, rule }));
  });
}

/** Field names Sarvam publishes for its released speech models. They give nothing away, and our own code uses them. */
const PUBLISHED = new Set(["speaker", "language_code", "target_language_code", "loudness", "request_id", "audios.0", "output_audio_codec", "speech_sample_rate", "warnings", "https://api.sarvam.ai/text-to-speech"]);
/** Names in Sarvam's public voice catalogue look like name_language_style. */
const PUBLIC_VOICE = /^[a-z]+_(?:hi|en|enhi|bn|gu|kn|ml|mr|or|pa|ta|te)_[a-z_]+$/;

/** Every name and value in the private configuration that would reveal something. */
export function configTerms(config) {
  const out = [], walk = (v) => { if (typeof v === "string") out.push(v.trim()); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
  // The label and id of a control are shown on the page, so they are chosen to be harmless.
  walk({ ...config, controls: (config.controls ?? []).map((c) => c.field) });
  out.push(...Object.keys(config.fixed ?? {}));
  return out.filter((t) => !PUBLISHED.has(t.toLowerCase()) && !PUBLIC_VOICE.test(t));
}

/** Terms that must never appear: one per line in private/terms.txt, plus the values inside the local model configuration. */
function privateTerms() {
  const out = existsSync("private/terms.txt") ? readFileSync("private/terms.txt", "utf8").split("\n") : [];
  const env = [".env.local", ".env"].filter((f) => existsSync(f)).map((f) => readFileSync(f, "utf8")).join("\n");
  const config = env.match(/^SARVAM_LATEST_TTS_CONFIG=["']?([^"'\s]+)/m)?.[1];
  if (config) try {
    out.push(...configTerms(JSON.parse(Buffer.from(config, "base64").toString("utf8"))));
  } catch { console.error("SARVAM_LATEST_TTS_CONFIG could not be read, so its terms were not checked."); process.exitCode = 1; }
  return out.map((t) => t.trim()).filter((t) => t.length > 5);
}

const git = (...args) => execFileSync("/usr/bin/git", args, { encoding: "utf8", maxBuffer: 1 << 29 });
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

function main() {
  const terms = privateTerms(), problems = [], { clips } = JSON.parse(readFileSync("src/lib/recordings.json", "utf8"));
  const files = git("ls-files", "-co", "--exclude-standard", "-z").split("\0").filter((f) => f && existsSync(f));
  for (const f of files) {
    if (badPath(f) && !isSampleVoice(f, clips)) problems.push({ file: f, line: 0, rule: "file must not be published" });
    const bytes = readFileSync(f);
    if (!bytes.subarray(0, 4000).includes(0)) problems.push(...findProblems(f, bytes.toString("utf8"), terms));
  }
  let bundle = 0;
  if (existsSync(".next/static")) for (const f of walk(".next/static").filter((x) => /\.(?:js|css|json)$/.test(x))) {
    bundle++;
    const text = readFileSync(f, "utf8");
    problems.push(...findProblems(f, text, terms));
    if (/api\.sarvam\.ai|SARVAM_|api-subscription-key/.test(text)) problems.push({ file: f, line: 0, rule: "server detail in the browser bundle" });
  }
  let commits = 0;
  if (process.argv.includes("--history")) {
    commits = Number(git("rev-list", "--all", "--count"));
    problems.push(...findProblems("git history", git("log", "--all", "-p", "--format=%B%n%ae%n%ce"), terms));
    for (const p of new Set(git("log", "--all", "--name-only", "--format=").split("\n"))) if (p && badPath(p) && !isSampleVoice(p, clips)) problems.push({ file: p, line: 0, rule: "private file in history" });
  }
  for (const p of problems) console.error(`${p.file}:${p.line}  ${p.rule}`);
  console.log(`Scanned ${files.length} files, ${bundle} bundle files, ${commits} commits, ${terms.length} private terms. ${problems.length} problems.`);
  if (problems.length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
