import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { begin, expect, review, say, test } from "./app";

const SIZES = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const;
const PAGES = ["/", "/prepare", "/scenarios", "/scenarios/interview", "/scenarios/pitch", "/sessions", "/settings", "/help", "/lab", "/lab?tab=compare", "/lab?tab=listen", "/lab?tab=results", "/lab/study", "/research"];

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
    await begin(page, "offer", "हिन्दी \\+"); await fits(page, "simulation");
    await say(page, "मुझे थोड़ा ज़्यादा चाहिए।");
    await page.getByRole("button", { name: "Answer differently, turn A1" }).click();
    await say(page, "Pune में ऐसे role के लिए market rate ₹10.5 lakh है। क्या हम उस पर बात कर सकते हैं?");
    await expect(page.getByRole("textbox", { name: "Your reply" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Send" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Speak your reply" })).toBeInViewport({ ratio: 1 });
    await fits(page, "simulation with a branch");
    await page.screenshot({ path: `test-results/screens/sim-${width}.png` });
    await page.getByRole("button", { name: "Help me answer" }).click(); await expect(page.getByRole("region", { name: "Help with your answer" })).toContainText("Use and edit"); await fits(page, "simulation with help");
    await expect(page.getByRole("textbox", { name: "Your reply" })).toBeInViewport({ ratio: 1 }); await expect(page.getByRole("button", { name: "Send" })).toBeInViewport({ ratio: 1 });
    // Opening help must not push the question out of sight: the transcript stays at its last line.
    await expect.poll(() => page.getByRole("region", { name: "Transcript" }).evaluate((x) => Math.round(x.scrollHeight - x.clientHeight - x.scrollTop))).toBeLessThanOrEqual(2);
    await page.screenshot({ path: `test-results/screens/help-${width}.png` });
    await review(page); await expect(page.getByText("What your answer did")).toBeVisible(); await fits(page, "review");
    await page.screenshot({ path: `test-results/screens/review-${width}.png`, fullPage: true });
  });
}

for (const [name, size] of [["wide", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]] as const) {
  test(`axe finds nothing at ${name} size`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of PAGES) { await page.goto(path); await expect(page.getByRole("heading").first()).toBeVisible(); await axe(page, path); }
    await page.goto("/scenarios/interview"); await page.getByText("More choices").click(); await axe(page, "more choices"); await fits(page, "more choices"); await page.screenshot({ path: `test-results/screens/setup-${name}.png`, fullPage: true });
    await begin(page); await say(page, "I was hoping for more."); await page.getByRole("button", { name: "Answer differently, turn A1" }).click();
    await say(page, "Similar roles in Pune are closer to ₹10.5 lakh. Could we look at that?"); await axe(page, "simulation");
    await page.getByRole("button", { name: "Help me answer" }).click(); await expect(page.getByRole("region", { name: "Help with your answer" })).toContainText("Use and edit"); await axe(page, "help");
    await review(page); await expect(page.getByText("What your answer did")).toBeVisible(); await axe(page, "review");
  });
}

