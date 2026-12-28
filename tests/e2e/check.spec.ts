import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { findFacts } from "../../src/features/check/find";
import { instruction } from "../../src/features/check/samples";
import { say } from "../../src/features/check/words";
import type { CheckLanguage } from "../../src/schemas/check";
import { expect, test } from "./app";
import { closed, open, refuse } from "./pretend";

const EN = "en-IN", HI = "hi-IN", TE = "te-IN", view = (page: Page) => page.locator("main");
const press = (page: Page, word: Parameters<typeof say>[0], l: CheckLanguage) => view(page).getByRole("button", { name: say(word, l), exact: true }).click();
const title = (page: Page, word: Parameters<typeof say>[0], l: CheckLanguage) => expect(page.getByRole("heading", { level: 1 })).toContainText(say(word, l));
const stored = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok, no) => { indexedDB.databases().then((d) => { const r = indexedDB.open(d[0]!.name!); r.onsuccess = () => ok(r.result); r.onerror = () => no(new Error("closed")); }, no); });
  const all = (s: string) => new Promise<{ format?: string; step?: string }[]>((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); }), out = { checks: (await all("tests")).filter((x) => x.format === "ananta.check"), audio: (await all("audio")).length }; db.close(); return out;
});
/** Languages, words and the prepared answer on one screen, then the speaker's yes. */
async function begin(page: Page, o: { mine?: CheckLanguage; theirs?: CheckLanguage; path?: "number" | "match" | "open"; text?: string; kitchen?: boolean } = {}) {
  const { mine = EN, theirs = HI, path } = o; await page.goto("/check"); await title(page, "t2", EN);
  if (mine !== EN) await page.locator(`input[name=mine][value=${mine}]`).check(); if (theirs !== HI) await page.locator(`input[name=theirs][value=${theirs}]`).check();
  if (o.kitchen) await view(page).getByRole("button", { name: "Moving supplies" }).click(); if (o.text) await page.locator("#words").fill(o.text); if (path) await page.locator(`input[name=path][value=${path}]`).check();
  await press(page, "usewords", mine); await title(page, "t3", mine);
}
const toAnswer = async (page: Page, l: CheckLanguage) => { await title(page, "t5", l); await press(page, "ready", l); await title(page, "t6", l); await press(page, "putaway", l); };
const answer = async (page: Page, l: CheckLanguage) => { await press(page, "speak", l); await title(page, "t6d", l); await press(page, "yes6", l); };
const agree = async (page: Page, a: CheckLanguage, b: CheckLanguage) => { for (const [who, l] of [[0, a], [1, b]] as const) await view(page).locator("section").nth(who).getByRole("button", { name: say("agree", l), exact: true }).click(); };
const axe = async (page: Page, where: string) => { const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); expect(violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1] ?? ""}`).slice(0, 3).join(" | ")}`)).toEqual([]); };
const fits = async (page: Page, where: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where} scrolls sideways`).toBeLessThanOrEqual(0);

test("38 is said, 36 comes back, one part is cleared up, and both confirm @phone", async ({ page }) => {
  await begin(page); await expect(view(page)).toContainText("Sample"); await press(page, "yes3", EN); await toAnswer(page, HI);
  await title(page, "t6b", HI); await answer(page, HI);
  await title(page, "r_diff", EN); const gap = view(page).locator("article"); await expect(gap).toHaveCount(1); await expect(gap.locator("strong")).toHaveText(["38", "36"]);
  await expect(view(page).getByRole("button", { name: say("agree", EN), exact: true })).toHaveCount(0); // nothing to agree to yet
  await press(page, "clear", EN); await title(page, "t5", HI); await press(page, "ready", HI); await expect(view(page).locator("blockquote")).toContainText("38"); await expect(view(page).locator("blockquote")).not.toContainText("लाल"); await press(page, "putaway", HI);
  await title(page, "t6c", HI); await expect(view(page)).toContainText(say("k_size", HI)); await answer(page, HI);
  await title(page, "r_same", EN); await view(page).locator("section").first().getByRole("button", { name: "I agree", exact: true }).click(); await title(page, "r_same", EN); await view(page).locator("section").nth(1).getByRole("button", { name: say("agree", HI), exact: true }).click();
  await title(page, "card", EN); await expect(view(page).locator("dl > div")).toHaveCount(5); await expect(view(page)).toContainText("Clarified together"); await expect(view(page)).toContainText("not proof of skill, a legal agreement or a safety check");
  expect(await stored(page)).toMatchObject({ checks: [{ step: "agreed" }], audio: 0 });
});
test("everything the same goes straight to both people @phone", async ({ page }) => { await begin(page, { mine: TE, theirs: EN, path: "match", kitchen: false }); await press(page, "yes3", TE); await toAnswer(page, EN); await answer(page, EN); await title(page, "r_same", TE); await agree(page, TE, EN); await title(page, "card", TE); });
test("parts that stay unclear end without a confirmation @phone", async ({ page }) => {
  await begin(page, { path: "open", kitchen: true }); await press(page, "yes3", EN);
  for (let round = 1; round <= 3; round++) { await toAnswer(page, HI); await answer(page, HI); await expect(view(page).locator("article").first()).toBeVisible(); if (round < 3) await press(page, "clear", EN); }
  await expect(view(page).getByRole("button", { name: "Clarify" })).toHaveCount(0); await expect(view(page)).toContainText("Some parts are still open"); await press(page, "leave", EN); await title(page, "notconf", EN); expect((await stored(page)).checks[0]!.step).toBe("open");
});
test("people's own words work in one language, typed @phone", async ({ page }) => {
  await begin(page, { theirs: EN, text: "Pack 12 lanterns before 5 in the evening" }); await expect(view(page).locator("li b")).toHaveText(["12 lanterns", "before 5 in the evening"]); await press(page, "yes3", EN); await toAnswer(page, EN);
  await expect(view(page).getByRole("button", { name: "Speak" })).toHaveCount(0); await page.locator("#words").fill("I'll pack 20 lanterns before 5 in the evening"); await press(page, "usewords", EN); await press(page, "yes6", EN); await title(page, "r_diff", EN); await expect(view(page).locator("article strong")).toHaveText(["12", "20"]);
  await view(page).getByText("Something here is wrong").click(); await press(page, "fixheard", EN); await page.locator("#words").fill("I'll pack 12 lanterns before 5 in the evening"); await press(page, "usewords", EN); await press(page, "yes6", EN); await title(page, "r_same", EN); await agree(page, EN, EN); await title(page, "card", EN);
});
test.describe("own words in the sample version", () => { test.use({ allow: ["status of 422"] }); test("in two languages stop honestly, and can be changed", async ({ page }) => { await begin(page, { text: "Pack 12 lanterns" }); await press(page, "yes3", EN); await expect(page.getByRole("main").getByRole("alert")).toContainText("can only translate its two examples"); await press(page, "change", EN); await page.locator("#words").fill("Pack twelve lanterns today"); await press(page, "usewords", EN); await title(page, "t3", EN); }); });
test("an unclear or risky instruction goes nowhere", async ({ page }) => {
  await begin(page, { text: "Finish about 40 shirts before 4" }); await expect(page.getByRole("main").getByRole("alert")).toContainText("Morning or evening?"); await expect(view(page).getByRole("button", { name: say("yes3", EN) })).toHaveCount(0);
  await page.goto("/check"); await page.locator("#words").fill("Take one tablet after food"); await press(page, "usewords", EN); await expect(page.getByRole("main").getByRole("alert")).toContainText("needs someone trained"); expect((await stored(page)).checks).toHaveLength(1);
});
test("the answer screen never holds what is expected, and a reload doesn't bring it back", async ({ page }) => {
  await begin(page); await press(page, "yes3", EN); await toAnswer(page, HI);
  const nothing = async () => { await expect(page.getByRole("heading", { level: 1 })).toContainText(/बताएँ|करेंगे/); const html = await page.locator("html").evaluate((x) => [...x.querySelectorAll("main, title, header, [data-nextjs-scroll-focus-boundary]")].map((n) => n.outerHTML).join(" ").replace(/<svg.*?<\/svg>/gs, "")); for (const w of ["38", "40 ", "कमीज़", "नीले", "shirts", "blue", "red roll"]) expect(html, w).not.toContain(w); };
  await nothing(); await page.reload(); await nothing(); await answer(page, HI); await press(page, "clear", EN); await toAnswer(page, HI); const text = await view(page).innerText(); expect(text).not.toMatch(/3[68]/); await page.reload(); await title(page, "t6c", HI); expect(await view(page).innerText()).not.toMatch(/3[68]/);
});
test("either person can stop, go back, say they're not sure or refuse", async ({ page }) => {
  await begin(page, { path: "match" }); await press(page, "yes3", EN); await title(page, "t5", HI); await press(page, "notnow", HI); await title(page, "tstop", EN); await press(page, "resume", EN); await toAnswer(page, HI);
  await press(page, "unsure", HI); await title(page, "r_open", EN); await expect(view(page).locator("article")).toHaveCount(5); await press(page, "clear", EN); await toAnswer(page, HI); await answer(page, HI); await title(page, "r_same", EN);
  await view(page).locator("section").nth(1).getByRole("button", { name: say("disagree", HI), exact: true }).click(); await title(page, "notconf", EN); expect((await stored(page)).checks[0]!.step).toBe("open");
});
test("a check is kept, opened again and deleted for good", async ({ page }) => {
  await begin(page); await page.goto("/check"); const list = page.getByRole("region", { name: "Earlier" }); await expect(list.getByRole("listitem")).toHaveCount(1); await list.getByRole("link").click(); await title(page, "t3", EN); const url = page.url();
  await page.goto("/check"); await list.getByRole("button", { name: /^Delete/ }).click(); await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(); await expect(list).toHaveCount(0); expect((await stored(page)).checks).toEqual([]); await page.goto(url); await expect(page.getByRole("heading", { level: 1 })).toHaveText("This isn't here.");
});
test("it works with a keyboard alone, and each new screen is announced by its title", async ({ page }) => { await page.goto("/check"); await page.locator("#words").focus(); await page.getByRole("button", { name: "Use these words" }).focus(); await page.keyboard.press("Enter"); await title(page, "t3", EN); await page.getByRole("button", { name: "Yes, that's right" }).focus(); await page.keyboard.press("Enter"); await title(page, "t5", HI); await expect(page.getByRole("heading", { level: 1 })).toBeFocused(); await page.getByRole("button", { name: say("ready", HI) }).focus(); await page.keyboard.press("Enter"); await title(page, "t6", HI); await expect(page.getByRole("heading", { level: 1 })).toBeFocused(); });

for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]] as const) test(`every screen fits and passes axe at ${width}`, async ({ page }) => {
  test.setTimeout(60_000); await page.setViewportSize({ width, height }); const look = async (name: string) => { await fits(page, name); await axe(page, name); if (width === 390 || width === 1440) await page.screenshot({ path: `test-results/check/${name}-${width}.png`, fullPage: true }); };
  await page.goto("/check"); await title(page, "t2", EN); await look("start"); await begin(page, { theirs: TE }); await look("review"); await press(page, "yes3", EN); await title(page, "t5", TE); await look("handover"); await press(page, "ready", TE); await title(page, "t6", TE); await look("listen"); await press(page, "putaway", TE); await title(page, "t6b", TE); await look("answer"); await press(page, "speak", TE); await title(page, "t6d", TE); await look("own"); await press(page, "yes6", TE); await title(page, "r_diff", EN); await look("result");
  await view(page).getByRole("button", { name: "తెలుగు" }).click(); await title(page, "r_diff", TE); await look("result-te"); await view(page).getByRole("button", { name: "English" }).click(); await press(page, "clear", EN); await toAnswer(page, TE); await answer(page, TE); await title(page, "r_same", EN); await look("agree"); await agree(page, EN, TE); await title(page, "card", EN); await look("card");
});

test.describe("with pretend live answers", () => {
  test.use({ allow: ["status of 401", "status of 502", "status of 504"] });
  /** The server in these tests can never go live, so its answers are written here. This checks the screens, not any Sarvam model. */
  async function live(page: Page, over: { translation?: string; heard?: string[]; match?: number } = {}) {
    const seen: string[] = [], fail = new Map<string, [number, string]>(), state: { access: object } = { access: open }, heard = [...(over.heard ?? ["साइज़ 36"])];
    await page.route("**/api/access", (r) => r.fulfill({ json: state.access }));
    const on = (path: string, answer: (body: string | null) => object) => page.route(`**/api/${path}*`, (r) => { expect(r.request().headers()["x-ananta-mode"], path).toBe("live"); seen.push(path); const f = fail.get(path); if (f) { fail.delete(path); return refuse(r, f[0], f[1], "x"); } return r.fulfill({ json: { source: "live", ...answer(path === "check/hear" ? null : r.request().postData()) } }); });
    await on("check/facts", (b) => { const { text, language } = JSON.parse(b!); return findFacts(text, language); }); await on("check/hear", () => ({ text: heard.shift() ?? "", languageCode: "hi-IN", durationSec: 1 })); await on("translate", () => ({ text: over.translation ?? instruction("garment", HI) })); await on("check/match", (b) => ({ answers: JSON.parse(b!).pairs.map((p: { id: string }) => ({ id: p.id, probability: over.match ?? 0.95 })) }));
    await page.route("**/api/speech", async (r) => { seen.push("speech"); const { encodeWav } = await import("../../src/lib/wav"); await r.fulfill({ body: Buffer.from(encodeWav(new Float32Array(8000), 16000)), contentType: "audio/wav", headers: { "x-ananta-source": "live", "x-ananta-voice": "stable", "x-ananta-cost": "100" } }); });
    await page.goto("/check"); await page.getByRole("checkbox", { name: /I agree to send/ }).check(); return { seen, fail, state };
  }
  const speak = async (page: Page, l: CheckLanguage) => { await press(page, "speak", l); await page.waitForTimeout(1300); await press(page, "done", l); };
  test("an overlong transcript cannot submit a truncated prefix", async ({ page }) => {
    const s = await live(page, { heard: ["Pack 7 shirts. " + "a".repeat(200) + " Do not send them."] });
    await speak(page, EN);
    await expect(page.locator("#words")).toHaveValue("");
    await press(page, "usewords", EN);
    await title(page, "t2", EN);
    expect(s.seen).toEqual(["check/hear"]);
  });
  test("one whole journey by voice: every request is asked for once", async ({ page }) => {
    const back = "मुझे नीले कपड़े से साइज़ 36 की 40 कमीज़ें काटनी हैं, शाम 4 बजे से पहले। लाल रोल इस्तेमाल नहीं करना है।"; const s = await live(page, { heard: [instruction("garment", EN), back, "साइज़ 38"] }); await expect(view(page).locator("input[name=path]")).toHaveCount(0);
    await page.locator("#words").fill(""); await speak(page, EN); await expect(page.locator("#words")).toHaveValue(instruction("garment", EN)); await press(page, "usewords", EN); await title(page, "t3", EN); await expect(view(page)).toContainText("Live"); await press(page, "yes3", EN);
    await title(page, "t5", HI); await expect(view(page)).toContainText(say("sent", HI)); await press(page, "ready", HI); await press(page, "play", HI); await expect.poll(() => s.seen.includes("speech")).toBe(true); await press(page, "putaway", HI); await speak(page, HI); await title(page, "t6d", HI); await expect(view(page).locator("blockquote")).toHaveText(back); await press(page, "yes6", HI);
    await title(page, "r_diff", EN); await press(page, "clear", EN); await toAnswer(page, HI); await speak(page, HI); await press(page, "yes6", HI); await title(page, "r_same", EN); await agree(page, EN, HI); await title(page, "card", EN);
    expect(s.seen).toEqual(["check/hear", "check/facts", "translate", "check/facts", "speech", "check/hear", "check/facts", "check/hear", "check/facts"]);
  });
  test("a changed translation is shown and not passed on", async ({ page }) => { await live(page, { translation: instruction("garment", HI, [40, 83, 4]) }); await press(page, "usewords", EN); await press(page, "yes3", EN); await expect(view(page)).toContainText("A part changed. This will not be passed on."); await expect(view(page).getByRole("button", { name: say("pass", EN) })).toHaveCount(0); await expect(view(page).locator("li[data-v=different]")).toContainText("83"); });
  test("a failed step says so, changes nothing, isn't repeated by itself and never becomes the sample version", async ({ page }) => {
    const s = await live(page); s.fail.set("check/facts", [502, "model_invalid"]); await press(page, "usewords", EN); await expect(page.getByRole("main").getByRole("alert")).toContainText("Nothing was changed"); expect(s.seen).toEqual(["check/facts"]); await press(page, "usewords", EN); await title(page, "t3", EN);
    s.fail.set("translate", [504, "timeout"]); await press(page, "yes3", EN); await expect(page.getByRole("main").getByRole("alert")).toContainText("may still have used credits"); expect(s.seen.filter((x) => x === "translate")).toHaveLength(1); await press(page, "tryagain", EN); await title(page, "t5", HI); await press(page, "ready", HI); await press(page, "putaway", HI); await title(page, "t6b", HI);
    s.state.access = closed; await page.reload(); await expect(view(page)).toContainText("Enter your code to go on"); await expect(view(page).getByRole("button", { name: say("speak", HI), exact: true })).toHaveCount(0); await page.locator("#words").fill("साइज़ 38"); await press(page, "usewords", HI); await press(page, "yes6", HI); await expect(page.getByRole("main").getByRole("alert")).toContainText(say("err_closed", HI)); await title(page, "t6d", HI);
  });
  test("words that only may mean the same need both people", async ({ page }) => { await live(page, { translation: "12 लालटेन पैक कीजिए" }); await page.locator("#words").fill("Pack 12 lanterns"); await press(page, "usewords", EN); await press(page, "yes3", EN); await toAnswer(page, HI); await press(page, "type", HI); await page.locator("#words").fill("12 लालटेन पैक करनी हैं"); await press(page, "usewords", HI); await press(page, "yes6", HI); await title(page, "r_open", EN); await press(page, "means", EN); await title(page, "r_open", EN); await press(page, "means", HI); await title(page, "r_same", EN); });
});
