// Draws the invented CVs that test the document reader. Every person and company in them is made up. Run once; the files are kept.
//   node --experimental-transform-types scripts/papers.mjs
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { root } from "./ts-loader.mjs";

const { DOCUMENTS } = await import("../src/server/invented.ts"), out = resolve(root, "experiments/ecosystem");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio"] });
for (const d of DOCUMENTS) {
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  await page.setContent(`<html lang="${d.language}"><title>An invented CV</title><style>body{font:17px/1.6 "Kohinoor Devanagari",Georgia,serif;margin:56px}h1{font-size:30px}h2{font-size:19px;margin:26px 0 6px}li{margin:4px 0}.b{break-before:page}</style><h1>${d.name}</h1>${d.sections.map(([h, lines], n) => (h === "PAGE" ? "" : `<h2${d.sections[n - 1]?.[0] === "PAGE" ? ' class="b"' : ""}>${h}</h2><ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul>`)).join("")}</html>`);
  const path = resolve(out, d.file);
  if (d.type === "image/png") await page.screenshot({ path }); else await page.pdf({ path, format: "A4" });
  await page.close();
}
await browser.close();
