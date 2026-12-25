// Lets a script run the site's own TypeScript, so there is one copy of every rule. Import this first.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const root = resolve(import.meta.dirname, "..");
const file = (base) => [`${base}.ts`, `${base}/index.ts`].find((f) => existsSync(f));
registerHooks({
  resolve(id, ctx, next) {
    const base = id.startsWith("@/") ? resolve(root, "src", id.slice(2)) : id.startsWith(".") && ctx.parentURL?.startsWith("file:") ? resolve(new URL(".", ctx.parentURL).pathname, id) : null;
    const found = base && file(base);
    return found ? { url: pathToFileURL(found).href, shortCircuit: true, format: "module-typescript" } : next(id, ctx);
  },
});
if (existsSync(resolve(root, ".env.local"))) process.loadEnvFile(resolve(root, ".env.local"));
/** The value of --name=value. */
export const flag = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
