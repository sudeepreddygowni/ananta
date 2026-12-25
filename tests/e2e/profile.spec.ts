import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { pdf } from "../server/files";
import { begin, expect, lines, saved, say, test } from "./app";

/** Everyone in these files is invented. */
const cv = (pages = 1) => ({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf(pages)) });
const JOB = "We need someone who can write SQL queries for weekly reports. You will explain results to people who are not analysts. Write to jobs@example.com or 98765 43210.";
const about = async (page: Page) => { await page.goto("/scenarios/interview"); await page.getByRole("radio", { name: /About your own work/ }).check(); await expect(page.getByRole("heading", { name: "What you want to be asked about" })).toBeVisible(); };
const file = (page: Page) => page.getByLabel("Choose your CV"), write = (page: Page) => page.getByRole("button", { name: "Write my questions" }), right = (page: Page) => page.getByRole("checkbox", { name: /I've checked these details/ }), go = (page: Page) => page.getByRole("button", { name: "Begin conversation" });
/** Opens the review once every reply has its feedback. A full page load would cancel a request still on its way, and the app never asks twice by itself. */
const review = async (page: Page) => { await expect.poll(async () => (await saved(page)).nodes.filter((n) => n.user && !n.judgements.length).length).toBe(0); await page.goto(page.url().replace("simulation", "review")); };
const detail = (page: Page, n: number) => page.getByRole("textbox", { name: `Detail ${n}`, exact: true });

test("P1 a CV becomes details to check, then questions, an interview and a review of what the job asked for @phone", async ({ page }) => {
  await about(page); await expect(go(page)).toBeDisabled(); await expect(page.getByText("Write your questions to begin.")).toBeVisible();
  await file(page).setInputFiles(cv(2));
  await expect(page.getByText("These details are an invented example, not from your file.")).toBeVisible(); await expect(page.getByText("Hard to read on page 1. Check this one.")).toBeVisible();
  await expect(write(page)).toBeDisabled(); await detail(page, 1).fill("Data lead, Surya Textiles"); await page.getByRole("textbox", { name: "The job you want" }).fill(JOB);
  await right(page).check(); await write(page).click();
  await expect(page.getByText(/Meera has \d questions for you/)).toBeVisible(); await expect(page.getByRole("listitem").filter({ hasText: "write SQL queries for weekly reports" })).toBeVisible();
  await go(page).click();
  await expect(lines(page).first()).toContainText("Data lead, Surya Textiles");
  await say(page, "I wrote the queries for the weekly reports myself, because the old ones lost rows.");
  await say(page, "I started with the slowest query and I tested each change against last month's numbers.");
  await review(page);
  const wanted = page.getByRole("region", { name: "What the job asked for" });
  await expect(wanted.getByText(/You showed this at/)).toBeVisible(); await expect(wanted.getByText("Not in your answers yet.", { exact: false })).toBeVisible();
  const [down] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export data" }).click()]), out = JSON.parse(readFileSync((await down.path())!, "utf8"));
  expect(out.session.plan).toBeUndefined(); expect(JSON.stringify(out)).not.toMatch(/BSc Statistics|jobs@example/);
  const { sessions } = await saved(page); expect(JSON.stringify(sessions)).not.toMatch(/jobs@example|98765/);
});

test.describe("files it can't use", () => {
  test.use({ allow: ["Failed to load resource"] });
  test("P2 each one says what to do, and typing still works", async ({ page }) => {
    await about(page);
    await file(page).setInputFiles(cv(3)); await expect(page.getByRole("alert").filter({ hasText: "more than two pages" })).toBeVisible();
    await file(page).setInputFiles({ ...cv(), buffer: Buffer.from(pdf(1, { encrypted: true })) }); await expect(page.getByRole("alert").filter({ hasText: "locked with a password" })).toBeVisible();
    await file(page).setInputFiles({ ...cv(), buffer: Buffer.from("PK\x03\x04 a Word file") }); await expect(page.getByRole("alert").filter({ hasText: "save it as a PDF first" })).toBeVisible();
    await file(page).setInputFiles({ ...cv(), buffer: Buffer.alloc(4_100_000) }); await expect(page.getByRole("alert").filter({ hasText: "larger than 4 MB" })).toBeVisible();
    await page.getByRole("button", { name: "Type a line" }).click(); await expect(detail(page, 1)).toBeFocused();
  });
});

test("P3 without a CV: typed with the keyboard only, private lines refused, and questions follow the person who asks", async ({ page }) => {
  await about(page); await page.getByRole("button", { name: "Type a line" }).focus(); await page.keyboard.press("Enter"); await expect(detail(page, 1)).toBeFocused();
  await page.keyboard.type("Ran the college fest accounts, asha@example.com"); await expect(page.getByText("Take out contact details, birth dates and family details first.")).toBeVisible();
  await detail(page, 1).fill("Ran the college fest accounts"); await right(page).focus(); await page.keyboard.press("Space"); await write(page).focus(); await page.keyboard.press("Enter");
  await expect(page.getByText(/Meera has/)).toBeVisible(); await expect(go(page)).toBeEnabled();
  await page.getByRole("radio", { name: /Arvind/ }).check(); await expect(go(page)).toBeDisabled(); await expect(page.getByText(/has \d questions/)).toHaveCount(0);
});

test("P4 without a CV: one recording fills the same list, marked as an example", async ({ page }) => {
  await about(page); await page.getByRole("button", { name: "Say it" }).click(); await page.waitForTimeout(2000); await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByText("These words are an invented example, not what you said.")).toBeVisible(); await expect(page.getByText("Found 3 details.")).toBeVisible(); await expect(detail(page, 3)).toBeVisible();
});

test("P5 details come back next time, and deleting them clears past conversations too", async ({ page }) => {
  await about(page); await page.getByRole("button", { name: "Type a line" }).click(); await detail(page, 1).fill("Ran the college fest accounts"); await right(page).check(); await write(page).click(); await go(page).click(); await expect(lines(page).first()).toContainText("college fest accounts"); await expect(page.getByText("have no recorded voice, so you read them")).toBeVisible();
  await about(page); await expect(detail(page, 1)).toHaveValue("Ran the college fest accounts"); await expect(right(page)).not.toBeChecked();
  await page.getByRole("button", { name: "Delete these details" }).click(); await expect(page.getByText(/Your details were deleted/)).toBeVisible(); await expect(detail(page, 1)).toHaveCount(0);
  expect((await saved(page)).sessions.some((s) => "plan" in (s as object))).toBe(false);
});

test("P6 a line is translated only when asked, and the original stays @phone", async ({ page }) => {
  const asked: string[] = []; page.on("request", (r) => { if (r.url().includes("/api/translate")) asked.push(r.url()); });
  await begin(page, "interview"); const first = lines(page).first(), original = await first.locator("blockquote").innerText(); expect(asked).toEqual([]);
  await first.getByRole("button", { name: /^Translate/ }).click(); await expect(first.locator("p[lang^=hi]").filter({ hasText: /[\u0900-\u097F]/ }).first()).toBeVisible();
  await expect(first.getByText("Not checked by a fluent reader", { exact: false })).toBeVisible(); await expect(first.locator("blockquote")).toHaveText(original); expect(asked.length).toBe(1);
  await first.getByLabel("Into").selectOption("te-IN"); await expect(first.locator("p[lang^=te]")).toBeVisible(); await first.getByLabel("Into").selectOption("hi-IN"); await expect(first.locator("p[lang^=hi]")).toBeVisible();
  expect(asked.length).toBe(2); // the first answer was kept
  await say(page, "I rewrote the import step myself because it was slow."); await review(page); await expect(page.getByRole("button", { name: /^Translate/ }).first()).toBeVisible();
});
test("P7 challenge has no translation until it is over", async ({ page }) => {
  await page.goto("/scenarios/interview"); await page.getByRole("radio", { name: /Challenge/ }).check(); await go(page).click(); await expect(lines(page).first()).toBeVisible(); await expect(page.getByRole("button", { name: /^Translate/ })).toHaveCount(0);
});

test("P8 a conversation saved before any of this still opens, continues and is reviewed", async ({ page }) => {
  await begin(page, "interview"); await say(page, "I rewrote the import step myself because it was slow."); const id = page.url().split("/").at(-1)!;
  // As the first release wrote it: no mode, kind, languages, plan or context.
  await page.evaluate(async (sid) => {
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open("ananta"); r.onsuccess = () => ok(r.result); }), get = (s: string) => new Promise<Record<string, unknown>[]>((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); });
    const sessions = await get("sessions"), nodes = await get("nodes"), tx = db.transaction(["sessions", "nodes"], "readwrite");
    for (const s of sessions) if (s.id === sid) { for (const k of ["mode", "kind", "inputLanguage", "explanationLanguage", "interfaceLanguage", "plan"]) delete s[k]; tx.objectStore("sessions").put(s); }
    for (const n of nodes) { delete n.context; delete n.replyMs; tx.objectStore("nodes").put(n); }
    await new Promise((ok) => { tx.oncomplete = ok; }); db.close();
  }, id);
  await page.reload(); await expect(lines(page).nth(1)).toBeVisible(); await say(page, "It now takes 20 minutes, not 6 hours."); await page.goto(`/review/${id}`);
  await expect(page.getByRole("heading", { name: "What your answer did" })).toBeVisible(); await expect(page.getByRole("region", { name: "What the job asked for" })).toHaveCount(0);
});

