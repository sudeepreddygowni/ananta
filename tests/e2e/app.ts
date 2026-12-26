import type { ScenarioId } from "../../src/schemas";
import { expect, test as base, type Page } from "@playwright/test";

/**
 * WebKit has no switch for silence, so its sound is turned off as each clip starts. It is on while play() is asked, so the browser's
 * rules for starting sound still apply. Position, length, seeking, volume and events stay real.
 */
const quiet = () => {
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { this.muted = false; const started = play.call(this); this.muted = true; return started; };
};

/** Every test fails on a page error, a console error, or a request that leaves the app's own server. */
export const test = base.extend<{ allow: string[] }>({
  allow: [[], { option: true }],
  context: async ({ context, browserName }, provide) => { if (browserName === "webkit") await context.addInitScript(quiet); await provide(context); },
  page: async ({ page, allow, baseURL }, provide) => {
    const wrong: string[] = [];
    page.on("pageerror", (e) => wrong.push(`page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !allow.some((a) => m.text().includes(a))) wrong.push(`console: ${m.text()}`); });
    page.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) wrong.push(`outside request: ${r.url()}`); });
    await provide(page);
    expect(wrong).toEqual([]);
  },
});
export { expect };

export const lines = (page: Page) => page.getByRole("region", { name: "Transcript" }).getByRole("listitem");

export async function begin(page: Page, scenario: ScenarioId = "offer", language = "English") {
  await page.goto(`/scenarios/${scenario}`);
  await page.getByRole("radio", { name: new RegExp(`^${language}`) }).check();
  await page.getByRole("button", { name: "Begin conversation" }).click();
  await expect(page.getByRole("textbox", { name: "Your reply" })).toBeVisible();
}

export async function say(page: Page, text: string) {
  await page.getByRole("textbox", { name: "Your reply" }).fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(lines(page).last()).toContainText(text);
  await expect(lines(page).last().locator("blockquote")).toBeVisible();
}

export type SavedNode = { id: string; parentId: string | null; speech: unknown[]; judgements: unknown[]; user: { text: string; transcript?: { raw: string; edited: boolean }; helped?: boolean } | null; context?: unknown };
export const saved = (page: Page) => page.evaluate(async () => {
  const name = (await indexedDB.databases())[0]?.name;
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(name!); r.onsuccess = () => ok(r.result); r.onerror = () => no(new Error("The browser store did not open", { cause: r.error })); });
  const all = (s: string) => new Promise<unknown[]>((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); });
  const out = { sessions: await all("sessions"), nodes: (await all("nodes")) as SavedNode[], audio: (await all("audio")).length };
  db.close();
  return out;
});

/** Opens the review once every reply has its feedback. A full page load would cancel a request still on its way, and the app never asks twice by itself. */
export const review = async (page: Page) => {
  await expect.poll(async () => (await saved(page)).nodes.filter((n) => n.user && !n.judgements.length).length).toBe(0);
  await page.goto(page.url().replace("simulation", "review"));
};
