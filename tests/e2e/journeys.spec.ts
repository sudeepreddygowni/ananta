import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { begin, expect, lines, saved, say, test, type SavedNode } from "./app";

const MARKET = "Similar roles in Pune are closer to ₹10.5 lakh. Could we look at that?";

test("E1 set up and start with the keyboard only", async ({ page }) => {
  await page.goto("/scenarios");
  const press = async (key: string, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(key); };
  await page.getByRole("link", { name: /^Salary offer/ }).first().focus(); await press("Enter");
  await expect(page).toHaveURL(/\/scenarios\/offer$/); await expect(page.getByRole("heading", { level: 1, name: "Salary offer" })).toBeVisible();
  await page.getByRole("radio", { name: /Kavya/ }).focus(); await press("ArrowRight"); await expect(page.getByRole("radio", { name: /Rohan/ })).toBeChecked();
  await page.getByRole("radio", { name: /^English/ }).focus(); await press("ArrowRight", 2);
  await press("Tab"); await expect(page.getByRole("combobox", { name: "Hints and feedback in" })).toBeFocused();
  await press("Tab"); await expect(page.getByRole("radio", { name: /^Practice/ })).toBeChecked();
  await press("Tab"); await press("Enter"); // opens the optional choices
  await press("Tab"); await press("ArrowRight"); await expect(page.getByRole("radio", { name: /Tough/ })).toBeChecked();
  await press("Tab"); await press("ArrowRight"); await expect(page.getByRole("radio", { name: /Expressive/ })).toBeChecked();
  const begin = page.getByRole("button", { name: "Begin conversation" });
  await expect(begin).toBeDisabled(); await expect(page.getByText(/isn't open yet\. Choose Fast conversation/)).toBeVisible(); await press("ArrowLeft");
  await expect(begin).toBeEnabled(); await begin.focus(); await press("Enter");
  await expect(page).toHaveURL(/\/simulation\//);
  await expect(page.getByText(/Rohan/).first()).toBeVisible();
  const node = (await saved(page)).sessions[0] as { language: string; difficulty: string };
  expect([node.language, node.difficulty]).toEqual(["hi-en", "tough"]);
});

test("E2 an interview runs to its end and can be reviewed @phone", async ({ page }) => {
  await begin(page, "interview");
  await say(page, "I led the billing migration and wrote the rollback plan myself.");
  await say(page, "I split the work into six steps and moved one customer group each week.");
  await say(page, "Failed payments fell by 38% in two months.");
  await say(page, "Next time I would involve the support team earlier, because they found the hardest cases.");
  await page.getByRole("link", { name: "Review this conversation" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("You covered all 4 topics in 4 turns.");
  await expect(page.getByText("Fixture feedback")).toBeVisible();
});

test("E3 refusing the microphone leaves typing usable", async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
  await begin(page);
  await page.getByRole("button", { name: "Speak your reply" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /microphone/i })).toBeVisible();
  await say(page, MARKET);
});

test("E27 a computer without a microphone says so, and typing carries on", async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Requested device not found", "NotFoundError"); }; });
  await begin(page); await page.getByRole("button", { name: "Speak your reply" }).click(); await expect(page.getByText(/No microphone/i)).toBeVisible(); await say(page, MARKET);
});

test("E28 damaged saved data is left out, and the rest still opens after a refresh", async ({ page }) => {
  await begin(page); await say(page, MARKET); await page.reload(); await expect(lines(page).last()).toContainText(MARKET); const here = page.url();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open("ananta"); r.onsuccess = () => ok(r.result); }), tx = db.transaction(["sessions", "tests"], "readwrite");
    tx.objectStore("sessions").put({ id: "broken", scenarioId: "nothing" }); tx.objectStore("tests").put({ id: "r-broken", schema: "ananta.study-run", answers: "lost" }); await new Promise((ok) => { tx.oncomplete = ok; }); db.close();
  });
  await page.goto("/sessions"); await expect(page.getByRole("main")).toContainText("Salary offer"); await page.goto("/lab/study"); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Listening study"); await expect(page.getByText(/An unfinished study/)).toHaveCount(0);
  await page.goto("/simulation/broken"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await page.goto(here); await expect(lines(page).last()).toContainText(MARKET);
});

