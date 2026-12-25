// Keeps the provider's whole answers from a paid test in private/, so a failure can be understood without paying for it again. Released models only.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** A fetch that also remembers what came back. Speech is left out: it is large, and saved as a recording anyway. */
export function watching(real = fetch) {
  let seen = [];
  return {
    fetch: async (url, init) => {
      const started = performance.now(), res = await real(url, init), path = new URL(url).pathname;
      if (!path.includes("text-to-speech")) seen.push({ method: init.method, path, status: res.status, ms: Math.round(performance.now() - started), body: await res.clone().text() });
      return res;
    },
    /** Writes what was seen since the last time, and forgets it. */
    save: (file) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(seen, null, 1)); seen = []; },
  };
}
