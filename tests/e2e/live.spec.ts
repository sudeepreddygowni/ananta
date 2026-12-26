import AxeBuilder from "@axe-core/playwright";
import { expect, lines, saved, test } from "./app";
import { closed, open, pretend } from "./pretend";

test.use({ allow: ["Failed to load resource"] });

test("L1 a live conversation: a code, consent, a language only a model can speak, and every call marked", async ({ page }) => {
  const { seen } = await pretend(page);
  await page.goto("/scenarios/interview");
  await expect(page.getByRole("radio", { name: /தமிழ்/ })).toHaveCount(0);
  await page.getByText("Use live models").click();
  await page.getByLabel("Live access code").fill("a-wrong-code"); await page.getByRole("button", { name: "Go live" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That code isn't right" })).toBeVisible();
  await page.getByLabel("Live access code").fill("the-right-code"); await page.getByRole("button", { name: "Go live" }).click();
  await page.getByRole("radio", { name: /தமிழ்/ }).check();
  const go = page.getByRole("button", { name: "Begin conversation" });
  await expect(go).toBeDisabled(); await expect(page.getByText("Tick the box above to begin.")).toBeVisible(); await expect(page.getByText(/Tamil: speech to text, conversation and the released voice/)).toBeVisible();
  await page.getByRole("checkbox", { name: /I agree to send my replies/ }).check(); await expect(page.getByText("Tick the box above to begin.")).toHaveCount(0); await go.click();
  await expect(lines(page).first().locator("blockquote")).toHaveAttribute("lang", "ta-IN");
  await page.getByRole("textbox", { name: "Your reply" }).fill("நான் அதை மீண்டும் எழுதினேன்."); await page.getByRole("button", { name: "Send" }).click();
  await expect(lines(page).last()).toContainText("நீங்கள் என்ன செய்தீர்கள்");
  await expect(page.getByText("Sample")).toHaveCount(0); await expect(page.getByText("Live", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  const calls = seen.filter((c) => c.path !== "capabilities"), { nodes, sessions } = await saved(page);
  expect(calls.length).toBeGreaterThanOrEqual(3);
  for (const c of calls) expect(c.headers).toMatchObject({ "x-ananta-mode": "live", "x-ananta-conversation": (sessions[0] as { id: string }).id, "idempotency-key": expect.stringMatching(/^[\w-]{8,80}$/) });
  expect(new Set(calls.map((c) => c.headers["idempotency-key"])).size).toBe(calls.length);
  expect(nodes.find((n) => n.user)).toMatchObject({ source: "live" });
  expect(seen.map((c) => c.body).join()).not.toContain("the-right-code");
});

test("L2 when access ends, the reply is kept, nothing turns into a fixture, and a code carries on", async ({ page }) => {
  const { state } = await pretend(page); state.access = open;
  await page.goto("/scenarios/interview"); await page.getByRole("checkbox", { name: /I agree/ }).check(); await page.getByRole("button", { name: "Begin conversation" }).click();
  const reply = page.getByRole("textbox", { name: "Your reply" });
  await reply.fill("I rewrote the import step."); state.ended = true; state.access = closed;
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "can't carry on without access" })).toBeVisible();
  await expect(reply).toHaveValue("I rewrote the import step."); expect((await saved(page)).nodes).toHaveLength(1);
  await page.getByLabel("Live access code").fill("the-right-code"); await page.getByRole("button", { name: "Go live" }).click();
  await expect(page.getByLabel("Live access code")).toHaveCount(0);
  await page.getByRole("button", { name: "Send" }).click(); await expect(lines(page)).toHaveCount(2);
});

test("L5 a voice without a confirmed price is shown as closed, and cannot be chosen", async ({ page }) => {
  const { seen, state } = await pretend(page); state.access = open;
  await page.route("**/api/capabilities*", (r) => r.fulfill({ json: { source: "live", voices: [{ key: "stable", label: "Bulbul", note: "n", controls: [] }, { key: "latest", label: "The latest checkpoint of Sarvam's TTS model", note: "n", closed: "Its price is not confirmed, so it is not open yet.", controls: [], languages: ["en-IN"] }] } }));
  await page.goto("/scenarios/interview"); await page.getByText("More choices").click(); await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("radio", { name: /Expressive/ }).check(); await expect(page.getByText(/isn't open yet/)).toBeVisible(); await expect(page.getByRole("button", { name: "Begin conversation" })).toBeDisabled();
  await page.getByRole("radio", { name: /Fast conversation/ }).check(); await page.getByRole("button", { name: "Begin conversation" }).click();
  await expect(page.getByRole("option", { name: /Expressive/ }).first()).toBeDisabled();
  await page.goto("/lab?tab=compare"); await expect(page.getByRole("option", { name: /latest checkpoint.*Its price is not confirmed/ })).toBeDisabled(); await page.getByRole("button", { name: "Generate both clips" }).click();
  await expect.poll(() => seen.filter((c) => c.path === "speech" && c.body!.includes("\"two\"")).length).toBe(1); expect(seen.filter((c) => c.path === "speech" && c.body!.includes("latest"))).toEqual([]);
});

test("L3 the voice can be changed mid-conversation, and a replay costs nothing", async ({ page }) => {
  const { seen, state } = await pretend(page); state.access = open;
  await page.goto("/scenarios/interview"); await page.getByRole("checkbox", { name: /I agree/ }).check(); await page.getByRole("button", { name: "Begin conversation" }).click();
  const spoken = () => seen.filter((c) => c.path === "speech").map((c) => JSON.parse(c.body!).voice);
  await expect.poll(spoken).toEqual(["stable"]);
  const play = page.getByRole("button", { name: /^Play Meera's line/ });
  await play.click(); await expect(play).toBeVisible(); await play.click(); await page.waitForTimeout(300); expect(spoken()).toEqual(["stable"]);
  await page.getByRole("combobox", { name: "Voice" }).first().selectOption("Expressive simulation");
  await expect(play).toBeVisible(); await play.click(); await expect.poll(spoken).toEqual(["stable", "latest"]);
});

for (const width of [320, 1440]) test(`L4 live screens fit and pass axe at ${width}`, async ({ page }) => {
  const { state } = await pretend(page); state.access = open;
  await page.setViewportSize({ width, height: width === 320 ? 568 : 900 }); await page.emulateMedia({ reducedMotion: "reduce" });
  const check = async (where: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${where}: ${v.id} ${v.nodes[0]!.target.join(" ")}`)).toEqual([]);
    await page.screenshot({ path: `test-results/screens/live-${where}-${width}.png`, fullPage: true });
  };
  await page.goto("/scenarios/interview"); await page.getByText("More choices").click(); await expect(page.getByRole("radio", { name: /தமிழ்/ })).toBeVisible(); await check("setup");
  await page.goto("/lab?tab=compare"); await expect(page.getByText(/About [\d.]+ credits for both clips/)).toBeVisible(); await check("lab"); await page.goto("/lab"); await expect(page.getByRole("button", { name: "Generate speech" })).toBeEnabled(); await check("studio");
  if (width === 320) await page.getByRole("button", { name: "Settings" }).click(); await expect(page.getByRole("combobox", { name: "Sound source" })).toHaveValue("live"); await check("studio-settings");
  await page.goto("/scenarios/interview"); await page.getByRole("checkbox", { name: /I agree/ }).check(); await page.getByRole("button", { name: "Begin conversation" }).click();
  await page.getByRole("textbox", { name: "Your reply" }).fill("I rewrote it."); await page.getByRole("button", { name: "Send" }).click(); await expect(lines(page)).toHaveCount(2); await expect(page.getByRole("button", { name: "Speak your reply" })).toBeEnabled(); /* not halfway between greyed out and ready */ await check("simulation");
});