test("E4 a recording becomes an editable transcript that is marked as a fixture", async ({ page }) => {
  await begin(page);
  await page.getByRole("button", { name: "Speak your reply" }).click();
  await expect(page.getByRole("timer")).toHaveText(/[1-9] s/);
  await page.getByRole("button", { name: "Stop recording" }).click();
  const reply = page.getByRole("textbox", { name: "Your reply" });
  await expect(reply).not.toHaveValue("");
  await expect(page.getByText("Fixture transcript")).toBeVisible();
  const heard = await reply.inputValue();
  // The person can hear their own recording until it is sent. It is never saved.
  const hear = page.getByRole("button", { name: /^(Play|Pause) your recording/ });
  await hear.click(); await expect(hear).toHaveAccessibleName("Pause your recording");
  const before = (await saved(page)).audio;
  await say(page, `${heard} Please.`);
  const node = (await saved(page)).nodes.find((n) => n.user)!;
  expect(node.user!.transcript).toMatchObject({ raw: heard, edited: true });
  await expect(hear).toHaveCount(0); expect(before).toBe(1); // only the character's line was ever kept
});

test("E4d the microphone can be checked before a conversation, and nothing is sent", async ({ page }) => {
  const sent: string[] = []; page.on("request", (r) => { if (r.method() === "POST") sent.push(r.url()); });
  await page.goto("/scenarios/interview"); await page.getByRole("button", { name: "Check your microphone" }).click();
  await expect(page.getByRole("meter", { name: "Microphone level" })).toBeVisible();
  await expect(page.getByText("We heard you")).toBeVisible(); await page.getByRole("button", { name: "Play your recording" }).click();
  expect(sent).toEqual([]);
});

test("E4b leaving while the browser is still asking never leaves the microphone on", async ({ page }) => {
  await page.addInitScript(() => {
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const w = window as unknown as { tracks: MediaStreamTrack[] }; w.tracks = [];
    navigator.mediaDevices.getUserMedia = async (c) => { await new Promise((r) => setTimeout(r, 900)); const m = await ask(c); w.tracks.push(...m.getTracks()); return m; };
  });
  await begin(page);
  await page.getByRole("button", { name: "Speak your reply" }).click();
  await page.getByRole("link", { name: "Research" }).click();
  await expect(page).toHaveURL(/research/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState))).toEqual(["ended"]);
});

test("E4c a browser that cannot process sound turns the microphone off again and says so", async ({ page }) => {
  await page.addInitScript(() => {
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const w = window as unknown as { tracks: MediaStreamTrack[] }; w.tracks = [];
    navigator.mediaDevices.getUserMedia = async (c) => { const m = await ask(c); w.tracks.push(...m.getTracks()); return m; };
    AudioContext.prototype.createMediaStreamSource = () => { throw new Error("no audio graph"); };
  });
  await begin(page);
  await page.getByRole("button", { name: "Speak your reply" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState))).toEqual(["ended"]);
  await expect(page.getByText("This browser can't record here. Type your reply.")).toBeVisible();
});

test("E5 answering an earlier turn again adds a branch and changes nothing else @phone", async ({ page }) => {
  await begin(page);
  await say(page, "I was hoping for more."); await say(page, "I just think I'm worth it."); await say(page, "What about the joining date?");
  await expect.poll(async () => (await saved(page)).nodes.filter((n) => n.user).every((n) => n.judgements.length > 0)).toBe(true);
  const strip = (n: SavedNode) => ({ ...n, speech: [] });
  const before = (await saved(page)).nodes.map(strip);
  await page.getByRole("button", { name: "Answer differently, turn A2" }).click();
  await say(page, MARKET);
  const after = (await saved(page)).nodes;
  expect(after).toHaveLength(before.length + 1);
  for (const n of before) expect(strip(after.find((x) => x.id === n.id)!)).toEqual(n);
  const a2 = after.find((n) => n.user?.text === "I just think I'm worth it.")!, b2 = after.find((n) => n.user?.text === MARKET)!;
  expect(b2.parentId).toBe(a2.parentId);
  await page.reload();
  await expect(lines(page).last()).toContainText(MARKET);
});

