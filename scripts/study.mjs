// Puts listeners' exported files together into tables of counts. Reads files only: sends nothing and costs nothing.
//   npm run study                       reads every .json in experiments/listeners/, which Git ignores
//   npm run study -- --from=FOLDER      reads another folder
//   npm run study -- --out=NAME         also writes NAME.json (for other programs) and NAME.md into experiments/runs/, which Git ignores
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, root } from "./ts-loader.mjs";

const { analyse, reportStudy } = await import("../src/features/lab/analysis.ts"), { combine, report } = await import("../src/features/lab/study.ts"), { BlindCorpus, CorpusKey } = await import("../src/schemas/study.ts");
const from = resolve(root, flag("from") ?? "experiments/listeners"), names = existsSync(from) ? readdirSync(from).filter((f) => f.endsWith(".json")).sort() : [];
const read = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
const published = resolve(root, "src/features/lab/corpora"), kept = resolve(root, "private/corpora");
const pairs = [...readdirSync(published).filter((f) => f.endsWith(".json") && !f.endsWith(".key.json")).map((f) => [resolve(published, f), resolve(published, f.replace(".json", ".key.json"))]), ...(existsSync(kept) ? readdirSync(kept).map((d) => [resolve(kept, d, "blind.json"), resolve(kept, d, "key.json")]) : [])];
const corpora = pairs.flatMap(([b, k]) => { const blind = BlindCorpus.safeParse(read(b)), key = CorpusKey.safeParse(read(k)); return blind.success && key.success ? [{ blind: blind.data, key: key.data }] : []; });

const files = names.map((name) => ({ name, data: read(resolve(from, name)) })), quick = files.filter((f) => f.data?.format === "ananta.listening-test"), results = await analyse(files.filter((f) => !quick.includes(f)), corpora);
let text = reportStudy(results);
// Quick blind tests from the Lab are a different questionnaire, so they are never added to the study.
if (quick.length) text += `\n---\n\n**Quick blind tests from the Lab, counted on their own:** ${quick.map((f) => f.name).join(", ")}\n\n${report(combine(quick.map((f) => f.data)))}`;
console.log(text);
const out = flag("out");
if (out) {
  if (!/^[\w-]{1,60}$/.test(out)) { console.error("Refused. --out is a plain name."); process.exit(1); }
  const dir = resolve(root, "experiments/runs"); mkdirSync(dir, { recursive: true });
  try { writeFileSync(resolve(dir, `${out}.json`), `${JSON.stringify(results, null, 1)}\n`, { flag: "wx" }); writeFileSync(resolve(dir, `${out}.md`), text, { flag: "wx" }); console.error(`Wrote experiments/runs/${out}.json and ${out}.md`); }
  catch { console.error(`Refused. experiments/runs/${out} already exists.`); process.exitCode = 1; }
}
