import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { begin, expect, say, test } from "./app";

const SIZES = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const;
const PAGES = ["/", "/scenarios", "/lab", "/lab?tab=listen", "/lab?tab=results", "/research"];

const fits = async (page: Page, where: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where} scrolls sideways`).toBeLessThanOrEqual(0);
const axe = async (page: Page, where: string) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1] ?? ""}`).slice(0, 4).join(" | ")}`)).toEqual([]);
};

for (const [width, height] of SIZES) {
  test(`screens at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    for (const path of PAGES) { await page.goto(path); await expect(page.getByRole("heading").first()).toBeVisible(); await fits(page, path); }
    await begin(page, "Salary offer", "हिन्दी \\+"); await fits(page, "simulation");
    await say(page, "मुझे थोड़ा ज़्यादा चाहिए।");
    await page.getByRole("button", { name: "Answer differently, turn A1" }).click();
    await say(page, "Pune में ऐसे role के लिए market rate ₹10.5 lakh है। क्या हम उस पर बात कर सकते हैं?");
    await expect(page.getByRole("textbox", { name: "Your reply" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Send" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Speak your reply" })).toBeInViewport({ ratio: 1 });
    await fits(page, "simulation with a branch");
    await page.screenshot({ path: `test-results/screens/sim-${width}.png` });
    await page.goto(page.url().replace("simulation", "review")); await expect(page.getByText("What your answer did")).toBeVisible(); await fits(page, "review");
  });
}

for (const [name, size] of [["wide", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]] as const) {
  test(`axe finds nothing at ${name} size`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of PAGES) { await page.goto(path); await expect(page.getByRole("heading").first()).toBeVisible(); await axe(page, path); }
    await begin(page); await say(page, "I was hoping for more."); await page.getByRole("button", { name: "Answer differently, turn A1" }).click();
    await say(page, "Similar roles in Pune are closer to ₹10.5 lakh. Could we look at that?"); await axe(page, "simulation");
    await page.goto(page.url().replace("simulation", "review")); await expect(page.getByText("What your answer did")).toBeVisible(); await axe(page, "review");
  });
}

test("a long conversation scrolls inside its own panel and the reply box stays put", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await begin(page);
  for (const x of ["Could we go up to 10 lakh?", "What about a joining bonus?", "Is the start date fixed?", "Similar roles in Pune are closer to 10.5 lakh."]) await say(page, x);
  await expect(page.getByRole("textbox", { name: "Your reply" })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test("the page still fits at 200% text", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 900 }); // 1440 wide at 200% zoom
  for (const path of PAGES) { await page.goto(path); await page.addStyleTag({ content: "*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}" }); await expect(page.getByRole("heading").first()).toBeVisible(); await fits(page, path); }
});

test("reduced motion shows the whole story without scrolling effects", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("heading", { name: "Answer it twice." }).scrollIntoViewIfNeeded();
  await expect(page.getByText("Same person. Same budget. One sentence changed.")).toHaveCSS("opacity", "1");
});

test("the artwork is drawn, survives a resize, and stops when it is off screen", async ({ page }) => {
  await page.goto("/");
  const ink = () => page.evaluate(() => { const c = document.querySelector("canvas")!, g = c.getContext("2d")!, d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 28) if (d[i + 2]! - d[i]! > 60) n++; return n; });
  await expect.poll(ink).toBeGreaterThan(100);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(ink).toBeGreaterThan(50);
  await page.evaluate(() => { const o = CanvasRenderingContext2D.prototype.fillRect; (window as unknown as { draws: number }).draws = 0; CanvasRenderingContext2D.prototype.fillRect = function (...a) { (window as unknown as { draws: number }).draws++; return o.apply(this, a); }; scrollTo(0, document.body.scrollHeight); });
  await page.waitForTimeout(600);
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws), first = await draws();
  await page.waitForTimeout(600);
  expect(await draws()).toBe(first);
});

test("the artwork rests between movements instead of redrawing the same picture", async ({ page }) => {
  await page.addInitScript(() => { const o = CanvasRenderingContext2D.prototype.fillRect, w = window as unknown as { at: number[] }; w.at = []; CanvasRenderingContext2D.prototype.fillRect = function (...a) { w.at.push(performance.now()); return o.apply(this, a); }; });
  await page.goto("/"); await page.waitForTimeout(6500);
  const longest = await page.evaluate(() => { const a = (window as unknown as { at: number[] }).at; return Math.max(...a.slice(1).map((t, i) => t - a[i]!)); });
  expect(longest).toBeGreaterThan(1500);
});
