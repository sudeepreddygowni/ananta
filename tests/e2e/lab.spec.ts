import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { encodeWav } from "../../src/lib/wav";
import { expect, test } from "./app";

/** Counts every start of a sound, and keeps the element that plays it. */
const listen = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { starts: number; el: HTMLMediaElement }; w.starts = 0;
  const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { w.starts++; w.el = this; return play.call(this); };
});
const starts = (page: Page) => page.evaluate(() => (window as unknown as { starts: number }).starts);
const sound = (page: Page) => page.evaluate(() => { const { el } = window as unknown as { el: HTMLMediaElement }; return { paused: el.paused, time: el.currentTime, rate: el.playbackRate, volume: el.volume }; });
const text = (page: Page) => page.getByRole("textbox", { name: "Text to speak" });
const play = (page: Page) => page.getByRole("button", { name: "Play the line", exact: true });

test("S1 a first visit: one press plays a real recording, says it is prerecorded, and offers nothing it can't do @phone", async ({ page }) => {
  await listen(page); const asked: string[] = []; page.on("request", (r) => { if (r.url().includes("/api/speech")) asked.push(r.url()); });
  await page.goto("/lab"); await expect(page.getByRole("heading", { level: 1, name: "Speech Studio" })).toBeVisible();
  await expect(page.getByText("Prerecorded", { exact: true })).toBeVisible(); await expect(text(page)).toHaveValue(/^आपने कहा कि टीम ने/); await expect(page.getByText(/A fluent speaker still has to check/)).toBeVisible();
  await play(page).click(); await expect(page.getByRole("button", { name: "Pause the line" })).toBeVisible();
  await expect.poll(async () => Number(await page.getByRole("slider", { name: "Position in the line" }).inputValue())).toBeGreaterThan(0.2);
  await expect(page.getByRole("button", { name: /generate/i })).toHaveCount(0); expect(asked).toEqual([]);
});

test("S2 words nobody recorded are never played, and one press brings the recorded line back", async ({ page }) => {
  await listen(page); await page.goto("/lab"); await expect(play(page)).toBeEnabled();
  await play(page).click(); await text(page).fill("Words that nobody recorded.");
  await expect(page.getByText(/haven't been recorded/)).toBeVisible(); await expect(play(page)).toHaveCount(0); expect((await sound(page)).paused).toBe(true);
  await page.getByRole("button", { name: "Use a recorded line" }).click();
  await expect(text(page)).toHaveValue(/^आपने कहा/); await expect(play(page)).toBeEnabled(); expect(await starts(page)).toBe(1);
});

test("S3 a line, a voice and a language can be chosen, and each has its own recording", async ({ page }) => {
  await page.goto("/lab"); const lengths = new Set<string>(), length = async () => { await expect(play(page)).toBeEnabled(); return (await page.getByRole("slider", { name: "Position in the line" }).getAttribute("max"))!; };
  lengths.add(await length());
  await page.getByRole("combobox", { name: "Speaker", exact: true }).selectOption({ label: "Mohit, male voice" }); await expect.poll(async () => lengths.has(await length())).toBe(false); lengths.add(await length());
  await page.getByRole("group", { name: "Lines to try" }).getByRole("button", { name: "Numbers and money" }).click(); await expect(text(page)).not.toHaveValue(/^आपने कहा/); await expect.poll(async () => lengths.has(await length())).toBe(false); lengths.add(await length());
  await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "Telugu" }); await expect(text(page)).toHaveAttribute("lang", "te-IN"); await expect.poll(async () => lengths.has(await length())).toBe(false);
  for (const name of ["Speaker", "Selected voice"]) await expect(page.getByRole("combobox", { name, exact: true }).getByRole("option")).toHaveText(["Kavitha, female voice", "Tarun, male voice"]);
});