for (const width of [320, 1440]) test(`P9 the personal interview fits and passes axe at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); await about(page); await file(page).setInputFiles(cv()); await expect(detail(page, 6)).toBeVisible(); await page.getByRole("textbox", { name: "The job you want" }).fill(JOB); await right(page).check(); await write(page).click(); await expect(page.getByText(/Meera has/)).toBeVisible();
  const check = async () => { await page.waitForTimeout(400); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]); };
  await check(); await go(page).click(); await expect(lines(page).first()).toBeVisible(); await expect(page.getByRole("button", { name: /^Translate/ })).toHaveCount(0); await check();
  await say(page, "I wrote the queries for the weekly reports myself."); await review(page); await expect(page.getByRole("region", { name: "What the job asked for" })).toBeVisible(); await check();
  await begin(page, "interview"); await page.getByRole("button", { name: /^Translate/ }).click(); await expect(page.getByText("Not checked by a fluent reader", { exact: false })).toBeVisible(); await check();
});

/* Live pages, with the server's answers written here. This says nothing about any Sarvam model. */
const pretend = async (page: Page, documents: boolean) => {
  const seen: { path: string; type: string | undefined; body: string | null }[] = [];
  await page.route("**/api/access", (r) => r.fulfill({ json: { available: true, active: true, expiresAt: "2030-01-01T10:00:00.000Z", kind: "demo", creditsLeft: 30, documents } }));
  await page.route("**/api/capabilities", (r) => r.fulfill({ json: { source: "live", voices: [{ key: "stable", label: "Bulbul", note: "n", controls: [] }] } }));
  const on = (path: string, answer: (r: Route) => Promise<void>) => page.route(path, (r) => { seen.push({ path, type: r.request().headers()["content-type"], body: r.request().postData() }); return answer(r); });
  return { seen, on };
};
test("P10 real files stay closed until the owner opens them, and nothing is sent without consent", async ({ page }) => {
  await pretend(page, false); await about(page); await expect(page.getByText("Reading a CV is not open yet.", { exact: false })).toBeVisible(); await expect(file(page)).toHaveCount(0); await expect(page.getByRole("button", { name: "Say it" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /These details are mine/ }).check(); await expect(page.getByRole("button", { name: "Say it" })).toBeEnabled();
});
test("P11 a slow document is found again after a reload, and is sent once", async ({ page }) => {
  const { seen, on } = await pretend(page, true); let ready = false;
  await on("**/api/document?*", (r) => r.fulfill({ json: { status: "waiting", ticket: "sealed-1", source: "live" } }));
  await on("**/api/document/collect", async (r) => { if (!ready) await new Promise((ok) => setTimeout(ok, 1500)); await r.fulfill({ json: ready ? { status: "done", details: [{ kind: "skill", text: "SQL", confidence: 0.9, page: 1 }], partial: true, source: "live" } : { status: "waiting", ticket: "sealed-1", source: "live" } }).catch(() => {}); });
  await about(page); await expect(file(page)).toBeDisabled(); await page.getByRole("checkbox", { name: /These details are mine/ }).check(); await file(page).setInputFiles(cv());
  await expect(page.getByText(/You can reload this page/)).toBeVisible(); await about(page); ready = true;
  await page.getByRole("checkbox", { name: /These details are mine/ }).check(); await page.getByRole("button", { name: "Check again" }).click();
  await expect(detail(page, 1)).toHaveValue("SQL"); await expect(page.getByText(/Part of the file could not be read/)).toBeVisible(); await expect(page.getByText("Fixture")).toHaveCount(0);
  expect(seen.filter((c) => c.path.includes("document?")).length).toBe(1); expect(seen.map((c) => c.body).join()).not.toContain("cv.pdf");
});
