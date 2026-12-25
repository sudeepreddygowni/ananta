import { begin, expect, lines, review, say, test } from "./app";
import type { Page } from "@playwright/test";

/** Keeps every sound the page plays, so a test can look inside it. */
const listen = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { heard: Promise<{ seconds: number; pitchSpread: number; noisy: number }>[]; urls: Record<string, Blob> }; w.heard = []; w.urls = {};
  const make = URL.createObjectURL; URL.createObjectURL = (b: Blob) => { const u = make(b); w.urls[u] = b; return u; };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const blob = w.urls[this.src];
    if (blob) w.heard.push(blob.arrayBuffer().then((raw) => {
      const v = new DataView(raw), rate = v.getUint32(24, true), n = (raw.byteLength - 44) / 2, x = Float32Array.from({ length: n }, (_, i) => v.getInt16(44 + i * 2, true) / 32768);
      // Zero crossings in 30 ms pieces. A sine keeps one rate and never sounds noisy. Speech moves between low vowels and hissing consonants.
      const size = Math.round(rate * 0.03), z: number[] = [];
      for (let i = 0; i + size < n; i += size) { let e = 0, c = 0; for (let j = i + 1; j < i + size; j++) { e += x[j]! ** 2; if (x[j]! >= 0 !== x[j - 1]! >= 0) c++; } if (Math.sqrt(e / size) > 0.01) z.push((c / size) * rate / 2); }
      z.sort((a, b) => a - b);
      return { seconds: n / rate, pitchSpread: z[Math.floor(z.length * 0.95)]! / z[Math.floor(z.length * 0.2)]!, noisy: z.filter((c) => c > 2500).length / z.length };
    }));
    return play.call(this);
  };
});
const heard = (page: Page) => page.evaluate(() => Promise.all((window as unknown as { heard: Promise<{ seconds: number; pitchSpread: number; noisy: number }>[] }).heard));
const isSpeech = (h: { seconds: number; pitchSpread: number; noisy: number }) => { expect(h.seconds).toBeGreaterThan(0.6); expect(h.pitchSpread).toBeGreaterThan(3); expect(h.noisy).toBeGreaterThan(0.02); };

test("V1 a sample conversation plays recorded speech, says it is prerecorded, and asks no server for a voice", async ({ page }) => {
  await listen(page); const asked: string[] = []; page.on("request", (r) => { if (r.url().includes("/api/speech")) asked.push(r.url()); });
  await begin(page, "interview"); await expect(page.getByText("Prerecorded voice", { exact: true })).toBeVisible();
  await say(page, "I rewrote the importer myself and cut the weekly report from 6 hours to 20 minutes.");
  await expect.poll(async () => (await heard(page)).length).toBeGreaterThanOrEqual(2);
  (await heard(page)).forEach(isSpeech); expect(asked).toEqual([]);
});

test("V2 a character without recordings stays silent and says why", async ({ page }) => {
  await listen(page); await page.goto("/scenarios/interview"); await page.getByRole("radio", { name: /^हिन्दी Hindi/ }).check();
  await page.getByRole("radio", { name: /^Arvind/ }).check(); await page.getByRole("button", { name: "Begin conversation" }).click();
  await expect(page.getByText(/This line has no recorded voice/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Play Arvind's line/ })).toBeDisabled();
  await say(page, "I built the export tool."); await expect(lines(page)).toHaveCount(2);
  await review(page); await expect(page.getByRole("button", { name: "Replay this path" })).toBeDisabled(); await expect(page.getByText(/this path can only be read/)).toBeVisible();
  expect(await heard(page)).toEqual([]);
});

test("V3 the Lab compares two recorded speakers in each language, and never plays the latest model", async ({ page }) => {
  await listen(page); await page.goto("/lab?tab=compare");
  for (const language of ["English", "Hindi", "Hindi and English", "Telugu"]) {
    await page.getByRole("combobox", { name: "Language" }).selectOption({ label: language });
    for (const side of ["A", "B"]) await page.getByRole("button", { name: `Play voice ${side}`, exact: true }).click();
  }
  await expect.poll(async () => (await heard(page)).length).toBe(8);
  const all = await heard(page); all.forEach(isSpeech); for (let i = 0; i < 8; i += 2) expect(all[i]!.seconds).not.toBe(all[i + 1]!.seconds);
  // The model nobody can use is named with its reason, and cannot be chosen.
  await expect(page.getByRole("option", { name: /latest checkpoint.*Nothing is played in its place/ })).toBeDisabled();
  await page.getByRole("textbox", { name: "The line both voices say" }).fill("Words that nobody recorded.");
  await expect(page.getByRole("button", { name: "Play voice A", exact: true })).toHaveCount(0); await expect(page.getByText(/Only the ready lines were recorded/)).toBeVisible();
});

test("V4 the landing page plays two recorded speakers and names them truthfully", async ({ page }) => {
  await listen(page); await page.goto("/"); const lab = page.getByRole("region", { name: "Which voice would you believe?" }); await lab.scrollIntoViewIfNeeded();
  for (const name of ["A", "B"]) await lab.getByRole("button", { name: new RegExp(`voice\\s*${name}`) }).click();
  await expect.poll(async () => (await heard(page)).length).toBe(2); (await heard(page)).forEach(isSpeech);
  await expect(lab.getByText(/Prerecorded with Sarvam's Bulbul/)).toBeVisible();
});

test.describe("trouble", () => {
  test("V5 a damaged recording is never played, says so, and can be tried again", async ({ page }) => {
    await listen(page); await page.route("**/voice/*.mp3", (r) => r.fulfill({ status: 200, body: "not audio" }));
    await begin(page, "interview"); await expect(page.getByText(/The voice didn't load/)).toBeVisible(); expect(await heard(page)).toEqual([]);
    await page.unroute("**/voice/*.mp3"); await page.getByRole("button", { name: "Retry audio" }).click();
    await expect.poll(async () => (await heard(page)).length).toBe(1);
  });
});