test("E5b the map moves with the arrow keys and lists every turn as text", async ({ page }) => {
  await begin(page); await say(page, "I was hoping for more."); await say(page, MARKET);
  const map = page.getByRole("group", { name: /Conversation map/ }).first();
  await map.getByRole("button", { name: /^A2/ }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(map.getByRole("button", { name: /^A1/ })).toBeFocused();
  await expect(page.getByText("You're looking back at A1.")).toBeVisible();
  await page.getByRole("link", { name: "Review", exact: true }).click();
  await expect(page.getByRole("list").filter({ hasText: "I was hoping for more." }).getByRole("button")).toHaveCount(3);
});

test("E5c a turn reopened from the review is answered once, not again after a refresh", async ({ page }) => {
  await begin(page); await say(page, "I was hoping for more.");
  await page.getByRole("link", { name: "Review", exact: true }).click();
  await page.getByRole("link", { name: "Try A1 again" }).click();
  await expect(page.getByText("You're back at turn A1.")).toBeVisible();
  await say(page, MARKET); await page.reload();
  await expect(lines(page).last()).toContainText(MARKET);
  await expect(page.getByText("You're back at turn A1.")).toHaveCount(0);
});

test("E6 branches are compared and evidence points at the words", async ({ page }) => {
  await begin(page); await say(page, "I was hoping for more.");
  await page.getByRole("button", { name: "Answer differently, turn A1" }).click(); await say(page, MARKET);
  await page.getByRole("link", { name: "Review", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Same moment, two answers" })).toBeVisible();
  const offer = page.getByRole("row", { name: /^Offer/ }).last();
  await expect(offer).toContainText("₹9 lakh"); await expect(offer).toContainText(/₹9\.\d+ lakh/);
  const quote = page.getByRole("button", { name: /^“/ }).first(), words = (await quote.innerText()).replace(/[“”]/g, "");
  await quote.click();
  await expect(page.locator("mark").first()).toHaveText(words);
  expect(MARKET).toContain(words);
});

test("E26 the review of a branch reads its own words, says what is still open, and goes back to that branch", async ({ page }) => {
  await begin(page); await say(page, "I was hoping for more."); await page.getByRole("button", { name: "Answer differently, turn A1" }).click(); await say(page, MARKET);
  await page.goto(page.url().replace("simulation", "review")); const summary = page.getByRole("region", { name: "Summary of this path" });
  await expect(page.getByText(/with Kavya Menon, branch B/)).toBeVisible(); await expect(summary).toContainText("Yes, in your only reply so far. At B1 you said"); await expect(summary).toContainText("Still to cover"); await expect(summary).not.toContainText("I was hoping for more");
  await page.getByRole("button", { name: /^(Turn )?A1/ }).first().click(); await expect(page.getByText(/with Kavya Menon, branch A/)).toBeVisible(); await expect(summary).toContainText("Not in your only reply so far. At A1 you said"); await expect(summary).not.toContainText(/Yes, 0|Pune/);
  await page.getByRole("link", { name: "Back to the conversation" }).click(); await expect(page).toHaveURL(/simulation/); await expect(lines(page).last()).toContainText("I was hoping for more."); await expect(page.getByRole("region", { name: "Transcript" })).not.toContainText("Pune");
});

test("E7 make a pair, finish a blind test, export both formats", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const p = play.call(this); this.playbackRate = 12; return p; }; });
  await page.goto("/lab");
  await expect(page.getByRole("button", { name: "Play voice A" })).toBeEnabled(); await expect(page.getByText(/characters a second/)).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Voice B" }).getByRole("slider", { name: /pace/i })).toHaveCount(0);
  await page.getByRole("link", { name: "Blind test", exact: true }).click();
  await page.getByRole("button", { name: "Start with 4 lines" }).click();
  await page.getByRole("button", { name: "I agree, start" }).click();
  for (let i = 1; i <= 4; i++) {
    await expect(page.getByText(`Line ${i} of 4`)).toBeVisible();
    await expect(page.getByText(/Bulbul|latest TTS|Roopa|Shubh/)).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "First", exact: true })).toBeDisabled();
    for (const w of ["first", "second"]) { await page.getByRole("button", { name: `Play ${w} version` }).click(); await expect(page.getByRole("button", { name: `Play ${w} version` })).toContainText("Heard", { ignoreCase: false }); }
    await page.getByRole("radio", { name: i % 2 ? "First" : "Second", exact: true }).check();
    for (const q of [/clear was the first/, /clear was the second/, /natural did the first/, /natural did the second/, /words in the first/, /words in the second/, /expressive was the first/, /expressive was the second/]) await page.getByRole("group", { name: q }).getByRole("radio", { name: "4 of 5" }).check();
    if (i === 1) { await page.getByRole("combobox", { name: /first one come across/ }).selectOption("Warm"); await page.getByRole("textbox", { name: /Anything else/ }).fill("The first one was slower."); }
    await page.getByRole("button", { name: /Next line|Finish/ }).click();
  }
  await page.getByRole("link", { name: "See the answer key" }).click();
  await expect(page.getByText("Prerecorded AI voices", { exact: true })).toBeVisible();
  const file = async (name: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]); return readFile(await d.path(), "utf8"); };
  const json = JSON.parse(await file("Export JSON")); expect(json.test.answers).toHaveLength(4); expect(json.test.answers[0]).toMatchObject({ heardFirst: "warm", comment: "The first one was slower.", naturalFirst: 4, expressiveSecond: 4 }); expect(json.notice).toContain("not a finding");
  expect((await file("Export CSV")).trim().split("\r\n")).toHaveLength(5);
});

