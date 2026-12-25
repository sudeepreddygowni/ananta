"use client";
import Link from "next/link";
import { EndlessNetwork, type Framing, type Tag } from "@/features/network/EndlessNetwork";
import { multiply, rotation, translation } from "@/features/network/hyperbolic";
import { MotionSwitch } from "./MotionSwitch";
import s from "./Hero.module.css";

const TAGS: Tag[] = [{ route: [], text: "“How does ₹9 lakh sound?”" }, { route: [0], text: "“Could we look at 10.5?”" }, { route: [1], text: "“Can I have a day?”" }, { route: [5], text: "“I accept.”" }];
const START = multiply(translation([-0.14, -0.16]), rotation(0.03));

/** Wide screens let the network run off the right edge; tall ones centre it above the wordmark. */
const frame = (w: number, h: number): Framing => (w / h > 0.8 ? { x: w * 0.7, y: h * 0.415, r: Math.max(w * 0.462, h * 0.62) } : { x: w * 0.68, y: h * 0.475, r: Math.min(h * 0.325, w * 0.76) });

export function Hero() {
  return (
    <section className={s.hero}>
      <EndlessNetwork className={s.art} tagClassName={s.tag} tags={TAGS} frame={frame} start={START} />
      <p className={s.line}><span>Experience the conversation before it&nbsp;happens.</span></p>
      <div className={s.foot}>
        <h1 className={s.word}>Ananta</h1>
        <div className={s.act}><MotionSwitch className={s.still} /><Link href="/scenarios" className={s.go}>Start a conversation</Link></div>
      </div>
    </section>
  );
}
