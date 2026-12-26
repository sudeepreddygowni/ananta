import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, saved, say, test } from "./app";
import { closed, open, pretend, refuse } from "./pretend";

/** Preparing with live models. The answers are written here, so this checks the screens and what they send. It says nothing about any Sarvam model. */
type Kept = { id: string; sessionIds: string[]; lines: { text: string; from: string; on: boolean; chosen: string | null; answers: { text: string; input: string; helped: boolean; checked: string; source: string | null; fromTalk: unknown }[] }[] };
const kept = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("ananta"); r.onsuccess = () => ok(r.result); r.onerror = () => no(new Error("no store")); });
  const all = await new Promise<unknown[]>((ok) => { const r = db.transaction("tests").objectStore("tests").getAll(); r.onsuccess = () => ok(r.result); }); db.close();
  return (all as { format?: string }[]).filter((x) => x.format === "ananta.preparation")[0] as unknown as Kept;
});
const NEW = ["The budget for this year is closed.", "Why should you get it before the others?", "What would settle this for you today?"], HEARD = "Because two people joined my team since then.";
const judge = (id: string, answer: "yes" | "no", quote: string) => ({ questionId: id, kind: "yes-no", answer, probability: 0.95, status: "clear", evidence: [{ nodeId: "n", quote, start: 0, end: quote.length }] });

async function live(page: Page) {
  const { seen, state } = await pretend(page); state.access = open;
  const on = (path: string, answer: (b: Record<string, string>) => object) => page.route(`**/api/${path}*`, async (r) => {
    seen.push({ path, headers: r.request().headers(), body: path === "transcribe" ? r.request().url() : r.request().postData() });
    if (r.request().headers()["x-ananta-mode"] !== "live") return r.fallback();
    if (state.ended) return refuse(r, 401, "unauthorised", "Your access has ended.");
    return r.fulfill({ headers: { "x-ananta-cost": "30" }, json: { source: "live", ...answer(path === "transcribe" ? {} : JSON.parse(r.request().postData()!)) } });
  });
  await on("lines", () => ({ lines: NEW.map((text, i) => ({ text, kind: ["refuses", "doubts", "opens"][i] })) }));
  await on("transcribe", () => ({ text: HEARD, languageCode: "en-IN", durationSec: 2 }));
  await on("assess", (b) => ({ judgements: [/because/i.test(b.reply!) ? judge("why", "yes", b.reply!) : judge("why", "no", b.reply!)] }));
  await on("assist", () => ({ hint: "Say what changed.", why: "They asked for a reason.", explainedIn: "en-IN", steps: [], phrases: [], rewrites: [], suggestions: [{ id: "s1", approach: "With your fact", text: "My work has grown because [what changed].", why: "They can check it.", needs: ["what changed"] }] }));
  await on("translate", () => ({ text: "We agreed on this in April." }));
  await on("turn", (b) => { const s = b.state as unknown as { turn: number }; return { character: { text: s.turn ? "Fine. Then let's say May." : NEW[0], delivery: "neutral" }, state: { ...s, turn: s.turn + 1 } }; });
  return { seen, state, sent: (path: string) => seen.filter((c) => c.path === path) };
}
const theirLines = (page: Page) => page.getByRole("region", { name: "They might say" });
const agree = (page: Page) => page.getByRole("checkbox", { name: /I agree to send these to Sarvam AI/ }).check();
async function fill(page: Page, dread = "You always ask at the wrong time.") {
  await page.getByRole("textbox", { name: "Who will you talk to?" }).fill("My manager"); await page.getByRole("textbox", { name: "What do you want from it?" }).fill("The raise we agreed on in April");
  await page.getByRole("textbox", { name: "What do you hope they won't say?" }).fill(dread); await page.getByRole("button", { name: "Find the hard moments" }).click();
  await expect(page.getByRole("heading", { name: "They might say" })).toBeVisible();
}
const found = async (page: Page) => { await page.goto("/prepare"); await agree(page); await fill(page); await expect(page.getByRole("checkbox", { name: NEW[0] })).toBeChecked(); };
const box = (page: Page) => page.getByRole("textbox", { name: /What do you say|Try again/ }), save = (page: Page) => page.getByRole("button", { name: "Save answer" }).click();
test.use({ allow: ["Failed to load resource"] });