test("E8 export opens as JSON, and a deleted conversation is gone with its audio @phone", async ({ page }) => {
  await begin(page); await say(page, MARKET);
  await expect.poll(async () => (await saved(page)).audio).toBeGreaterThan(0);
  await page.goto(page.url().replace("simulation", "review"));
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export data" }).click()]);
  expect(JSON.parse(await readFile(await d.path(), "utf8"))).toMatchObject({ format: "ananta.session", nodes: [{}, {}] });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete conversation" }).click();
  await expect(page).toHaveURL(/\/(sessions|scenarios)/);
  await page.goto("/sessions"); await expect(page.getByText(/practise will appear here/)).toBeVisible();
  expect(await saved(page)).toEqual({ sessions: [], nodes: [], audio: 0 });
});

test("E9 every screen that shows fixture content says so", async ({ page }) => {
  await page.goto("/scenarios/offer"); await expect(page.getByText("Fixture", { exact: true })).toBeVisible();
  await begin(page, "offer", "हिन्दी Hindi"); await say(page, "पुणे में ऐसी भूमिका के लिए बाज़ार दर 10.5 लाख है।");
  await expect(page.getByText("Fixture", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await page.goto("/lab"); await expect(page.getByText("Prerecorded voices", { exact: true })).toBeVisible();
});

test("E19 a pair is rated, kept after a reload, shown in the results and exported @phone", async ({ page }) => {
  await page.goto("/lab"); await expect(page.getByRole("button", { name: "Play voice B" })).toBeEnabled();
  for (const [what, a, b] of [["Naturalness", 4, 3], ["Clarity", 5, 4], ["Pronunciation", 5, 5], ["Expressiveness", 3, 2]] as const) for (const [side, n] of [["A", a], ["B", b]] as const) await page.getByRole("radiogroup", { name: `${what}, voice ${side}` }).getByRole("radio").nth(n - 1).check({ force: true });
  await page.getByRole("group", { name: "Which do you prefer?" }).getByRole("radio").first().check({ force: true });
  await page.getByRole("textbox", { name: /Anything you noticed/ }).fill("B is quicker."); await page.getByRole("button", { name: "Save what you heard" }).click();
  await expect(page.getByRole("region", { name: "Saved comparisons" })).toContainText("Rated.");
  await page.reload(); await expect(page.getByRole("region", { name: "Saved comparisons" })).toContainText("Rated.");
  await page.getByRole("link", { name: "Results", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Rated with the voices in view" })).toBeVisible(); await expect(page.getByText(/These are not blind/)).toBeVisible();
  const file = async (name: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]); return readFile(await d.path(), "utf8"); };
  const json = JSON.parse(await file("Export rated pairs as JSON")); expect(json.experiments[0].evaluation).toMatchObject({ a: { natural: 4, clarity: 5 }, b: { natural: 3 }, preferred: "a", note: "B is quicker." });
  const csv = await file("Export rated pairs as CSV"); expect(csv).toContain("Roopa"); expect(csv).toContain("Shubh"); expect(csv).toContain("recorded");
});

test("E20 the catalogue opens a new kind of conversation that runs, branches and is reviewed with its own topics @phone", async ({ page }) => {
  await page.goto("/scenarios"); for (const name of ["Career and interviews", "Negotiation", "Education", "Public speaking"]) await expect(page.getByRole("heading", { name: new RegExp(name) }).first()).toBeAttached();
  await page.getByRole("link", { name: /^Client discovery call/ }).first().click(); await expect(page).toHaveURL(/\/scenarios\/discovery$/);
  await page.getByRole("button", { name: "Begin conversation" }).click();
  await say(page, "What happens today when a patient books, and who has to touch it?"); await say(page, "How often does that go wrong, and what does it cost you?");
  await page.getByRole("button", { name: "Answer differently, turn A2" }).click(); await say(page, "We can build you a great app with many features.");
  await page.goto(page.url().replace("simulation", "review"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("of 4 topics in 2 turns"); await expect(page.getByRole("heading", { name: "Same moment, two answers" })).toBeVisible();
  await page.goto("/sessions"); await expect(page.getByRole("main")).toContainText("Client discovery call");
});

test("E21 the sidebar folds, remembers it, and becomes a drawer on a phone", async ({ page }) => {
  await page.goto("/scenarios"); const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Voice Lab" })).toBeVisible();
  await page.getByRole("button", { name: "Close the sidebar" }).click(); await page.reload();
  await expect(page.getByRole("button", { name: "Open the sidebar" })).toBeVisible(); await expect(nav.getByRole("link", { name: "Voice Lab" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 }); const open = page.getByRole("button", { name: "Open the menu" }); await open.click();
  await page.getByRole("dialog").getByRole("link", { name: "Settings" }).click(); await expect(page).toHaveURL(/settings/); await expect(page.getByRole("dialog")).toHaveCount(0);
});

test.describe("failures", () => {
  test.use({ allow: ["Failed to load resource"] });
  test("E10 a failed turn keeps the reply, says so, and works on the second try", async ({ page }) => {
    await begin(page);
    await page.route("**/api/turn", (r) => r.abort(), { times: 1 });
    await page.getByRole("textbox", { name: "Your reply" }).fill(MARKET);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Can't reach" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Your reply" })).toHaveValue(MARKET);
    expect((await saved(page)).nodes).toHaveLength(1);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(lines(page).last()).toContainText(MARKET);
  });
  test("E11 a lost voice leaves the words, and can be asked for again", async ({ page }) => {
    await page.route("**/voice/*.mp3", (r) => r.fulfill({ status: 503 }));
    await begin(page);
    await expect(page.getByText("The voice didn't load.")).toBeVisible();
    await expect(lines(page).last().locator("blockquote")).toBeVisible();
    await page.unroute("**/voice/*.mp3");
    await page.getByRole("button", { name: "Retry audio" }).click();
    await expect(page.getByText("The voice didn't load.")).toHaveCount(0);
  });
  test("E12 unknown pages and sessions explain themselves", async ({ page }) => {
    await page.goto("/simulation/nothing-here"); await expect(page.getByRole("heading", { name: "That conversation isn't in this browser" })).toBeVisible();
    await page.goto("/no-such-page"); await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
  });
});

test.describe("help and modes", () => {
  const help = (page: Page) => page.getByRole("region", { name: "Help with your answer" });
  const reply = (page: Page) => page.getByRole("textbox", { name: "Your reply" });

  test("E14 a first try: guided, explained in Telugu, and nothing is sent until the person sends it @phone", async ({ page }) => {
    await page.goto("/scenarios/interview"); await page.getByRole("radio", { name: /^Guided/ }).check();
    await page.getByRole("combobox", { name: "Hints and feedback in" }).selectOption({ label: "తెలుగు" });
    await page.getByRole("button", { name: "Begin conversation" }).click();
    await expect(help(page).locator("[lang=te-IN]").first()).toHaveText(/[\u0C00-\u0C7F]/); // open already, because this is Guided
    await help(page).getByRole("button", { name: /^Use and edit/ }).first().click();
    await expect(reply(page)).toHaveValue(/^I was responsible for \[your part\]/); await expect(reply(page)).toBeFocused();
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/Fill in the parts in \[brackets\]/)).toBeVisible();
    expect((await saved(page)).nodes).toHaveLength(1);
    await say(page, "I was responsible for the billing report. I rewrote the import step myself.");
    const node = (await saved(page)).nodes.find((n) => n.user)!;
    expect(node.user!.helped).toBe(true);
    expect(node.context).toEqual({ mode: "guided", languages: { interface: "en-IN", input: "en-IN", character: "en-IN", explanation: "te-IN" } });
    await page.getByRole("link", { name: "Review", exact: true }).or(page.getByRole("button", { name: "Map" })).first().waitFor();
    await page.goto(page.url().replace("simulation", "review"));
    await expect(page.getByRole("heading", { name: "మీరు స్వయంగా ఏం చేశారో చెప్పారా?" }).last()).toBeVisible();
    await expect(page.getByText("Started from a suggestion.")).toBeVisible();
    const summary = page.getByRole("region", { name: "Summary of this path" });
    await expect(summary.getByRole("heading", { name: "What worked" })).toBeVisible(); await expect(summary.locator("[lang=te-IN]").first()).toHaveText(/[\u0C00-\u0C7F]/);
    await page.getByRole("button", { name: "Show me other ways" }).click();
    await expect(page.getByRole("region", { name: "Another way to say it" }).locator("li").first()).toBeVisible();
    await page.getByRole("combobox", { name: "Explain things in" }).selectOption({ label: "English" });
    await expect(page.getByRole("heading", { name: "Did you say what you did yourself?" }).last()).toBeVisible();
  });

  test("E15 practice helps only when asked, and follows the branch the person is on", async ({ page }) => {
    await begin(page); await expect(help(page)).toHaveCount(0);
    await say(page, MARKET);
    await page.getByRole("button", { name: "Help me answer" }).click();
    await expect(help(page)).toContainText("Bring a new reason");
    await page.getByRole("button", { name: "Answer differently, turn A1" }).click();
    await page.getByRole("button", { name: "Help me answer" }).click();
    await expect(help(page)).toContainText("Say the figure you want");
  });

  test("E16 challenge gives no help, asks something harder, and still branches and reviews", async ({ page }) => {
    await page.goto("/scenarios/interview"); await page.getByRole("radio", { name: /^Challenge/ }).check();
    await page.getByRole("button", { name: "Begin conversation" }).click();
    await expect(reply(page)).toBeVisible(); await expect(page.getByRole("button", { name: "Help me answer" })).toHaveCount(0);
    await say(page, "I rewrote the part that collected the data myself.");
    await expect(lines(page).last()).toContainText("What option did you reject there");
    await page.getByRole("button", { name: "Answer differently, turn A1" }).click(); await say(page, "I led the billing migration myself.");
    await page.getByRole("link", { name: "Review", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Same moment, two answers" })).toBeVisible();
    await expect(page.getByText("What your answer did")).toBeVisible();
  });

  test("E17 the character and the person can speak different languages", async ({ page }) => {
    await page.goto("/scenarios/interview"); await page.getByText("More choices").click();
    await page.getByRole("combobox", { name: "You answer in" }).selectOption({ label: "हिन्दी + English" });
    await page.getByRole("button", { name: "Begin conversation" }).click();
    await expect(lines(page).first().locator("blockquote")).toHaveAttribute("lang", "en-IN"); await expect(reply(page)).toHaveAttribute("lang", "hi-IN");
    await page.getByRole("button", { name: "Help me answer" }).click();
    await expect(help(page).locator("[lang=hi-IN]").first()).toHaveText(/[\u0900-\u097F]/);
  });
});

test("E18 an interview in Telugu, from the first question to the review @phone", async ({ page }) => {
  await begin(page, "interview", "తెలుగు");
  await expect(lines(page).first().locator("blockquote")).toHaveText(/[\u0C00-\u0C7F]/);
  await say(page, "నేను బిల్లింగ్ రిపోర్ట్‌ని స్వయంగా మళ్లీ రాశాను. దాని వల్ల తప్పులు 40% తగ్గాయి.");
  await expect(lines(page).last().locator("blockquote")).toHaveText(/[\u0C00-\u0C7F]/); await expect(lines(page).last().locator("blockquote")).toHaveAttribute("lang", "te-IN");
  await say(page, "ప్రశ్న మళ్లీ చెప్పగలరా?");
  await page.goto(page.url().replace("simulation", "review"));
  await expect(page.getByRole("region", { name: "Summary of this path" })).toBeVisible();
  await page.getByRole("button", { name: "Show me other ways" }).click();
  await expect(page.getByRole("region", { name: "Another way to say it" }).locator("[lang=te-IN]").first()).toHaveText(/[\u0C00-\u0C7F]/);
});

test("E13 the browser cannot turn live mode on", async ({ page, request }) => {
  await page.goto("/lab?mode=live&live=true");
  for (const headers of [{}, { "x-provider-mode": "live", cookie: "mode=live" }] as Record<string, string>[]) {
    const cap = await request.get("/api/capabilities?mode=live", { headers }); expect((await cap.json()).source).toBe("fixture");
    const speech = await request.post("/api/speech?mode=live", { headers, data: { text: "Hello there.", language: "en-IN", voice: "latest", delivery: "neutral", settings: {}, mode: "live", source: "live" } });
    expect([speech.status(), (await speech.json()).error.code]).toEqual([422, "not_recorded"]);
  }
  const line = { text: "Hi.", language: "en-IN", voice: "latest", delivery: "neutral", settings: {} };
  expect((await request.post("/api/speech", { data: { ...line, settings: { model: "x" } } })).status()).toBe(400);
  // Asking for live by name is refused, not answered with a fixture that could be mistaken for it.
  const origin = new URL(page.url()).origin;
  const asked = await request.post("/api/speech", { headers: { origin, "x-ananta-mode": "live", "idempotency-key": "k-12345678", "x-ananta-conversation": "c1" }, data: line });
  expect([asked.status(), (await asked.json()).error.code]).toEqual([503, "live_off"]);
  expect((await request.post("/api/speech", { headers: { origin: "https://elsewhere.example" }, data: line })).status()).toBe(403);
  expect((await request.post("/api/access", { headers: { origin }, data: { code: "anything" } })).status()).toBe(503);
  expect(await (await request.get("/api/access")).json()).toEqual({ available: false, active: false, expiresAt: null, kind: null, creditsLeft: null });
});