for (const width of [320, 390, 820, 1280]) test(`the study, a blind line and the open drawers pass axe and fit at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); await page.emulateMedia({ reducedMotion: "reduce" }); const both = async (where: string) => { await axe(page, where); await fits(page, where); };
  await page.goto("/lab/study"); const on = page.getByRole("button", { name: "Continue" }); await on.click(); await both("about you");
  await page.getByRole("checkbox", { name: "English", exact: true }).check(); await page.getByRole("radio", { name: "Phone speaker" }).check(); await page.getByRole("radio", { name: "I'm only trying it out" }).check(); await on.click(); await both("sound check");
  await page.getByRole("button", { name: "Play the sound check" }).click(); await expect(page.getByText("Heard to the end.")).toBeVisible({ timeout: 20_000 }); await page.getByRole("checkbox", { name: /18 or older/ }).check(); await page.getByRole("button", { name: "Start", exact: true }).click(); await expect(page.getByText("Question 1 of 8")).toBeVisible(); await both("a study question");
  await page.goto("/lab?tab=listen"); await page.getByRole("button", { name: "Start with 4 lines" }).click(); await both("agreement"); await page.getByRole("button", { name: "I agree, start" }).click(); await expect(page.getByText("Line 1 of 4")).toBeVisible(); await both("a blind line");
  await page.goto("/lab"); await expect(page.getByRole("button", { name: "Play the line", exact: true })).toBeEnabled();
  if (width < 1000) { await page.getByRole("button", { name: "Settings", exact: true }).click(); await both("settings drawer"); await page.getByRole("button", { name: "Close settings" }).click(); await page.getByRole("button", { name: "Open the menu" }).click(); await both("menu drawer"); }
});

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

/** Counts pictures drawn by every canvas on the page, whichever way it draws. */
const countDraws = () => {
  const w = window as unknown as { draws: number }; w.draws = 0;
  for (const [proto, name] of [[WebGL2RenderingContext.prototype, "drawArrays"], [WebGL2RenderingContext.prototype, "drawArraysInstanced"], [CanvasRenderingContext2D.prototype, "fillRect"]] as const) {
    const o = (proto as unknown as Record<string, (...a: unknown[]) => unknown>)[name]!;
    (proto as unknown as Record<string, unknown>)[name] = function (this: unknown, ...a: unknown[]) { w.draws++; return o.apply(this, a); };
  }
};
const drawsIn = async (page: Page, ms: number) => {
  const read = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
  const from = await read(); await page.waitForTimeout(ms); return (await read()) - from;
};
/** How many blue pixels the reader can actually see in the artwork. */
const blue = async (page: Page, selector: string) => {
  const png = (await page.locator(selector).first().screenshot()).toString("base64");
  return page.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d")!; g.drawImage(i, 0, 0); const p = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < p.length; k += 28) if (p[k + 2]! - p[k]! > 60) n++; return n; }, png);
};

test("the artwork is drawn, survives a resize, and stops when it is off screen", async ({ page }) => {
  await page.addInitScript(countDraws);
  await page.goto("/");
  await expect.poll(() => blue(page, "canvas")).toBeGreaterThan(5000);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => blue(page, "canvas")).toBeGreaterThan(2000);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(600);
  expect(await drawsIn(page, 600)).toBe(0);
});

test("the artwork can be paused from the foot of the page, and holds still for people who ask their system for less motion", async ({ page }) => {
  await page.addInitScript(countDraws);
  await page.goto("/");
  await expect.poll(() => drawsIn(page, 300)).toBeGreaterThan(0);
  await expect(page.locator("main > section").first().getByRole("button", { name: /motion/i })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Footer" }).getByRole("button", { name: "Pause motion" }).click();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(300);
  expect(await drawsIn(page, 700)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await page.waitForTimeout(1200);
  expect(await drawsIn(page, 700)).toBe(0);
  expect(await blue(page, "canvas")).toBeGreaterThan(5000);
});

test("without WebGL the artwork becomes a still picture and nothing breaks", async ({ page }) => {
  await page.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) { return a[0] === "webgl2" ? null : o.apply(this, a); } as never; });
  await page.goto("/");
  await expect.poll(() => blue(page, "canvas")).toBeGreaterThan(5000);
  await expect(page.getByRole("button", { name: "Try a client call →" })).toBeEnabled();
});

test("the conversation map answers to pointer, keyboard and list", async ({ page }) => {
  await page.goto("/");
  const map = page.getByRole("group", { name: /Sample conversation map/ }), route = page.getByRole("list", { name: "Path to this turn" });
  await map.scrollIntoViewIfNeeded();
  await expect(map.getByRole("button")).toHaveCount(21);
  await map.getByRole("button", { name: /^A2\b/ }).click();
  await expect(route.getByRole("button")).toHaveText(["Start", "A1", "A2"]);
  await expect(page.getByText(/What should I tell finance when they ask why/)).toBeVisible();
  await expect(map.getByRole("button", { name: /^B1\b/ })).toHaveAttribute("data-seen", "true"); // where you were stays marked
  await page.keyboard.press("ArrowUp");
  await expect(map.getByRole("button", { name: /^A1\b/ })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(route.getByRole("button")).toHaveText(["Start", "B1"]);
  await page.getByText("Read the map as a list").click();
  await page.getByRole("listitem").getByRole("button", { name: /I'd be leading a team of six/ }).click();
  await expect(route.getByRole("button")).toHaveText(["Start", "H1"]);
});

test("E44 a table takes a Tab stop only while part of it is out of view", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 }); await page.goto("/research"); const table = page.getByRole("region", { name: /Languages, and how far/ }).filter({ has: page.locator("> table") }).last();
  await expect(table).not.toHaveAttribute("tabindex", "0"); await page.setViewportSize({ width: 375, height: 800 }); await expect(table).toHaveAttribute("tabindex", "0");
});

for (const [width, height] of [[390, 844], [1366, 900]] as const) {
  test(`Horizon text stays transparent through its wrappers at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const targets = [
      page.getByText("What did I just promise?", { exact: true }),
      page.getByRole("link", { name: "Prepare your own conversation", exact: true }).first(),
      page.locator("header nav a").first(),
    ];
    for (const target of targets) {
      await expect(target).toBeVisible();
      await target.hover({ force: true });
      const patches = await target.evaluate((element) => {
        const found: string[] = [];
        for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
          for (const part of [null, "::before", "::after"]) {
            const style = getComputedStyle(node, part);
            if (part && style.content === "none") continue;
            if (style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.backgroundImage !== "none" ||
                style.boxShadow !== "none" || style.borderWidth !== "0px") {
              found.push(node.tagName + "." + node.className + (part ?? ""));
            }
          }
        }
        return found;
      });
      expect(patches).toEqual([]);
    }
    await expect(page.getByRole("button", { name: /Try a client call/ })).toHaveCSS("background-color", "rgb(21, 53, 255)");
  });
}
