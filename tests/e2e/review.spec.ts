import type { Page } from "@playwright/test";
import sample from "../../src/features/lab/corpora/sample-1.json" with { type: "json" };
import { expect, test } from "./app";

/** An invented review. The clips are the published Bulbul samples, and the questions were made up here. The owner's own files are never read or written. */
const clip = (id: string) => { const { file, sha256 } = sample.stimuli.find((x) => x.id === id)!; return { file, sha256 }; };
const pairs = ["EN-1", "HI-2"].map((id) => { const p = sample.pairs.find((x) => x.scriptId === id)!, { language, text } = sample.stimuli.find((x) => x.id === p.x)!; return { scriptId: id, language, text, first: clip(p.x), second: clip(p.y) }; });
const line = (scriptId: string, language: string, text: string, needed: boolean) => ({ scriptId, language, text, means: "What it means in English", delivery: "neutral", needed, recorded: false, listenFor: [{ word: text.split(" ")[0]!, why: "the first word" }], doubts: [{ what: "It may sound stiff.", instead: "दूसरा वाक्य" }] });
const lines = [line("HI-1", "hi-IN", "पहला वाक्य यहाँ है", true), line("TE-1", "te-IN", "మొదటి వాక్యం ఇది", false)];
type Any = Record<string, unknown>;

async function open(page: Page, part = "") {
  const review = { schema: "ananta.owner-review", createdAt: "2026-12-26T10:00:00.000Z", corpus: { id: "pilot-1", checksum: "x" }, run: "run-1", voices: { answers: [] as Any[], submittedAt: null as string | null }, plans: { answers: [] as Any[], submittedAt: null as string | null }, scripts: { answers: [] as Any[], readers: {} as Any } };
  const at = "2026-12-26T10:00:00.000Z", asked: Any[] = [], put = (list: Any[], key: string, x: Any) => { const i = list.findIndex((y) => y[key] === x[key]); if (i < 0) list.push(x); else list[i] = x; };
  await page.route("**/api/review", async (r) => {
    if (r.request().method() === "PUT") {
      const { do: what, ...c } = r.request().postDataJSON() as Any; asked.push({ do: what, ...c });
      if (what === "voice") put(review.voices.answers, "scriptId", { ...c, first: "s1", second: "s2", at });
      if (what === "plan") put(review.plans.answers, "person", { ...c, at });
      if (what === "line") put(review.scripts.answers, "scriptId", { ...c, at });
      if (what === "reader") review.scripts.readers[c.language as string] = c.who;
      if (what === "submit") review[c.part as "voices" | "plans"].submittedAt = at;
    }
    await r.fulfill({ json: { pairs, plans: [{ person: "nurse", details: ["Ward nurse, invented hospital"], job: "Lead a ward.", A: ["A question from set A?"], B: ["A question from set B?", "Another one?"] }], lines, review } });
  });
  await page.goto(`/lab/review${part && `?part=${part}`}`);
  return { asked, review };
}

