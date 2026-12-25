import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { expect, it } from "vitest";

const root = resolve("src");
/** Every module a page loads at once: static imports that carry code. Type-only and dynamic imports don't count. */
function loaded(...entries: string[]) {
  const seen = new Set<string>(), packages = new Set<string>(), queue = entries.map((e) => join(root, e));
  for (let f = queue.pop(); f; f = queue.pop()) {
    if (seen.has(f)) continue;
    seen.add(f);
    if (!/\.tsx?$/.test(f)) continue;
    for (const m of readFileSync(f, "utf8").matchAll(/^(?:import|export)\s+(?!type\s)([^;]*?)\s*(?:from\s+)?"([^"]+)"/gm)) {
      const names = m[1]!.match(/^\{([^}]*)\}$/)?.[1];
      if (names && names.split(",").filter((n) => n.trim()).every((n) => /^\s*type\s/.test(n))) continue;
      const at = m[2]!, base = at.startsWith("@/") ? join(root, at.slice(2)) : at.startsWith(".") ? resolve(dirname(f), at) : null;
      if (!base) { packages.add(at); continue; }
      const file = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find((x) => existsSync(x) && /\.\w+$/.test(x));
      if (file) queue.push(file);
    }
  }
  return { files: [...seen].map((f) => relative(root, f)), packages };
}

it("the landing page loads no validation, storage, scenarios or recordings index", () => {
  const { files, packages } = loaded("app/layout.tsx", "app/page.tsx");
  expect(files).toContain("features/landing/Hero.tsx"); expect(packages).toContain("react");
  expect(packages).not.toContain("zod"); expect(packages).not.toContain("idb");
  expect(files.filter((f) => /^(schemas|features\/scenarios|features\/simulation\/engine\/reducer|lib\/(storage|recordings|request|live))/.test(f))).toEqual([]);
});
