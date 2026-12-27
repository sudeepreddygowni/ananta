import {describe,expect,it} from "vitest";
import {readReply,compareReplies,digitChange} from "@/features/implications/read";
const read=(t:string)=>readReply(t,"scope");
const cues=(text:string)=>read(text).findings.map(f=>f.label);
describe("original wording at one fork",()=>{
  it("keeps an ambiguous pronoun separate from a named prototype and a quote",()=>{
    const a=read("Sure, we can get that in by Friday.");
    const b=read("I can show a prototype Friday. The full app needs a separate quote.");
    const result=compareReplies(a,b,true);
    expect(result.prompt).toMatch(/what exactly/i);
    expect(result.rows.find(r=>r.topic==="Price")?.left).toEqual([]);
    expect(result.rows.find(r=>r.topic==="Price")?.right[0]?.quote).toBe("The full app needs a separate quote.");
    expect(a.findings.some(f=>f.label.includes("Unclear"))).toBe(true);
    expect(b.findings.every(f=>!f.label.startsWith("Explicit"))).toBe(true);
  });
  it.each(["I will deliver it.","If you approve, I will deliver a prototype.","I will deliver a prototype unless payment is late.","I will deliver a prototype. Only if paid.","I won't deliver the app.","I will deliver the app?","They said I will deliver the app.","We could do that.","I'll try to deliver the app.","I will deliver the app or the website.","Okay.","I assume it is included.","I will deliver on Monday, not Friday."])("avoids explicit assurance for %s",t=>{
    expect(cues(t)).not.toContain("Explicit commitment wording");
  });
  it("distinguishes promises from conditions",()=>{
    expect(cues("I'll deliver the prototype by Friday.")).toContain("Explicit commitment wording");
    expect(cues("I will deliver the prototype if paid.")).toContain("Conditional wording");
  });
  it("quotes exact source offsets including decimals and newlines",()=>{
    const text="  ₹10.5 lakh for the site\nWill you pay extra?  I assume so.";
    const r=read(text);
    expect(r.findings.some(f=>f.quote==="₹10.5 lakh for the site")).toBe(true);
    for(const f of r.findings)expect(text.slice(f.start,f.end)).toBe(f.quote);
  });
  it("does not label missing information as free",()=>{
    expect(read("Thanks!").findings).toEqual([]);
    expect(read("No extra charge.").findings.find(f=>f.topic==="Price")?.label).toMatch(/limits/);
  });
  it("distinguishes changed times and stays within the scenario",()=>{
    expect(compareReplies(read("By Monday."),read("By Tuesday."),true).prompt).toContain("deadline");
    expect(readReply("I built an app.","viva").findings).toEqual([]);
  });
});
it("checks Hindi and Telugu digits without treating number matches as agreement",()=>{
  expect(digitChange("३८ shirts","౩౮ items")).toBeNull();
  expect(digitChange("₹२,५००","₹౩,౮౦౦")).toEqual({left:["२,५००"],right:["౩,౮౦౦"]});
});
it("never implies identical timing across opposite qualifiers",()=>{
  const a=read("I can do that before Friday.");
  expect(compareReplies(a,read("I can show a prototype after Friday."),true).explanation).toBeUndefined();
  expect(compareReplies(a,read("I can’t show a prototype before Friday."),true).explanation).toBeUndefined();
});
