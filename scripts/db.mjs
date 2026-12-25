// The owner's controls for the usage database named by ANANTA_DATABASE_URL. Prints no address and no secret.
//   npm run db -- status        what is applied, whether live calls are on, and what has been spent
//   npm run db -- migrate       applies db/migrations
//   npm run db -- on            allows live calls       (needs the owner's approval first)
//   npm run db -- off           stops every live call at once
//   npm run db -- app-role      makes a new password for the site's own database user, and puts its address in private/production.env
//   npm run db -- revoke-all    signs out everyone who has a code
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import "./ts-loader.mjs";

const { migrate } = await import("../src/server/usage/migrate.ts");
const { postgresStore } = await import("../src/server/usage/postgres.ts");
const url = process.env.ANANTA_DATABASE_URL?.trim(), what = process.argv[2] ?? "status";
if (!url) { console.error("ANANTA_DATABASE_URL is not set."); process.exit(1); }

let db, close;
if (url === "local") { const { PGlite } = await import("@electric-sql/pglite"); const { mkdirSync } = await import("node:fs"); mkdirSync("private/usage-db", { recursive: true }); db = await PGlite.create("private/usage-db"); close = () => db.close(); }
else { const { default: { Client } } = await import("pg"); const c = new Client({ connectionString: url }); await c.connect(); db = { query: (q, p) => c.query(q, p), exec: (q) => c.query(q) }; close = () => c.end(); }

const files = readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).map((name) => ({ name, sql: readFileSync(`db/migrations/${name}`, "utf8") })), store = postgresStore(db);
try {
  if (what === "migrate") console.log("Applied:", (await migrate(db, files)).join(", ") || "nothing new");
  else if (what === "on") { await store.resume(); console.log("Live calls are on."); }
  else if (what === "off") { await store.halt(); console.log("Live calls are off."); }
  else if (what === "revoke-all") { await store.revokeAll(Date.now()); console.log("Everyone is signed out."); }
  else if (what === "app-role") {
    // The site may count and stop spending. It may not change tables, delete records or read which migrations ran.
    const password = randomBytes(32).toString("hex"), known = (await db.query("select 1 from pg_roles where rolname = 'ananta_app'")).rows.length > 0, file = "private/production.env";
    if (url === "local" || !existsSync(file)) throw new Error("Needs a shared database, and private/production.env from npm run production -- prepare.");
    await db.exec(`${known ? "alter" : "create"} role ananta_app login password '${password}'`);
    await db.exec(`grant usage on schema public to ananta_app; grant select, insert, update on ananta_access, ananta_usage, ananta_attempt to ananta_app; grant select, update on ananta_control to ananta_app;
      grant execute on function ananta_reserve, ananta_settle to ananta_app`);
    const mine = new URL(url); mine.username = "ananta_app"; mine.password = password;
    writeFileSync(file, `${readFileSync(file, "utf8").replace(/^ANANTA_DATABASE_URL=.*\n?/m, "").trimEnd()}\nANANTA_DATABASE_URL="${mine}"\n`); chmodSync(file, 0o600);
    console.log(`${known ? "Changed the password of" : "Created"} the site's own database user. Its address is in ${file}.`);
  }
  else if (what === "status") {
    const [{ live_enabled }] = (await db.query("select live_enabled from ananta_control")).rows, s = await store.summary();
    console.log(JSON.stringify({ applied: (await db.query("select name from ananta_migration order by name")).rows.map((r) => r.name), liveCalls: live_enabled ? "on" : "off", spentCredits: s.usedMilli / 1000, byKind: s.byKind, byService: s.byService }, null, 2));
    // Requests sent by hand through scripts/smoke*.mjs are recorded in private/smoke, not here.
    const passed = [25, 50, 75, 90, 100].filter((n) => s.usedMilli / 1000 >= n).at(-1);
    if (passed) console.log(`NOTICE: spending has passed ${passed} credits. Tell the owner.`);
  } else { console.error("Unknown command."); process.exitCode = 1; }
} catch (e) { console.error(`Failed: ${String(e.message).replace(/postgres(?:ql)?:\/\/\S+/g, "[address hidden]")}`); process.exitCode = 1; }
finally { await close(); }
