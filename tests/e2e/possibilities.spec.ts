import AxeBuilder from "@axe-core/playwright";
import {test,expect,saved,say} from "./app";

test("client call through rewind to a private practice card @phone",async({page},info)=>{
  test.setTimeout(50000);
  const button=(name:RegExp)=>page.getByRole("button",{name});
  const fits=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  const api:string[]=[];
  page.on("request",r=>{if(r.url().includes("/api/"))api.push(new URL(r.url()).pathname)});
  await page.goto("/");
  const start=button(/Try a client call/);
  await expect(start).toBeInViewport();await fits();
  await start.focus();await page.keyboard.press("Enter");
  await expect(page.getByText(/No live transcription/)).toBeVisible();
  await expect(page.getByText(/Thanks for the last delivery/).first()).toBeVisible();
  await fits();
  const a="Sure, we can get that in by Friday.";
  const b="I can show a prototype Friday. The full app needs a separate quote.";
  await button(/Try an editable example/).click();
  await expect(page.locator("#reply")).toHaveValue(a);
  await say(page,a);
  await button(/Rewind A1/).click();
  await button(/Try an editable example/).click();
  await expect(page.locator("#reply")).toHaveValue(b);
  await say(page,b);
  await fits();
  await expect.poll(async()=>(await saved(page)).nodes.filter(n=>n.user).length).toBe(2);
  await page.reload();
  const link=page.getByRole("link",{name:/Compare replies/});
  await expect(link).toBeVisible();await link.click();
  await expect(page.getByRole("heading",{name:"What did I just promise?"})).toBeVisible();
  await fits();
  await expect(page.getByText(/Unclear reference/).first()).toBeVisible();
  await expect(page.getByText("Separate or extra terms mentioned")).toBeVisible();
  await page.getByRole("link",{name:/B1 · The full app/}).first().click();
  await expect(page.locator("p:target")).toHaveText(b);
  await button(/^Use B1$/).click();
  const words=page.getByLabel("What I want to say");
  await expect(words).toHaveValue(b);
  await words.fill("I can show a prototype on Friday if we agree on scope.");
  await page.getByLabel("A question to ask").fill("Would a prototype be enough?");
  await button(/Save to Prepare/).click();
  await page.getByRole("link",{name:/Open my card/}).click();
  await expect(page.getByRole("article",{name:"Your card"})).toBeVisible();
  await page.reload();await expect(page.getByText("I can show a prototype on Friday if we agree on scope.").first()).toBeVisible();
  await expect(page.getByText("Would a prototype be enough?").first()).toBeVisible();
  expect(api).toContain("/api/turn");expect(api).not.toContain("/api/transcribe");
  expect((await saved(page)).nodes.filter(n=>n.user).map(n=>n.user?.text).sort()).toEqual([a,b].sort());
  if(info.project.name==="chromium")await fits();
});

test("comparison keyboard map, narrow layout and accessibility",async({page})=>{
  await page.goto("/");await page.getByRole("button",{name:/Try a client call/}).click();
  await say(page,"I will deliver the prototype by Friday.");
  await page.getByRole("button",{name:/Rewind A1/}).click();
  await say(page,"If you approve, I can deliver the website Monday.");
  const map=page.getByRole("group",{name:/Conversation map/});
  await map.getByRole("button",{name:/^B1/}).press("ArrowLeft");
  await expect(map.getByRole("button",{name:/^A1/})).toBeFocused();
  await page.getByRole("link",{name:/Compare replies/}).click();
  await expect(page.getByText("Conditional wording")).toBeVisible();
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:810});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
    if(width!==320){
      const {violations}=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"]).analyze();
      expect(violations.map(v=>[v.id,v.nodes[0]?.target,v.nodes[0]?.failureSummary])).toEqual([]);
    }
  }
});

test("local rehearsal keeps typed words and never uploads microphone input",async({page})=>{
  const calls:string[]=[];
  page.on("request",request=>{
    if(request.url().includes("/api/")&&request.method()==="POST")calls.push(new URL(request.url()).pathname);
  });
  await page.goto("/");
  await page.getByRole("button",{name:/Try a client call/}).click();
  const draft="I can discuss the scope.";
  await page.locator("#reply").fill(draft);
  await page.getByRole("button",{name:/Rehearse with local recording/}).click();
  await expect(page.getByRole("timer")).toHaveText(/[1-9] s/);
  await page.getByRole("button",{name:"Stop recording"}).click();
  await expect(page.getByRole("button",{name:/Play your recording/})).toBeVisible();
  await expect(page.locator("#reply")).toHaveValue(draft);
  expect(calls).toEqual([]);
  await say(page,draft);
  await expect(page.getByRole("button",{name:/Play your recording/})).toHaveCount(0);
  expect((await saved(page)).nodes.find(n=>n.user)?.user?.transcript).toBeUndefined();
  expect(calls).not.toContain("/api/transcribe");
});

test("Farah responds to the chosen offer and rewind sends only the parent path", async ({page}) => {
  const turns: {history:{user:string|null}[];state:{turn:number}}[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/api/turn") turns.push(req.postDataJSON());
  });
  await page.goto("/");
  const button = (name:RegExp) => page.getByRole("button",{name});
  await button(/Try a client call/).click();
  const reaction = () => page.locator("blockquote").last();
  const a = "Yes, I'll build the app.";
  const b = "I can deliver the full app for ₹25,000 by Friday.";
  const c = "I can show a prototype by Friday, not the full app.";
  await say(page,a);
  await expect(reaction()).toContainText("included");
  await expect(page.getByText("Prerecorded voice")).toBeVisible();
  await say(page,"Actually, the app costs ₹12,000 extra.");
  await button(/Answer differently, turn A1/).click();
  await say(page,b);
  await expect(reaction()).toContainText("total or an addition");
  await expect(page.getByText(/Text only · No recording/)).toBeVisible();
  await expect(page.getByRole("slider",{name:/Position in Farah/})).toHaveCount(0);
  await button(/Rewind B1/).click();
  await say(page,c);
  await expect(reaction()).toContainText("test order");
  expect(turns.map(t=>t.state.turn)).toEqual([0,1,0,0]);
  expect(turns.map(t=>t.history.map(h=>h.user))).toEqual([[null],[null,a],[null],[null]]);
  await page.reload();
  await page.getByRole("link",{name:/Compare replies/}).click();
  await expect(page.getByRole("link",{name:/B1 · I can deliver/}).first()).toBeVisible();
  await expect(page.getByText(/Excluded · full app/)).toBeVisible();
  const picker=page.getByRole("combobox",{name:"First path"});
  await picker.selectOption({label:"Branch A, to A2"});
  await expect(page.locator('[id^="words-"]').first()).toHaveText(a);
  await expect(page.locator('[id^="words-"]').last()).toHaveText(c);
  expect((await saved(page)).nodes.filter(n=>n.user)).toHaveLength(4);
});
