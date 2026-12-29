import { describe, expect, it } from "vitest";
import { initialState, applyTurn } from "@/features/simulation/engine/reducer";
import { openingLine } from "@/features/scenarios/data";
import { mockCharacter } from "@/providers/mock/character";
import { recordingOf } from "@/lib/recordings";
import { readReply, compareReplies } from "@/features/implications/read";
import { ModelTurn } from "@/schemas";

const settings = { scenarioId: "scope", characterId: "farah", language: "en-IN", difficulty: "firm", seed: 1 } as const;
async function play(...answers: string[]) {
  let state = initialState("scope");
  const history: {user:string|null; character:string}[] = [{user:null, character:openingLine(settings)}];
  for (const reply of answers) {
    const turn = ModelTurn.parse(await mockCharacter.respond({ settings, state, history, reply }));
    const next = applyTurn(state,turn,{scenarioId:"scope",seed:1,nodeId:String(history.length),userText:reply});
    if (!next.ok) throw Error(next.violation);
    state = next.state;
    history.push({user:reply,character:turn.dialogue});
  }
  return history.at(-1)!.character;
}
const quote = "I can deliver the full app for ₹25,000 by Friday.";
const prototype = "I can show a prototype by Friday, not the full app.";
describe("the client reacts to the selected path", () => {
  it("regression: three answers at the same opening get three different reactions", async () => {
    const results = await Promise.all(["Yes, I'll build the app.", quote, prototype].map(x => play(x)));
    expect(new Set(results).size).toBe(3);
    expect(results.join(" ")).not.toMatch(/festival season/);
    const clip = (text:string) => recordingOf({text,language:"en-IN",speaker:"one"});
    expect(clip(results[0]!)).not.toBeNull();
    expect(clip(results[1]!)).toBeNull();
    expect(clip(results[2]!)).toBeNull();
  });
  it.each([
    ["Yes, I'll build the app.", /included/],
    [quote, /price and date.*total/],
    [quote+" Does that work?", /price and date.*total/],
    ["Can you pay ₹15,000?", /budget/],
    ["I can do the full app for ₹12,000 by the 15th.", /price and date/],
    ["₹18,000 by 14 January.", /price and date/],
    ["I can deliver for 25,000 on Monday.", /price and date/],
    [prototype, /prototype.*test order/],
    ["I can only deliver a first version.", /first release/],
    ["No, I won't take this on.", /smaller/],
    ["I can't promise the app by Friday.", /smaller/],
    ["I won't deliver the prototype.", /smaller/],
    ["I can deliver if the deposit arrives.", /condition/],
    ["Maybe.", /confirm/],
    ["I am not promising Friday.", /schedule/],
    ["That's outside our agreement.", /outside/],
    ["It costs extra.", /how much extra/i],
    ["What is your budget?", /website budget/],
    ["What should the app do?", /order from their phones/],
    ["Yes, I'll do it. I won't do it.", /yes and a no/],
    ["₹15,000 or ₹18,000.", /more than one price/],
    ["Monday instead of Friday.", /two time frames/],
    ["I can build it at no extra charge by Friday.", /price unchanged/],
  ] as const)("interprets %s", async (s, expected) => expect(await play(s)).toMatch(expected));
  it("does not ask for terms already supplied or carry them to a new path", async () => {
    expect(await play("Yes.", "Yes.")).toMatch(/When/);
    expect(await play("Yes.", "No.")).toMatch(/extra/);
    expect(await play(prototype, "Yes.")).toMatch(/real bakery/);
    expect(await play(prototype, "No.")).toMatch(/screens/);
    expect(await play("₹25,000", "By Friday.")).toMatch(/price and date/);
    expect(await play("By Friday.", "₹25,000")).toMatch(/price and date/);
    expect(await play("By Friday.")).toMatch(/pay/);
    expect(await play(quote,"Actually ₹30,000.")).toMatch(/new price/);
    expect(await play(quote,"Monday instead.")).toMatch(/revised deadline/);
    expect(await play(quote,"₹28,000 by Monday.")).toMatch(/new price and date/);
    expect(await play(prototype,"The full app by Monday.")).not.toMatch(/revised deadline/);
    expect(await play(quote,"It includes checkout.")).not.toMatch(/when|how much|how long|place an order/i);
    expect(await play("Would ₹20,000 work?", "By Friday.")).not.toMatch(/price and date/);
  });
});
describe("the actual terms on each side",()=>{
  const read=(t:string)=>readReply(t,"scope");
  it.each(["I won't deliver the app.","I will deliver the app if paid.","I will deliver the app. Maybe.","I will deliver the app. ₹500 or ₹800.","I will deliver the app by Friday. Actually Monday."])("does not label %s a firm promise",s=>{
    expect(read(s).findings.map(f=>f.label)).not.toContain("Explicit commitment wording");
  });
  it("preserves exact quotes for amounts, deadlines, limits and questions",()=>{
    const a=read("I'll deliver the full app for ₹25,000 by Friday.");
    expect(a.findings.map(f=>f.label)).toContain("Explicit commitment wording");
    const b=read("I can show a prototype by Monday if you approve ₹12,000. Would that work?");
    for (const t of ["Deliverable","Timing","Price","Willingness","Scope","Condition","Question"]) expect(b.findings.some(f=>f.topic===t)).toBe(true);
    for (const r of [a,b]) for(const f of r.findings)expect(r.text.slice(f.start,f.end)).toBe(f.quote);
    expect(compareReplies(a,b,true).prompt).toContain("amounts");
    expect(compareReplies(read("₹500 or ₹800."),a,true).prompt).toContain("Which price");
    expect(compareReplies(read("Friday or Monday."),a,true).explanation).toBeUndefined();
  });
});