test("S4 the player seeks by keyboard, replays from the start, and saves the sound as a file", async ({ page }) => {
  await listen(page); await page.goto("/lab"); await play(page).click(); const at = page.getByRole("slider", { name: "Position in the line" });
  await page.getByRole("button", { name: "Pause the line" }).click(); await at.focus();
  const before = (await sound(page)).time; for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  expect((await sound(page)).time).toBeCloseTo(before + 3, 0); await expect(at).toHaveAttribute("aria-valuetext", /0:0[34] of 0:07/);
  await page.getByRole("button", { name: "Play from the start" }).click(); await expect.poll(async () => { const s = await sound(page); return !s.paused && s.time < 1.5; }).toBe(true);
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
  expect(d.suggestedFilename()).toBe("ananta-HI-1-kavya-prerecorded.wav"); expect((await readFile(await d.path())).subarray(0, 4).toString()).toBe("RIFF");
});

test("S5 leaving stops the sound, and nothing starts by itself afterwards", async ({ page }) => {
  await listen(page);
  // Leaves in the moment between A and B, which is when B is already due.
  await page.addInitScript(() => { const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const r = p.call(this); this.playbackRate = 12; this.addEventListener("ended", () => setTimeout(() => document.querySelector<HTMLElement>('nav a[href="/research"]')!.click(), 30), { once: true }); return r; }; });
  await page.goto("/research"); // so that leaving takes no longer than the pause before B
  await page.goto("/lab?tab=compare"); await page.getByRole("button", { name: "Play A, then B" }).click(); await expect(page).toHaveURL(/research/);
  await page.waitForTimeout(900); expect(await starts(page)).toBe(1);
});

test("S6 the five sections, their old addresses, and one text shared by the Studio and Compare", async ({ page }) => {
  await page.goto("/lab"); const nav = page.getByRole("navigation", { name: "Voice Lab" });
  await expect(nav.getByRole("link", { name: "Speech Studio" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("group", { name: "Lines to try" }).getByRole("button", { name: "Reassurance" }).click(); const words = await text(page).inputValue();
  await nav.getByRole("link", { name: "Compare Voices" }).click(); await expect(page).toHaveURL(/tab=compare/); await expect(page.getByRole("textbox", { name: "The line both voices say" })).toHaveValue(words);
  for (const [link, title, url] of [["Blind Listening", "Blind Listening", /tab=listen/], ["Results", "Results", /tab=results/]] as const) { await nav.getByRole("link", { name: link }).click(); await expect(page).toHaveURL(url); await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible(); await expect(nav.getByRole("link", { name: link })).toHaveAttribute("aria-current", "page"); }
  await nav.getByRole("link", { name: "Listening Study" }).click(); await expect(page).toHaveURL(/\/lab\/study$/); await expect(page.getByRole("heading", { level: 1, name: "Listening study" })).toBeVisible();
  await page.goto("/scenarios"); await expect(page.getByRole("link", { name: "Compare Voices" })).toHaveCount(0);
});

test("S7 on a phone the sections are on the page, settings open and close, and focus comes back @phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await listen(page); await page.goto("/lab");
  await expect(play(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("complementary", { name: "Settings" })).toHaveCount(0);
  const open = page.getByRole("button", { name: "Settings", exact: true }), panel = page.getByRole("dialog", { name: "Settings" }); await open.click(); await expect(panel).toBeVisible();
  await panel.getByRole("slider", { name: "Listening speed" }).fill("1.25"); await panel.getByRole("slider", { name: "Volume" }).fill("0.5"); await expect(panel.getByRole("option", { name: /latest checkpoint.*[Nn]ot open yet/ })).toBeDisabled(); await expect(panel.getByRole("option", { name: /^Live voices/ })).toBeDisabled();
  await panel.getByRole("button", { name: "Close settings" }).click(); await expect(panel).toHaveCount(0); await expect(open).toBeFocused();
  await play(page).click(); await expect.poll(async () => (await sound(page)).rate).toBe(1.25);
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Compare Voices" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Compare Voices" })).toBeVisible();
});

test("S8 on a wide screen the settings stay beside the work, once", async ({ page }) => {
  await page.goto("/lab"); await expect(page.getByRole("complementary", { name: "Settings" })).toBeVisible(); await expect(page.getByRole("button", { name: "Settings", exact: true })).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Volume" })).toHaveCount(1); await expect(page.getByRole("slider", { name: /pace|pitch/i })).toHaveCount(0); await expect(page.getByRole("main")).not.toContainText(/pitch|audio quality/i);
});

