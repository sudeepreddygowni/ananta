import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

async function begin(page: Page) {
  await page.goto("/lab?tab=listen"); await page.getByRole("link", { name: "listening study", exact: true }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(0); // the terms come first, the questions after them
  const on = page.getByRole("button", { name: "Continue" }); await on.click(); await expect(page.getByRole("heading", { name: "About you" })).toBeFocused(); await expect(on).toBeDisabled();
  await page.getByRole("checkbox", { name: "English", exact: true }).check(); await page.getByRole("radio", { name: "Headphones or earphones" }).check(); await page.getByRole("radio", { name: "I'm only trying it out" }).check(); await on.click();
  const start = page.getByRole("button", { name: "Start", exact: true }); await expect(start).toBeDisabled();
  await page.getByRole("button", { name: "Play the sound check" }).click(); await expect(page.getByText("Heard to the end.")).toBeVisible({ timeout: 20_000 }); await expect(start).toBeDisabled();
  await page.getByRole("checkbox", { name: /18 or older/ }).check(); await start.click(); await expect(page.getByText("Question 1 of 8")).toBeVisible();
}
/** Answers whatever is on the screen. */
async function answer(page: Page, n: number) {
  await expect(page.getByText(`Question ${n} of 8`)).toBeVisible(); await expect(page.getByRole("main")).not.toContainText(/Bulbul|latest TTS|Roopa|Shubh|speaker one/);
  const next = page.getByRole("button", { name: /^(Next|Finish)$/ }); await expect(next).toBeDisabled();
  for (const b of await page.getByRole("button", { name: /^Play / }).all()) { await b.click(); await expect(b).toContainText("Heard", { ignoreCase: false, timeout: 20_000 }); }
  const main = page.getByRole("group").first(); await main.getByRole("radio").nth(1).check(); 
  for (const g of (await page.getByRole("group").all()).slice(1)) { await expect(next).toBeDisabled(); await g.getByRole("radio", { name: /^4 of 5/ }).check(); }
  await next.click();
}

test("E22 the listening study runs to the end, survives a refresh, and exports a rehearsal that can't be counted @phone", async ({ page }) => {
  test.setTimeout(180_000);
  const asked: string[] = []; page.on("request", (r) => asked.push(r.url())); await begin(page);
  await answer(page, 1); await answer(page, 2); await expect(page.getByText("Question 3 of 8")).toBeVisible(); await page.reload(); // an interrupted study carries on where it stopped
  for (let n = 3; n <= 8; n++) await answer(page, n);
  await expect(page.getByRole("heading", { name: "That was the last question. Thank you." })).toBeVisible();
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save my answers" }).click()]), file = JSON.parse(await readFile(await d.path(), "utf8"));
  expect(file).toMatchObject({ format: "ananta.study", version: 1, notice: expect.stringContaining("SYNTHETIC"), run: { synthetic: true, questionnaire: 2, agreement: { version: 1, adult: true, soundCheck: true }, corpus: { id: "sample-1", kind: "sample" } } }); expect(file.run.answers).toHaveLength(8);
  expect(file.run.answers.filter((a: { kind: string }) => a.kind === "check").map((a: { result: string }) => a.result)).toEqual(["passed", "passed"]);
  expect(asked.filter((u) => /\/api\/(tts|chat|stt)/.test(u))).toEqual([]);
});

test("E45 going back through the first steps keeps every answer, and a study asks whether you took part before", async ({ page }) => {
  const lab: string[] = []; page.on("request", (r) => { if (/\/lab\?/.test(r.url())) lab.push(r.url()); });
  await page.goto("/lab/study"); const on = page.getByRole("button", { name: "Continue" }), back = page.getByRole("button", { name: "Go back" }); await expect(page.getByText(/There are no right answers/)).toBeVisible(); await expect(page.getByRole("button", { name: "Start", exact: true })).toHaveCount(0); await on.click();
  await page.getByRole("checkbox", { name: "Hindi", exact: true }).check(); await page.getByRole("radio", { name: "Phone speaker" }).check(); await page.getByRole("radio", { name: "I'm taking part in the study" }).check(); await expect(on).toBeDisabled();
  await page.getByRole("radio", { name: "No, this is my first time" }).check(); await on.click(); await expect(page.getByText("Step 3 of 3")).toBeVisible(); await back.click();
  await expect(page.getByRole("checkbox", { name: "Hindi", exact: true })).toBeChecked(); await expect(page.getByRole("radio", { name: "Phone speaker" })).toBeChecked(); await back.click(); await expect(page.getByText("Step 1 of 3")).toBeVisible(); expect(lab).toEqual([]); // a listener's page loads nothing of the Lab
});

test("E23 a clip that was changed is not played", async ({ page }) => {
  await page.route("**/voice/*.mp3", async (r) => { const res = await r.fetch(), body = Buffer.from(await res.body()); body[body.length - 1]! ^= 1; await r.fulfill({ response: res, body }); });
  await begin(page); await page.getByRole("button", { name: "Play the clip" }).click(); await expect(page.getByText(/not the one that belongs here/)).toBeVisible(); await expect(page.getByRole("button", { name: "Play the clip" })).toContainText("Not heard yet");
});

test("E24 the page a listener loads never holds the answer key", async ({ page }) => {
  const bodies: Promise<string>[] = []; page.on("response", (r) => { if (/\.js|\/lab\/study/.test(r.url())) bodies.push(r.text().catch(() => "")); });
  await begin(page); await expect(page.getByRole("button", { name: "Play the clip" })).toBeVisible();
  const all = (await Promise.all(bodies)).join("\n"); expect(all).toContain("ananta.corpus"); expect(all).not.toContain("corpusChecksum:\""); expect(all).not.toContain('"corpusChecksum":"');
});

test("E25 a study that isn't here explains itself", async ({ page }) => { await page.goto("/lab/study?run=r-none"); await expect(page.getByRole("heading", { name: "There is no study here" })).toBeVisible(); await page.getByRole("link", { name: "Start from the beginning" }).click(); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Listening study"); });

test("E43 everybody hears the clips at full level and normal speed, whatever was set in the app", async ({ page }) => {
  await page.addInitScript(() => { const play = HTMLMediaElement.prototype.play, heard: [number, number][] = []; Object.assign(window, { heard }); HTMLMediaElement.prototype.play = function () { heard.push([this.volume, this.playbackRate]); return play.call(this); }; localStorage.setItem("ananta.volume", "0.2"); });
  await begin(page); await page.getByRole("button", { name: "Play the clip" }).click(); await expect.poll(() => page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)).toEqual([[1, 1], [1, 1]]);
});
