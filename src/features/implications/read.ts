import { clean } from "@/features/check/numbers";
/** Findings point into a single original reply. Never interpret the simulated
 * counterpart, translated text, or the absence of a match as an agreement. */
export type Topic = "Willingness" | "Deliverable" | "Timing" | "Condition" | "Price" | "Assumption" | "Question";
export type Finding = { topic: Topic; label: string; start: number; end: number; quote: string };
export type Reading = {text:string; findings:Finding[]};
const day = /\b(?:(?:by|before|after|until|on|next|this|no later than)\s+){0,2}(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|tonight|(?:the )?end of (?:the |this )?month|\d+ (?:days?|weeks?|months?)|\d{4}-\d\d-\d\d)\b/gi;
const work = /\b(?:(?:full|complete|mobile|entire|working|simple|first)\s+)*(?:app(?:lication)?|website|site|mock[- ]?up|prototype|demo|design|draft|landing page|report|proposal|project|revision|version|feature|screen)s?\b/gi;
const condition = /\b(?:if|unless|provided|providing|assuming|subject to|only (?:after|when|once)|once|as long as|on condition|depends? on|pending|when|contingent on|in return for)\b/i;
const money = /₹|\b(?:rs\.?|inr|fees?|free|quot(?:e|ation)|price|charge|budget|costs?|rates?|lakh|rupees?|payment|no extra|included|at no additional)\b/i;
const negative = /\b(?:no|nothing|neither|never|not|cannot|unable|refuse|unlikely|without|rather than|instead of|except|excluding|won['’]t|can['’]t|wouldn['’]t|isn['’]t|don['’]t|couldn['’]t)\b/i;
const hypothetical = /\b(?:would|might|maybe|perhaps|probably|aim|hope|try|expect|possibly|could|think|should|intend|plan|tentative|likely|unsure|assume|guess|wish|imagine|example|suppose|said|told|asked|promised|but|or|however|depending|discuss)\b|["“”]/i;
const attribution = /\b(?:he|she|they|client|tells?|say|wrote|quote me|according|apparently|possibly|hopefully|unless|until|except|subject|conditional|assuming|whether|maybe|provided|if|try|attempt|as soon as)\b|[“”"‘]|(?:^|\s)'/i;
const promise = /^(?:(?:yes|sure|okay|ok|absolutely)[,! .]+)?(?:i|we)(?:['’]ll| will| commit to| promise to| agree to) (?:deliver|send|finish|provide|complete|show|build|make|have|ship|share|prepare|give|submit|do|get|design|create|replace|include)\b/i;
const offer = /\b(?:i|we) can\b/i;
const clearObject = /^(?:the |a |an |our |your )?(?:(?:full|working|mobile|complete|first) )*(?:website|app|application|prototype|site|report|design|proposal|demo|draft|project|feature|screen)(?: (?:on |by )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|tonight))?[.!]*$/i;
const vague = /\b(?:it|that|this|something|things?|those|them)\b/i;
const question = /[?？]|^(?:what|why|when|how|which|could you|can you|do you|is it|would you|can we|can i|shall we|will you|are you)\b/i;

export function readReply(text:string, scenario:string):Reading {
  const findings:Finding[]=[];
  const scope=scenario==="scope";
  const guarded=attribution.test(text)||condition.test(text)||negative.test(text)||hypothetical.test(text)||/[?？]/.test(text);
  for(const m of text.matchAll(/(?:[^.!?。！？।\n]|\.(?=\d))+(?:[.!?。！？।]+|(?=\n|$))/gu)){
    const quote=m[0].trim();
    if(!quote)continue;
    const start=m.index+m[0].indexOf(quote);
    const add=(topic:Topic,label:string)=>findings.push({topic,label,start,end:start+quote.length,quote});
    const asking=question.test(quote), limited=negative.test(quote), depends=condition.test(quote);
    const tentative=hypothetical.test(quote);
    const timing=quote.match(day)??[];
    const items=scope?quote.match(work)??[]:[];
    const unclear=limited||asking||tentative||depends;
    if(asking)add("Question","Check what still needs an answer");
    if(depends)add("Condition","Check the requirement or trigger");
    if(/\b(?:assum(?:e|ing)|presume|under the impression|understood that|i thought|we thought)\b/i.test(quote))add("Assumption","Stated belief · verify it");
    if(!asking&&(promise.test(quote)||offer.test(quote)||limited||tentative||/^(?:sure|ok(?:ay)?|yes|agreed)\b/i.test(quote))){
      add("Willingness", limited?"Negative or limiting wording":depends?"Conditional wording":tentative?"Tentative or qualified wording":
        offer.test(quote)?"Possible offer · “can”":promise.test(quote)&&!guarded&&clearObject.test(quote.replace(promise,"").trim())?"Explicit commitment wording":"Intent needs checking");
    }
    if(scope&&items.length)add("Deliverable", (asking?"Asked about ":limited?"Check exclusion · ":"Named · ")+items.join(", "));
    else if(scope&&vague.test(quote))add("Deliverable","Unclear reference · check what it covers");
    if(timing.length)add("Timing",(unclear||timing.length>1?"Check timing · ":"Time mentioned · ")+timing.join(", "));
    if(money.test(quote))add("Price",asking?"Price question":limited?"Check pricing limits":/\b(?:extra|additional|separate|separately)\b/i.test(quote)?"Separate or extra terms mentioned":"Pricing language");
  }
  return {text,findings};
}

export function compareReplies(a:Reading,b:Reading,scope:boolean){
  const values=(r:Reading,t:Topic)=>r.findings.filter(f=>f.topic===t);
  const timingA=values(a,"Timing"),timingB=values(b,"Timing");
  const workA=values(a,"Deliverable"),workB=values(b,"Deliverable");
  // Same calendar word does not mean the same deadline. Keep "by" and "on" in the evidence.
  const calendar=(f:Finding)=>f.quote.match(day)?.[0]?.replace(/^(by|on) /i,"").toLowerCase();
  const shared=timingA.length===1&&timingB.length===1&&calendar(timingA[0]!)===calendar(timingB[0]!);
  const namedAt=(f:Finding)=>f.quote.match(work)?.[0];
  const aItem=shared&&scope?namedAt(timingA[0]!):undefined;
  const bItem=shared&&scope?namedAt(timingB[0]!):undefined;
  const example=shared && scope && (!!aItem !== !!bItem)
    && vague.test((aItem?timingB:timingA)[0]!.quote)
    && [timingA[0]!,timingB[0]!].every(f=>f.label.startsWith("Time mentioned")&&!negative.test(f.quote));
  const explanation=example ? {
    side:aItem?"left":"right", word:aItem||bItem,
    date:timingA[0]!.quote.match(day)![0]!.replace(/^(by|on) /i,""), reference:(aItem?timingB:timingA)[0]!.quote.match(vague)![0]
  } : undefined;
  const different=workA.length&&workB.length&&workA.map(f=>f.label).join("|")!==workB.map(f=>f.label).join("|");
  const prompt=shared&&different?"What exactly would be ready then?":
    timingA.length&&timingB.length&&!shared?"Which deadline, if any, are you offering?":
    values(a,"Condition").length!==values(b,"Condition").length?"Does the offer depend on anything?":
    scope?"What work does the price cover?":"Which detail do you still need to check?";
  const topics:Topic[]=["Deliverable","Timing","Condition","Price","Willingness","Assumption","Question"];
  const rows=topics.map(topic=>({topic,left:values(a,topic),right:values(b,topic)}))
    .filter(row=>row.left.length||row.right.length||(scope&&["Deliverable","Price"].includes(row.topic)));
  return {prompt,rows,explanation};
}

// A literal digit check only. Keeping the sequence says nothing about units,
// assignments, negation or spoken number words.
export function digitChange(a:string,b:string){
  const digits=(text:string)=>text.match(/[0-9०-९౦-౯]+(?:[.,:][0-9०-९౦-౯]+)*/gu)??[];
  const left=digits(a),right=digits(b);
  return left.map(clean).join("|")===right.map(clean).join("|") ? null : {left,right};
}
