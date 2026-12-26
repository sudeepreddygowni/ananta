import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

type Kept = { situation: { who: string; want: string; topic: string }; lines: { text: string; on: boolean; chosen: string | null; answers: { text: string; checked: string }[] }[] };
const kept = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("ananta"); r.onsuccess = () => ok(r.result); r.onerror = () => no(new Error("no store")); });
  const all = (s: string) => new Promise<unknown[]>((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); });
  const out = { preparations: ((await all("tests")) as { format?: string }[]).filter((x) => x.format === "ananta.preparation") as unknown as Kept[], audio: (await all("audio")).length };
  db.close();
  return out;
});
const answered = (page: Page) => kept(page).then((k) => k.preparations[0]?.lines.flatMap((l) => l.answers) ?? []);

const BETTER = "I understand it's tight. We agreed in April to look at my pay, and two people joined my team since then. Can we fix a date for the decision today?";
/** Runs the raise example up to its three ticked lines. */
async function example(page: Page) {
  await page.goto("/prepare");
  await page.getByRole("button", { name: /A raise you were promised/ }).click();
  await expect(page.getByRole("textbox", { name: "What do you want from it?" })).toHaveValue("The raise we agreed on in April");
  await page.getByRole("button", { name: "Find the hard moments" }).click();
  await expect(page.getByRole("heading", { name: "They might say" })).toBeVisible();
}
const rehearse = async (page: Page) => { await page.getByRole("link", { name: /^Rehearse (these|this)/ }).click(); await expect(page.getByRole("heading", { name: /gone as far as I can on salary/ })).toBeVisible(); };
const answer = async (page: Page, text: string) => { await page.getByRole("textbox", { name: /What do you say|Try again/ }).fill(text); await page.getByRole("button", { name: "Save answer" }).click(); };

