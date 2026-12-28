"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { EndlessNetwork, type Framing, type Tag } from "@/features/network/EndlessNetwork";
import { multiply, rotation, translation } from "@/features/network/hyperbolic";
import s from "./Hero.module.css";

const TAGS: Tag[] = [{ route: [], text: "“Same price?”" }, { route: [0], text: "“I can show a prototype.”" }, { route: [1], text: "“By Friday?”" }, { route: [5], text: "“Let’s check the scope.”" }];
const START = multiply(translation([-0.14, -0.16]), rotation(0.03));

/** Wide screens let the network run off the right edge; tall ones centre it above the wordmark. */
const frame = (w: number, h: number): Framing => (w / h > 0.8 ? { x: w * 0.7, y: h * 0.415, r: Math.max(w * 0.462, h * 0.62) } : { x: w * 0.68, y: h * 0.405, r: Math.min(h * 0.265, w * 0.72) });

export function Hero() {
  const router=useRouter();
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  async function begin(){
    setBusy(true);setError(false);
    try{
      const [{newSession},{getStore}]=await Promise.all([import("@/features/simulation/session"),import("@/lib/storage")]);
      const {session,root}=newSession({scenarioId:"scope",language:"en-IN",characterId:"farah",mode:"practice",difficulty:"firm",voice:"stable",source:"fixture"});
      await (await getStore()).createSession(session,root);
      router.push("/simulation/"+session.id);
    }catch{setError(true);setBusy(false)}
  }
  return (
    <section className={s.hero}>
      <EndlessNetwork className={s.art} tagClassName={s.tag} tags={TAGS} frame={frame} start={START} />
      <p className={s.line}><span>One conversation.<br/>Many possibilities.</span></p>
      <div className={s.foot}>
        <h1 className={s.word}>Ananta</h1>
        <div className={s.act}>{error&&<p role="alert">Allow browser storage to start.</p>}
          <p className={s.caption}>What did I just promise?</p>
          <button type="button" className={s.go} onClick={begin} disabled={busy}>{busy?"Opening…":"Try a client call →"}</button>
          <Link className={s.more} href="/prepare">Prepare your own conversation</Link></div>
      </div>
    </section>
  );
}
