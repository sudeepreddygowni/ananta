import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The owner works on this machine while the checks run, so no automated browser may be heard. The app's own sound is untouched. */
const files = ["scripts", "tests/e2e"].flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`)).filter((f) => /\.(ts|mjs)$/.test(f));
const launches = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\b(chromium|webkit|firefox)\.launch\([^\n]*/g)].map((m) => ({ f, engine: m[1], call: m[0].slice(0, 200) })));

describe("automated browsers are silent", () => {
  it("every script that opens Chromium mutes it, and none opens another engine", () => {
    expect(launches.length).toBeGreaterThan(0);
    for (const { f, engine, call } of launches) { expect(engine, f).toBe("chromium"); expect(call, f).toContain("--mute-audio"); expect(call, f).not.toContain("headless: false"); }
  });
  it("the browser tests run without a window, with Chromium muted and WebKit's sound switched off for the test only", () => {
    const config = readFileSync("playwright.config.ts", "utf8"), shared = readFileSync("tests/e2e/app.ts", "utf8");
    expect(config).toContain('"--mute-audio"'); expect(config).toContain("headless: true");
    expect(shared).toMatch(/browserName === "webkit"[^\n]*addInitScript/);
  });
  it("nothing in the app mutes itself", () => expect(readFileSync("src/lib/player.ts", "utf8")).not.toMatch(/\.muted\b/));
});