test("S9 Compare says what it compares, and never calls two speakers two models", async ({ page }) => {
  await page.goto("/lab?tab=compare"); await expect(page.getByText(/Only the speaker is different.*not two models/)).toBeVisible();
  await page.getByRole("combobox", { name: "Speaker B" }).selectOption({ label: "Kavya, female voice" }); await expect(page.getByText(/A and B are the same/)).toBeVisible();
});

test("S15 the menu folds away on a wide screen, stays folded, and comes back", async ({ page }) => {
  await page.goto("/lab"); const menu = page.getByRole("navigation", { name: "Voice Lab" }); await expect(menu).toBeVisible();
  await page.getByRole("button", { name: "Fold the menu" }).click(); await expect(menu).toBeHidden(); await page.reload(); await expect(play(page)).toBeVisible(); await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Show the menu" }).click(); await expect(menu).toBeVisible();
});

for (const [name, width] of [["a tablet", 820], ["a phone", 390]] as const) test(`S16 on ${name} the menu opens as a drawer, closes with Escape, and leads to every section`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); await page.goto("/lab"); const open = page.getByRole("button", { name: "Open the menu" }), menu = page.getByRole("dialog", { name: "Menu" });
  await open.click(); await expect(menu).toBeVisible(); await page.keyboard.press("Escape"); await expect(menu).toBeHidden(); await expect(open).toBeFocused();
  await open.click(); await expect(menu.getByRole("link", { name: /Studio|Compare|Blind|Study|Results/ })).toHaveCount(5); await menu.getByRole("link", { name: "Blind Listening" }).click(); await expect(page).toHaveURL(/tab=listen/); await expect(menu).toBeHidden();
});

test("S17 every control is large enough to touch on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/lab?tab=compare"); await page.getByText("Rate each voice").click();
  const small = await page.locator("main").evaluate((m) => [...m.querySelectorAll<HTMLElement>("button, select, summary, input:not([type=range])")].filter((x) => x.checkVisibility()).map((x) => ({ what: x.getAttribute("aria-label") ?? x.textContent, h: x.getBoundingClientRect().height })).filter((x) => x.h < 39.5)); expect(small).toEqual([]);
});

test("S11 a blind test can be left at any line and carried on", async ({ page }) => {
  await page.goto("/lab?tab=listen"); await page.getByRole("button", { name: "Start with 4 lines" }).click(); await page.getByRole("button", { name: "I agree, start" }).click(); await expect(page.getByText("Line 1 of 4")).toBeVisible();
  await page.getByRole("link", { name: "Leave the test" }).click(); await expect(page.getByText(/Unfinished test, 0 of 4/)).toBeVisible(); await page.getByRole("link", { name: "Continue it" }).click(); await expect(page).toHaveURL(/lab\/listen\?test=/);
});

test.describe("trouble", () => {
  test.use({ allow: ["Failed to load resource"] });
  test("S10 a recording that doesn't load says so and can be tried again", async ({ page }) => {
    await page.route("**/voice/*.mp3", (r) => r.abort()); await page.goto("/lab");
    await expect(page.getByRole("alert").filter({ hasText: "didn't load" })).toBeVisible(); await page.unroute("**/voice/*.mp3");
    await page.getByRole("button", { name: "Try again" }).click(); await expect(play(page)).toBeEnabled();
  });
});

