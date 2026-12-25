// Runs the whole app with real Sarvam models on this machine only, for as long as this command is open.
//   npm run live              builds, allows live calls, serves http://localhost:3200, and stops live calls again on Ctrl+C
//   npm run live -- --code    puts the access code on the clipboard, without showing it
//   npm run live -- --fast    skips the build
//   npm run live -- --stop    stops a copy running somewhere else
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, ".."), port = "3200", pidFile = "private/live.pid", has = (x) => process.argv.includes(x);
process.chdir(root);
try { process.loadEnvFile(".env.local"); } catch { console.error("There is no .env.local, so there is nothing to run live with."); process.exit(1); }
const node = (...args) => spawnSync(process.execPath, args, { stdio: ["ignore", "inherit", "inherit"] }).status === 0;
const db = (what) => node("--experimental-transform-types", "--disable-warning=ExperimentalWarning", "scripts/db.mjs", what);

if (has("--code")) {
  const code = process.env.ANANTA_DEMO_CODE;
  if (!code || spawnSync("/usr/bin/pbcopy", { input: code }).status !== 0) { console.error("The code could not be copied. It is ANANTA_DEMO_CODE in .env.local."); process.exit(1); }
  console.log("The access code is on your clipboard. Paste it into Live access code. It is worth credits, so don't share it.");
  process.exit(0);
}
/** The copy already running, checked by name, because an old number may belong to another program by now. */
const running = () => { try { const pid = Number(readFileSync(pidFile, "utf8")); return pid > 0 && spawnSync("/bin/ps", ["-p", String(pid), "-o", "command="]).stdout.toString().includes("scripts/live.mjs") ? pid : null; } catch { return null; } };
if (has("--stop")) {
  const pid = running(); if (!pid) { console.log("Live mode is not running."); process.exit(db("off") ? 0 : 1); }
  process.kill(pid, "SIGTERM"); while (running()) await new Promise((r) => setTimeout(r, 200));
  console.log("Stopped. Live calls are off."); process.exit(0);
}
if (running()) { console.error(`Already running at http://localhost:${port}/scenarios. To stop it: npm run live -- --stop`); process.exit(1); }
if (await fetch(`http://localhost:${port}`).then(() => true, () => false)) { console.error(`Another program is using port ${port}, so nothing was started.`); process.exit(1); }
if (process.env.ANANTA_PROVIDER_MODE !== "live") { console.error("ANANTA_PROVIDER_MODE is not live in .env.local."); process.exit(1); }
if (!has("--fast") && !node("node_modules/next/dist/bin/next", "build")) process.exit(1);
if (!db("on")) process.exit(1);

// Bound to this machine, so nobody else on the network can reach it.
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", port, "--hostname", "localhost"], { stdio: "inherit", detached: true });
writeFileSync(pidFile, String(process.pid));
let ending = false;
const end = () => { if (ending) return; ending = true; try { process.kill(server.pid, "SIGTERM"); } catch { /* already gone */ } db("off"); db("status"); rmSync(pidFile, { force: true }); process.exit(0); };
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, end);
server.on("exit", end);
console.log(`\nLive on this machine: http://localhost:${port}/scenarios\nIn another terminal, npm run live -- --code copies the access code.\nPress Ctrl+C here to stop. That also switches live calls off.\n`);
