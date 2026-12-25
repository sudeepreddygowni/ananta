// Puts listeners' exported tests together into one table of counts. Reads files only: sends nothing and costs nothing.
//   npm run study                       reads every .json in experiments/listeners/, which Git ignores
//   npm run study -- --from=FOLDER      reads another folder, for a rehearsal
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, root } from "./ts-loader.mjs";

const { combine, report } = await import("../src/features/lab/study.ts");
const from = resolve(root, flag("from") ?? "experiments/listeners"), names = existsSync(from) ? readdirSync(from).filter((f) => f.endsWith(".json")).sort() : [];
const read = (f) => { try { return JSON.parse(readFileSync(resolve(from, f), "utf8")); } catch { return null; } };
names.forEach((f, i) => console.error(`File ${i + 1}: ${f}`));
console.log(report(combine(names.map(read))));