test("P1 nothing goes to a model before they agree, and then their own line comes first with two suggestions ticked @phone", async ({ page }) => {
  const { sent } = await live(page); await page.goto("/prepare");
  await expect(page.getByText(/go to Sarvam AI/).first()).toBeVisible(); await fill(page);
  await expect(page.getByRole("button", { name: "Suggest lines for me" })).toHaveCount(0); expect(sent("lines")).toEqual([]);
  await agree(page); await page.getByRole("button", { name: "Suggest lines for me" }).click();
  await expect(page.getByRole("checkbox", { name: NEW[0] })).toBeChecked(); await expect(theirLines(page).getByRole("checkbox", { checked: true })).toHaveCount(3); await expect(theirLines(page).getByRole("checkbox").first()).toHaveAccessibleName("You always ask at the wrong time.");
  await expect(page.getByText(/written by a Sarvam model/)).toBeVisible();
  const p = await kept(page), [call] = sent("lines"); expect(sent("lines")).toHaveLength(1); expect(call!.headers).toMatchObject({ "x-ananta-mode": "live", "x-ananta-conversation": p.id }); expect(p.lines.map((l) => l.from)).toEqual(["you", "suggested", "suggested", "suggested"]);
});

test("P2 having agreed, the form asks once, and opening the page again asks for nothing", async ({ page }) => {
  const { sent } = await live(page); await found(page); expect(sent("lines")).toHaveLength(1);
  await page.reload(); await expect(page.getByRole("checkbox", { name: NEW[0] })).toBeChecked(); await expect(page.getByRole("button", { name: "Suggest others" })).toBeEnabled(); await page.goBack().catch(() => {}); expect(sent("lines")).toHaveLength(1);
});

test("P3 when suggesting fails, the page says why, nothing of ours is passed off as a suggestion, and both other ways work", async ({ page }) => {
  await live(page); await page.route("**/api/lines", (r) => refuse(r, 502, "model_invalid", "x")); await page.goto("/prepare"); await agree(page); await fill(page);
  await expect(page.getByRole("alert").filter({ hasText: "What came back wasn't good enough to show. You can write your own below, or pick common ones." })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /wrong time/ })).toBeChecked(); expect((await kept(page)).lines).toHaveLength(1);
  await page.getByRole("button", { name: "Asking for a raise" }).click(); await expect(theirLines(page).getByRole("checkbox", { checked: true })).toHaveCount(3); expect((await kept(page)).lines.some((l) => l.from === "suggested")).toBe(false);
});