test("E50 an example goes from a worry to a card, and the better answer is the one that is kept @phone", async ({ page }) => {
  await example(page);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await rehearse(page);
  await page.getByRole("button", { name: "Play the line", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause the line" })).toBeVisible();
  await expect(page.getByText("Prerecorded with Sarvam's Bulbul")).toBeVisible();

  await answer(page, "Oh. Okay, I understand.");
  await expect(page.getByRole("heading", { name: "Your answer", exact: true })).toBeFocused();
  await answer(page, BETTER);
  await expect(page.getByRole("heading", { name: "Compare your answers" })).toBeVisible();
  const second = page.getByRole("article", { name: /Answer 2/ });
  await expect(second).toContainText("You used a fact they can check."); // the quote is the sentence that says so
  await expect(second.locator("mark")).toHaveText("We agreed in April to look at my pay, and two people joined my team since then.");
  await second.getByRole("button", { name: /Use this one/ }).click();
  await expect(second).toContainText("On your card");

  await page.getByRole("button", { name: "Next line" }).click();
  await expect(page.getByRole("heading", { name: /What should I tell finance/ })).toBeFocused();
  await page.getByRole("link", { name: "Take it with you" }).click();
  const card = page.getByRole("article", { name: "Your card" });
  await expect(card).toContainText(BETTER);
  await expect(card).not.toContainText("Oh. Okay");
  await expect(card.getByText("Not answered yet.")).toHaveCount(2);
  await card.getByRole("button", { name: "Write it: I'll start with" }).click();
  await card.getByRole("textbox", { name: "I'll start with" }).fill("Thank you for making time.");
  await card.getByRole("button", { name: "Done" }).click();
  await page.reload();
  await expect(card).toContainText("Thank you for making time.");
});

test("E51 somebody's own talk needs three answers and no pointer, and a heading is picked, never guessed", async ({ page }) => {
  await page.goto("/prepare");
  const who = page.getByRole("textbox", { name: "Who will you talk to?" });
  await who.focus(); await page.keyboard.type("My team lead"); await page.keyboard.press("Enter");
  await page.keyboard.type("Two evenings a week without calls"); await page.keyboard.press("Enter");
  await page.keyboard.type("You're not a team player then."); await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Two evenings a week without calls" })).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(1); // their own sentence, and nothing of ours yet
  await page.getByRole("button", { name: "Saying no to more work" }).focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  const fact = page.getByRole("textbox", { name: "Another fact" });
  await fact.focus(); await page.keyboard.type("I took nine calls last week"); await page.keyboard.press("Enter");
  await expect(page.getByText("I took nine calls last week")).toBeVisible();
  await page.getByRole("link", { name: "Rehearse these 3" }).focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "You're not a team player then." })).toBeVisible();
  await expect(page.getByText(/There's no recording of your own line/)).toBeVisible(); // silent, and it says why
  await expect(page.getByRole("button", { name: /^Play/ })).toHaveCount(0);
});

test("E52 it can be closed in the middle, continued, and deleted with everything in it", async ({ page }) => {
  await example(page); await rehearse(page);
  await answer(page, BETTER); await page.getByRole("button", { name: /Use this one/ }).click();
  await page.getByRole("button", { name: "Next line" }).click();
  await page.getByRole("textbox", { name: "What do you say?" }).fill("Half a thought");
  await expect.poll(async () => JSON.stringify((await kept(page)).preparations)).toContain("Half a thought");
  await page.goto("/prepare");
  await page.getByRole("link", { name: /^Continue ?The raise we agreed on in April/ }).click();
  await expect(page.getByRole("heading", { name: /What should I tell finance/ })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "What do you say?" })).toHaveValue("Half a thought");
  await expect.poll(async () => (await kept(page)).audio).toBeGreaterThan(0);
  await page.goto("/prepare");
  await page.getByRole("button", { name: /^Delete: The raise/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete preparation" }).click();
  await expect(page.getByRole("link", { name: /^Continue/ })).toHaveCount(0);
  await expect.poll(() => kept(page)).toEqual({ preparations: [], audio: 0 });
});

test("E53 a talk we don't rehearse is refused in place: nothing is saved and nothing is sent", async ({ page }) => {
  await page.goto("/prepare");
  const sent: string[] = []; page.on("request", (r) => { if (r.url().includes("/api/") && r.method() === "POST") sent.push(r.url()); });
  await page.getByRole("textbox", { name: "Who will you talk to?" }).fill("My lawyer");
  await page.getByRole("textbox", { name: "What do you want from it?" }).fill("To practise my testimony in court");
  await page.getByRole("button", { name: "Find the hard moments" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Please prepare that with a lawyer." })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "What do you want from it?" })).toHaveValue("To practise my testimony in court");
  expect(sent).toEqual([]); expect((await kept(page)).preparations).toEqual([]);
});

test("E54 pressing twice saves one answer, and the notes are asked for once", async ({ page }) => {
  let asked = 0; page.on("request", (r) => { if (r.url().includes("/api/assess")) asked++; });
  await example(page); await rehearse(page);
  await page.getByRole("textbox", { name: "What do you say?" }).fill(BETTER);
  await page.getByRole("button", { name: "Save answer" }).dblclick();
  await expect.poll(async () => (await answered(page)).map((a) => a.checked)).toEqual(["done"]);
  await answer(page, BETTER); // the same words again are kept, and not looked at again
  await expect.poll(async () => (await answered(page)).map((a) => a.checked)).toEqual(["done", "done"]);
  expect(asked).toBe(1);
});

test.describe("when the notes fail", () => {
  test.use({ allow: ["503"] });
  test("E55 the answer is safe, the page says so, and asking again works", async ({ page }) => {
    await page.route("**/api/assess", (r) => r.fulfill({ status: 503, json: { error: { code: "provider_down", message: "Down", retryable: true } } }), { times: 1 });
    await example(page); await rehearse(page); await answer(page, BETTER);
    await expect(page.getByText("Your answer is saved. The notes didn't come.")).toBeVisible();
    await page.getByRole("button", { name: "Get the notes" }).click();
    await expect(page.getByRole("article", { name: /Answer 1/ })).toContainText("You used a fact they can check.");
  });
});

test("E56 five lines are the most, and a language nobody has written lines in says so", async ({ page }) => {
  await example(page);
  await page.getByRole("checkbox").nth(3).check(); await page.getByRole("checkbox").nth(4).check();
  await page.getByRole("textbox", { name: "Another line they might say" }).fill("We'll see next year."); await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox", { name: "We'll see next year." })).toBeDisabled();
  await expect(page.getByText("Five is the most. Untick one to swap it.")).toBeVisible();
  await page.goto("/prepare"); await page.getByRole("button", { name: /Leaving early/ }).click();
  await page.getByRole("combobox", { name: "They speak" }).selectOption("te-IN");
  await page.getByRole("button", { name: "Find the hard moments" }).click();
  await expect(page.getByText(/Nobody has written common lines for this in Telugu yet/)).toBeVisible();
});

const axe = async (page: Page, where: string) => {
  await expect(page).toHaveTitle(/Ananta/); // it arrives a moment after the page when moving between tabs
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1] ?? ""}`).slice(0, 4).join(" | ")}`)).toEqual([]);
};
for (const width of [320, 390, 768, 1024, 1280, 1440]) test(`E57 every step fits at ${width}, passes axe, and its main action is in reach`, async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width, height: 844 }); await page.emulateMedia({ reducedMotion: "reduce" });
  const look = async (where: string) => { expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where} scrolls sideways`).toBeLessThanOrEqual(0); await axe(page, where); await page.screenshot({ path: `test-results/screens/prepare-${where}-${width}.png`, fullPage: true }); };
  await page.goto("/prepare"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await look("start");
  await page.getByRole("button", { name: "Find the hard moments" }).click(); await expect(page.getByText("One sentence is enough.")).toBeVisible(); await look("wrong");
  await example(page); await look("lines"); await rehearse(page); await look("line");
  await answer(page, "Oh. Okay, I understand."); await answer(page, BETTER); await expect(page.getByRole("article", { name: /Answer 2/ })).toContainText("Worked"); await page.getByRole("article", { name: /Answer 2/ }).getByRole("button", { name: /Use this one/ }).click(); await look("answers");
  await page.getByRole("link", { name: "Take it with you" }).click(); await expect(page.getByRole("article", { name: "Your card" })).toBeVisible(); await look("card");
  await page.goto("/prepare"); await expect(page.getByRole("link", { name: /^Continue/ })).toBeVisible(); await look("return");
});

test("E58 the card prints on one page, copies as text, and says which sentences are ours", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await example(page); await page.getByRole("checkbox").nth(3).check(); await page.getByRole("checkbox").nth(4).check();
  await page.getByRole("link", { name: "Rehearse these 5" }).click();
  for (let i = 0; i < 5; i++) { await answer(page, BETTER); await page.getByRole("button", { name: /Use this one/ }).click(); if (i < 4) { await page.getByRole("button", { name: "Next line" }).click(); await expect(page.getByRole("textbox", { name: "What do you say?" })).toBeVisible(); } }
  await page.getByRole("link", { name: "See your card" }).click();
  await expect(page.getByText("Our suggestion")).toHaveCount(2);
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
  await page.getByRole("button", { name: "Copy as text" }).click(); await expect(page.getByText("Copied.")).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain(`Me: ${BETTER}`); expect(text).not.toContain("Our suggestion");
});

test("E59 the menu, the conversations page and Help lead to Prepare, and Research says what exists", async ({ page }) => {
  await page.goto("/scenarios"); await expect(page).toHaveTitle(/Conversations/); await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toContainText(["Prepare", "Conversations", "Your sessions"]);
  await page.getByRole("link", { name: /Have a conversation coming up/ }).click(); await expect(page).toHaveURL(/\/prepare$/);
  await page.goto("/help"); await expect(page.getByRole("heading", { name: "Preparing for your own conversation" })).toBeVisible(); await expect(page.getByRole("main")).not.toContainText("Discover"); await expect(page.getByRole("main")).toContainText("it goes to our own server");
  await page.goto("/research"); const main = page.getByRole("main");
  await expect(main).toContainText("6 of 36"); await expect(main).not.toContainText("0 of 36"); await expect(page.getByRole("heading", { name: "Three pieces of work, kept apart" })).toBeVisible();
  await expect(main.getByText("Not run", { exact: true })).toBeVisible(); await expect(main.getByText("Proposed", { exact: true })).toBeVisible();
});

test("E60 deleting everything takes preparations too, and says so first", async ({ page }) => {
  await example(page); await page.goto("/settings"); await page.getByRole("button", { name: "Delete everything" }).click();
  const ask = page.getByRole("dialog"); await expect(ask).toContainText(/preparation/); await ask.getByRole("button", { name: "Delete it all" }).click(); await expect(page.getByText("Everything was deleted from this browser.")).toBeVisible();
  await page.goto("/prepare"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await expect(page.getByRole("heading", { name: "Coming up" })).toHaveCount(0);
});

test("E61 what an answer is sent with, and where, is said on the page where it happens", async ({ page }) => {
  await example(page); await rehearse(page); const sent: { url: string; body: string }[] = []; page.on("request", (r) => { if (r.method() === "POST") sent.push({ url: r.url(), body: r.postData() ?? "" }); });
  await answer(page, BETTER); await expect(page.getByText("You used a fact they can check.")).toBeVisible();
  await expect(page.getByText(/go to Ananta's own server/)).toBeVisible(); await expect(page.getByText(/keeps nothing/)).toBeVisible();
  expect(sent.map((x) => new URL(x.url).pathname)).toEqual(["/api/assess"]); expect(new URL(sent[0]!.url).origin).toBe(new URL(page.url()).origin); expect(sent[0]!.body).toContain("I led the March launch");
});