/** The server in these tests can never go live, so its answers are written here. This checks the screen only. */
test.describe("live", () => {
  test.use({ allow: ["Failed to load resource"] });
  const wav = Buffer.from(encodeWav(Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 9) * 0.3), 16000));
  const pretend = async (page: Page) => {
    const said: { text: string; voice: string; settings: object }[] = [], state = { fail: false };
    await page.route("**/api/access", (r) => r.fulfill({ json: { available: true, active: true, expiresAt: "2030-01-01T10:00:00.000Z", kind: "research", creditsLeft: 30 } }));
    await page.route("**/api/capabilities*", (r) => r.fulfill({ json: { source: "live", voices: [{ key: "stable", label: "Bulbul", note: "n", languages: ["en-IN", "ta-IN"], controls: [{ id: "pace", label: "Pace", min: 0.5, max: 2, step: 0.05, default: 1, note: "n" }] }, { key: "latest", label: "The latest checkpoint of Sarvam's TTS model", note: "n", controls: [], languages: ["en-IN"] }] } }));
    await page.route("**/api/speech*", (r) => { const b = JSON.parse(r.request().postData()!); said.push(b); return state.fail ? r.fulfill({ status: 502, json: { error: { code: "provider_down", message: "The voice is not answering.", retryable: true, requestId: "x" } } }) : r.fulfill({ body: wav, contentType: "audio/wav", headers: { "x-ananta-source": "live", "x-ananta-voice": b.voice, "x-ananta-cost": "100" } }); });
    return { said, state };
  };
  test("S12 live speech is made only on a press, once, and is still there after a reload", async ({ page }) => {
    const { said } = await pretend(page); await page.goto("/lab"); await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "English" }); const make = page.getByRole("button", { name: "Generate speech" });
    await expect(make).toBeEnabled(); await expect(page.getByText(/About 0\.25 credits/)).toBeVisible(); expect(said).toEqual([]);
    await text(page).fill("My own words, spoken live."); await make.click(); await expect(play(page)).toBeEnabled(); expect(said).toHaveLength(1); await expect(make).toHaveCount(0);
    await play(page).click(); await page.reload(); await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "English" }); await text(page).fill("My own words, spoken live."); await expect(play(page)).toBeEnabled(); expect(said).toHaveLength(1);
    await page.getByRole("slider", { name: "Pace" }).fill("1.5"); await expect(make).toBeEnabled(); await make.click(); await expect(play(page)).toBeEnabled(); expect(said[1]).toMatchObject({ settings: { pace: 1.5 } });
  });
  test("S13 a live request that fails says so, sends nothing by itself, and never plays a recording instead", async ({ page }) => {
    const { said, state } = await pretend(page); state.fail = true; await listen(page); await page.goto("/lab"); await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "English" }); await page.getByRole("button", { name: "Generate speech" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible(); await page.waitForTimeout(500); expect(said).toHaveLength(1); expect(await starts(page)).toBe(0); await expect(play(page)).toHaveCount(0);
  });
  test("S14 the unreleased model's sound has no download, an unknown price is said, and a language it can't speak is refused", async ({ page }) => {
    const { said } = await pretend(page); await page.goto("/lab"); await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "English" }); await page.getByRole("combobox", { name: "Model" }).selectOption({ label: "The latest checkpoint of Sarvam's TTS model" });
    await expect(page.getByText(/price is not published, so the cost/)).toBeVisible(); await expect(page.getByRole("combobox", { name: "Delivery" })).toBeVisible();
    await page.getByRole("button", { name: "Generate speech" }).click(); await expect(play(page)).toBeEnabled(); await expect(page.getByRole("button", { name: "Download" })).toHaveCount(0);
    await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "Tamil" }); await expect(page.getByText(/can't speak Tamil/)).toBeVisible(); await expect(page.getByRole("button", { name: "Generate speech" })).toBeDisabled(); expect(said).toHaveLength(1);
  });
});

test("S18 while a recording is still loading, the button that waits for it can be read", async ({ page }) => {
  let release = () => {}; const held = new Promise<void>((r) => { release = r; });
  await page.route("**/voice/*.mp3", async (r) => { await held; await r.continue(); });
  await page.goto("/lab"); const wait = page.getByRole("button", { name: "Play line", exact: true }); await expect(wait).toBeDisabled();
  const contrast = await wait.evaluate((el) => {
    const light = (c: string) => { const [r, g, b] = c.match(/[\d.]+/g)!.map((x) => { const v = Number(x) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const { color, backgroundColor } = getComputedStyle(el), [a, b] = [light(color), light(backgroundColor)].sort((x, y) => y - x); return (a! + 0.05) / (b! + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  release(); await expect(wait).toBeEnabled();
});