test("P4 their own line is spoken when asked, once, and an answer can be spoken, checked and saved", async ({ page }) => {
  const { sent } = await live(page); await found(page); await page.getByRole("link", { name: "Rehearse these 3" }).click();
  await expect(page.getByRole("heading", { name: "You always ask at the wrong time." })).toBeVisible(); await page.waitForTimeout(300); expect(sent("speech")).toEqual([]);
  await page.getByRole("button", { name: "Hear this line" }).click(); await expect(page.getByText(/An AI voice, made with Sarvam's Bulbul/)).toBeVisible(); await expect(page.getByRole("slider", { name: "Position in the line" })).toBeVisible();
  await page.reload(); await expect(page.getByRole("slider", { name: "Position in the line" })).toBeVisible(); expect(sent("speech")).toHaveLength(1); // kept in this browser
  await page.getByRole("button", { name: "Speak", exact: true }).click(); await expect(page.getByRole("timer")).toHaveText("1 s"); await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(box(page)).toHaveValue(HEARD); await expect(page.getByText("Check the words before you save.")).toBeVisible(); expect((await kept(page)).lines[0]!.answers).toEqual([]);
  await box(page).fill(`${HEARD} Can we fix a date?`); await save(page); await expect(page.getByRole("article", { name: /Answer 1/ })).toContainText("You gave a reason.");
  await expect.poll(async () => (await kept(page)).lines[0]!.answers).toMatchObject([{ input: "voice", helped: false, checked: "done", source: "live" }]); await expect(page.getByText(/A Sarvam model answered/)).toBeVisible();
  expect(sent("transcribe")[0]!.body).toContain("scenarioId=own"); expect(JSON.parse(sent("assess")[0]!.body!)).toMatchObject({ settings: { scenarioId: "own", own: { who: "My manager" } } });
});

test("P5 a line somebody already recorded plays from the recording, and costs nothing", async ({ page }) => {
  const { sent } = await live(page); await page.goto("/prepare"); await agree(page); await page.getByRole("button", { name: /A raise you were promised/ }).click(); await page.getByRole("button", { name: "Find the hard moments" }).click();
  await expect(page.getByRole("checkbox", { name: NEW[0] })).toBeChecked(); await page.getByRole("checkbox", { name: NEW[0] }).uncheck(); await page.getByRole("checkbox", { name: NEW[1] }).uncheck(); await page.getByRole("checkbox", { name: NEW[2] }).uncheck();
  await page.getByRole("checkbox", { name: /gone as far as I can on salary/ }).check(); await page.getByRole("link", { name: "Rehearse this line" }).click(); await expect(page.getByText("Prerecorded with Sarvam's Bulbul")).toBeVisible(); expect(sent("speech")).toEqual([]);
});

test("P6 a missing reason points to a fact of theirs, and help never saves a gap", async ({ page }) => {
  const { sent } = await live(page); await found(page); const fact = page.getByRole("textbox", { name: "Another fact" }); await fact.fill("Two people joined my team"); await page.keyboard.press("Enter"); await page.getByRole("link", { name: "Rehearse these 3" }).click();
  await box(page).fill("I would like the raise."); await save(page); await expect(page.getByRole("article", { name: /Answer 1/ })).toContainText("You have a fact for this: “Two people joined my team”");
  await page.getByRole("button", { name: "Help me word it" }).click(); await expect(page.getByText("Say what changed.")).toBeVisible(); await page.getByRole("button", { name: /Use and edit: With your fact/ }).click();
  await expect(box(page)).toHaveValue("My work has grown because [what changed]."); await save(page); await expect(page.getByRole("alert").filter({ hasText: "Fill in the parts in [brackets] first" })).toBeVisible(); expect((await kept(page)).lines[0]!.answers).toHaveLength(1);
  await box(page).fill("My work has grown because two people joined."); await save(page); await expect.poll(async () => (await kept(page)).lines[0]!.answers[1]).toMatchObject({ helped: true, input: "text" });
  expect(JSON.parse(sent("assist")[0]!.body!)).toMatchObject({ settings: { scenarioId: "own", own: { facts: ["Two people joined my team"] } }, previousLine: "You always ask at the wrong time." });
});

test("P7 when access ends in the middle, the answer is safe, the page says so, and a code opens it again", async ({ page }) => {
  const { state, sent } = await live(page); await found(page); await page.getByRole("link", { name: "Rehearse these 3" }).click(); state.ended = true; state.access = closed;
  await box(page).fill("Because we agreed on it."); await save(page); await expect(page.getByText(/Live AI has closed/).first()).toBeVisible(); await expect.poll(async () => (await kept(page)).lines[0]!.answers).toMatchObject([{ text: "Because we agreed on it.", checked: "failed", source: null }]);
  await page.getByLabel("Live access code").fill("the-right-code"); await page.getByRole("button", { name: "Go live" }).click(); await page.getByRole("button", { name: "Get the notes" }).click();
  await expect(page.getByRole("article", { name: /Answer 1/ })).toContainText("You gave a reason."); expect(sent("assess").every((c) => c.headers["x-ananta-mode"] === "live")).toBe(true);
});

test("P8 a whole conversation takes their lines along, and brings back only what they choose @phone", async ({ page }) => {
  const { sent } = await live(page); await found(page); await page.getByRole("link", { name: "Rehearse these 3" }).click();
  await page.getByRole("button", { name: "Practise it whole" }).filter({ visible: true }).click(); const ask = page.getByRole("dialog"); await expect(ask).toContainText("About ten minutes, with a made-up character."); await ask.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("The raise we agreed on in April").first()).toBeVisible(); await expect(page.getByText(/made-up character/).first()).toBeVisible();
  for (const t of ["I'd like the raise we agreed on.", "Because two people joined my team."]) await say(page, t);
  expect(JSON.parse(sent("turn")[0]!.body!).settings.own).toMatchObject({ want: "The raise we agreed on in April", lines: expect.arrayContaining(["You always ask at the wrong time.", NEW[0]]) });
  const p = await kept(page), { sessions } = await saved(page); expect(p.sessionIds).toEqual([(sessions[0] as { id: string }).id]); expect(p.lines.flatMap((l) => l.answers)).toEqual([]); // nothing is copied by itself
  await expect.poll(async () => (await saved(page)).nodes.filter((n) => n.user && !n.judgements.length).length).toBe(0); await page.goto(page.url().replace("simulation", "review"));
  await expect(page.getByRole("heading", { name: /What this character was listening for/ })).toBeVisible(); await expect(page.getByRole("main")).not.toContainText("Your counterpart");
  const keep = page.getByRole("region", { name: "Keep it for the real one" }); await keep.getByRole("button", { name: /Keep under line 2/ }).click(); await expect(keep.getByRole("status")).toContainText("Kept under line 2");
  await page.getByRole("link", { name: "Back to your preparation" }).first().click(); const back = page.getByRole("region", { name: "From the whole conversation" }); await expect(back.getByRole("listitem")).toHaveCount(2); await expect(back.getByRole("listitem").nth(1)).toContainText("Kept under line 2");
  await back.getByRole("listitem").first().getByRole("button", { name: "Add as a new line" }).click(); await expect(back.getByRole("listitem").first()).toContainText("Kept as a new line"); await back.getByRole("button", { name: "Close" }).click(); await expect(back).toHaveCount(0);
  const q = await kept(page); expect(q.lines[1]!.answers).toMatchObject([{ text: "Because two people joined my team.", checked: "done", source: "live", fromTalk: { sessionId: p.sessionIds[0] } }]); expect(q.lines.at(-1)).toMatchObject({ from: "conversation", answers: [{ text: "I'd like the raise we agreed on." }] });
  await page.getByRole("link", { name: "Take it with you" }).click(); const card = page.getByRole("article", { name: "Your card" }); await expect(card).toContainText("Because two people joined my team."); await expect(card).toContainText("I'd like the raise we agreed on.");
});

test("P9 an answer can start in another language, and the first words stay beside it", async ({ page }) => {
  const { sent } = await live(page); await found(page); await page.getByRole("link", { name: "Rehearse these 3" }).click(); await page.getByRole("button", { name: "Say it in another language first" }).click();
  await page.getByRole("combobox", { name: "Your language" }).selectOption("te-IN"); await page.getByRole("textbox", { name: "In your language" }).fill("మనం ఏప్రిల్‌లో దీనికి ఒప్పుకున్నాం."); await page.getByRole("button", { name: "Put it in English" }).click();
  await expect(box(page)).toHaveValue("We agreed on this in April."); await expect(page.getByText("మనం ఏప్రిల్‌లో దీనికి ఒప్పుకున్నాం.")).toBeVisible(); await expect(page.getByText("Check it. Translation can change what you mean.")).toBeVisible();
  expect(JSON.parse(sent("translate")[0]!.body!)).toMatchObject({ from: "te-IN", to: "en-IN", style: "everyday" });
});

test("P10 with live models every spoken language is open, and only in this version", async ({ page }) => {
  await live(page); await page.goto("/prepare"); await expect(page.getByRole("combobox", { name: "They speak" }).getByRole("option")).toHaveCount(4); await agree(page); await expect(page.getByRole("combobox", { name: "They speak" }).getByRole("option")).toHaveCount(12);
});

for (const width of [320, 768, 1440]) test(`P11 the live steps fit and pass axe at ${width}`, async ({ page }) => {
  test.setTimeout(60_000); await page.setViewportSize({ width, height: 844 }); await page.emulateMedia({ reducedMotion: "reduce" }); await live(page);
  const look = async (where: string) => {
    await expect(page).toHaveTitle(/Ananta/); expect(await page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth <= w ? [] : [...document.querySelectorAll("main *")].filter((x) => x.getBoundingClientRect().right > w + 1).map((x) => `${x.tagName}.${x.className} ${Math.round(x.getBoundingClientRect().right)}: ${x.textContent!.slice(0, 40)}`).slice(0, 8); }), `${where} scrolls sideways`).toEqual([]);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${where}: ${v.id} ${v.nodes[0]!.target.join(" ")}`)).toEqual([]); await page.screenshot({ path: `test-results/screens/prepare-live-${where}-${width}.png`, fullPage: true });
  };
  await page.goto("/prepare"); await expect(page.getByRole("checkbox", { name: /I agree/ })).toBeVisible(); await look("start"); await found(page); await look("lines"); await page.getByRole("link", { name: "Rehearse these 3" }).click();
  await page.getByRole("button", { name: "Hear this line" }).click(); await expect(page.getByRole("slider", { name: "Position in the line" })).toBeVisible(); await page.getByRole("button", { name: "Help me word it" }).click(); await expect(page.getByText("Say what changed.")).toBeVisible(); await look("line");
  await page.getByRole("button", { name: "Hide help" }).click(); await page.getByRole("button", { name: "Practise it whole" }).filter({ visible: true }).click(); await look("talk"); await page.getByRole("dialog").getByRole("button", { name: "Start", exact: true }).click();
  await say(page, "I'd like the raise we agreed on."); await look("whole");
  await page.goto(page.url().replace("simulation", "review")); await expect(page.getByRole("region", { name: "Keep it for the real one" })).toBeVisible(); await look("review"); await page.getByRole("link", { name: "Back to your preparation" }).first().click(); await expect(page.getByRole("region", { name: "From the whole conversation" })).toBeVisible(); await look("back");
});
