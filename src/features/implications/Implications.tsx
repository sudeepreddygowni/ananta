"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { nameOf, titleOf } from "@/features/scenarios/data";
import { start, keepExchange, addAnswer, choose } from "@/features/prepare/preparation";
import { Preparation } from "@/schemas/prepare";
import { getStore } from "@/lib/storage";
import type { ConversationNode, Session } from "@/schemas";
import { digitChange,compareReplies,readReply,type Finding } from "./read";
import s from "./Implications.module.css";

type Side={name:string;node:ConversationNode};
type Props={session:Session;left:Side;right:Side;prompt:string;english:boolean};
function Sources({items,side}:{items:Finding[];side:Side}){
  if(!items.length)return <a className={s.empty} href={"#words-"+side.node.id}>No clear match · check {side.name}</a>;
  return <div>{items.map(f=><div key={f.start} className={s.finding}>
    <span>{f.label}</span>
    <a href={"#words-"+side.node.id} aria-label={side.name+" · "+f.quote}><q>{f.quote}</q></a>
  </div>)}</div>;
}
export function Implications({session,left,right,prompt,english}:Props){
  const scope=session.scenarioId==="scope";
  const sides=[left,right];
  const a=left.node.user!.text,b=right.node.user!.text;
  const {rows,prompt:question,explanation}=compareReplies(readReply(a,session.scenarioId),readReply(b,session.scenarioId),scope);
  const changed= digitChange(a,b);
  const named=explanation?.side==="left"?left:right;
  const unclear=named===left?right:left;
  const [draft,setDraft]=useState(""),[ask,setAsk]=useState(""),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[saved,setSaved]=useState("");
  const edit=(value:string)=>{setDraft(value);setSaved("");setError("")};
  async function save(){
    setBusy(true);setError("");
    try{
      const original=sides.find(side=>side.node.user!.text===draft.trim());
      const base=start({who:nameOf(session).role,want:scope?"Discuss what the extra work would involve":titleOf(session),enough:null,dread:null,facts:[],date:null,language:session.inputLanguage??session.language,topic:scope?"more-work":"other"});
      let p=base;
      if(original){
        p=keepExchange(base,{sessionId:session.id,nodeId:original.node.id,they:prompt,you:draft.trim(),helped:original.node.user!.helped},"new");
      }else{
        const id=crypto.randomUUID();
        const seed=start({...base.situation,dread:prompt.length<=200?prompt:"What would you say here?"});
        const line=seed.lines[0]!;
        p=choose(addAnswer(seed,line.id,{text:draft.trim(),input:"text",helped:false},id),line.id,id);
      }
      const checked=Preparation.parse({...p,card:{...p.card,leaveWith:ask.trim()}});
      await (await getStore()).savePreparation(checked);
      setSaved(checked.id);
    }catch{setError("Couldn’t save this card. Copy your wording before leaving and check browser storage.")}
    finally{setBusy(false)}
  }
  return <div className={s.wrap}>
    <h3>{scope?"What did I just promise?":"What changed in your wording?"}</h3>
    {changed&&<p className={s.insight}>The written numbers differ. <a href={"#words-"+left.node.id}>{left.name} · {changed.left.join(", ")||"No digits found"}</a> / <a href={"#words-"+right.node.id}>{right.name} · {changed.right.join(", ")||"No digits found"}</a>. Check what each number describes.</p>}
    {english&&rows.length>0?<>
      {explanation&&<div className={s.insight}>
        <p>Both replies mention {explanation.date}. <a href={"#words-"+named.node.id}>{named.name}</a> mentions <q>{explanation.word}</q> in that sentence. <a href={"#words-"+unclear.node.id}>{unclear.name}</a> uses <q>{explanation.reference}</q>. Check which work that refers to.</p>
      </div>}
      <p className={s.lead}>{question}</p>
      <p className={s.note}>English wording cues from the first different reply. Follow a quote to its source. Rules can miss nuance. Neither path predicts a real agreement.</p>
      <div className={s.grid}>{sides.map(side=><strong key={side.name}>{side.name} · Your words</strong>)}</div>
      {rows.map(row=><section key={row.topic} className={s.band}>
        <h4>{row.topic}</h4><div className={s.grid}>
          <Sources side={left} items={row.left}/><Sources side={right} items={row.right}/>
        </div>
      </section>)}</>:<p className={s.note}>{english?"No supported cues found. Check both replies yourself.":"Compare the original words above. Automatic wording checks are limited to English. Check the meaning with a fluent speaker."}</p>}
    <fieldset className={s.keep} disabled={busy}>
      <legend>Take a line into your conversation</legend>
      <div className={s.buttons}>{sides.map(side=><button className="subaction" key={side.name} type="button" onClick={()=>edit(side.node.user!.text)}>Use {side.name}</button>)}</div>
      <label>What I want to say<textarea maxLength={1200} value={draft} onChange={e=>edit(e.target.value)} placeholder="Choose either reply or write your own." rows={3}/></label>
      <label>A question to ask · optional<input value={ask} maxLength={300} onChange={e=>{setAsk(e.target.value);setSaved("")}} placeholder={english?question:"What still needs checking?"}/></label>
      <p className={s.note}>Saves a separate practice card in Prepare on this browser. Nothing is sent to anyone.</p>
      {saved?<p role="status">Saved. <Link href={"/prepare/"+saved+"/card"}>Open my card →</Link></p>:<Button onClick={save} disabled={!draft.trim()||busy}>{busy?"Saving…":"Save to Prepare"}</Button>}
      {error&&<p role="alert">{error}</p>}
    </fieldset>
  </div>;
}