test("E40 the owner rates both recordings blind, can go back, and hands them in once @phone", async ({ page }) => {
  test.setTimeout(120_000);
  const { asked } = await open(page); await expect(page.getByText("0 of 2 answered")).toBeVisible();
  await page.getByRole("link", { name: "Open" }).first().click();
  for (const n of [1, 2]) {
    await expect(page.getByText(`Recordings. ${n} of 2`)).toBeVisible(); const go = page.getByRole("button", { name: "Save and go on" }); await expect(go).toBeDisabled(); await expect(page.getByRole("radio").first()).toBeDisabled();
    for (const name of ["Play first clip", "Play second clip"]) { const b = page.getByRole("button", { name }); await b.click(); await expect(b).toContainText("Heard", { ignoreCase: false, timeout: 20_000 }); }
    if (n === 2) await page.getByRole("checkbox", { name: /don't know this language/ }).check();
    for (const g of await page.getByRole("group", { name: n === 2 ? /natural|easy|delivery/ : /natural|words|easy|delivery/ }).all()) await g.getByRole("radio", { name: /^4 of 5/ }).check();
    await page.getByRole("group", { name: /fault in the first/ }).getByRole("checkbox", { name: "No fault" }).check(); await expect(go).toBeDisabled();
    const second = page.getByRole("group", { name: /fault in the second/ }); await second.getByRole("checkbox", { name: "Cut off" }).check(); await second.getByRole("textbox").fill("At the end");
    await page.getByRole("radio", { name: "Second", exact: true }).check(); await go.click();
  }
  expect(asked[0]).toMatchObject({ do: "voice", scriptId: "EN-1", preferred: "second", firstMarks: { natural: 4, words: 4, defects: [] }, secondMarks: { defects: ["cut"], note: "At the end" } }); expect(asked[1]).toMatchObject({ firstMarks: { words: null } });
  await expect(page.getByRole("heading", { name: "Hand these answers in?" })).toBeVisible(); await page.getByRole("button", { name: "Go back one" }).click(); await expect(page.getByRole("radio", { name: "Second", exact: true })).toBeChecked(); await page.getByRole("button", { name: "Save and go on" }).click();
  await page.getByRole("button", { name: "Hand in" }).click(); await expect(page.getByRole("heading", { name: "Recordings: handed in" })).toBeVisible(); await expect(page.getByRole("button", { name: /Play|Go back/ })).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText(/Bulbul|checkpoint|105B|GLM|Token/);
});

test("E41 the owner chooses between two sets of questions and approves the lines @phone", async ({ page }) => {
  const { asked } = await open(page, "plans"); await expect(page.getByRole("region", { name: "Set B" })).toContainText("Another one?"); await page.getByRole("radio", { name: "Set B" }).check(); await page.getByRole("button", { name: "Save and go on" }).click(); await page.getByRole("button", { name: "Hand in" }).click(); await expect(page.getByRole("heading", { name: /handed in/ })).toBeVisible();
  expect(asked[0]).toMatchObject({ do: "plan", person: "nurse", chose: "B" });
  await page.getByRole("link", { name: "Back to the review" }).click(); await page.getByRole("link", { name: "Open" }).last().click(); await expect(page.getByText(/No fluent person has read them yet/)).toBeVisible();
  await page.getByRole("region", { name: "Hindi" }).getByRole("radio", { name: "I did, and I'm fluent" }).check(); const hindi = page.getByRole("article", { name: "HI-1" }); await hindi.getByRole("button", { name: "Approve as written" }).click(); await expect(hindi).toContainText("Approved");
  const telugu = page.getByRole("article", { name: "TE-1" }); await telugu.getByRole("button", { name: "Ask for a change" }).click(); await expect(telugu.getByRole("button", { name: "Ask for this change" })).toBeDisabled(); await telugu.getByRole("textbox").first().fill("కొత్త వాక్యం"); await telugu.getByRole("button", { name: "Ask for this change" }).click(); await expect(telugu).toContainText("Change asked for");
  expect(asked).toContainEqual({ do: "reader", language: "hi-IN", who: "me" }); expect(asked.at(-1)).toMatchObject({ scriptId: "TE-1", verdict: "change", suggested: "కొత్త వాక్యం" });
  await page.getByRole("link", { name: "Back to the review" }).click(); await expect(page.getByText("1 of 1 needed lines approved")).toBeVisible();
});

test.describe("when nothing can be saved or found", () => {
  test.use({ allow: ["404", "409"] });
  test("E42 the page says so and keeps the answer on the screen", async ({ page }) => {
    await open(page, "plans"); await expect(page.getByRole("radio", { name: "Set A" })).toBeVisible(); await page.unroute("**/api/review"); await page.route("**/api/review", (r) => r.fulfill({ status: 409, json: { error: { code: "conflict", message: "This part was handed in, so it can't be changed." } } }));
    await page.getByRole("radio", { name: "Set A" }).check(); await page.getByRole("button", { name: "Save and go on" }).click(); await expect(page.getByRole("alert").filter({ hasText: "handed in" })).toBeVisible(); await expect(page.getByRole("radio", { name: "Set A" })).toBeChecked();
    await page.unroute("**/api/review"); await page.route("**/api/review", (r) => r.fulfill({ status: 404, json: { error: { code: "not_found", message: "There is nothing here." } } })); await page.reload(); await expect(page.getByRole("heading", { name: "There is no review here" })).toBeVisible();
  });
});
