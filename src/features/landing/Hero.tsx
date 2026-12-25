"use client";
import Link from "next/link";
import { EndlessNetwork } from "@/features/network/EndlessNetwork";
import s from "./Hero.module.css";

const TAGS = [{ word: "", text: "“How does ₹9 lakh sound?”" }, { word: "0", text: "“Could we look at 10.5?”" }, { word: "1", text: "“Can I have a day?”" }, { word: "2", text: "“I accept.”" }];

/** Wide screens place the disc to the right and let it run off the page; tall ones centre it above the wordmark. */
const centre = (w: number, h: number) => (w / h > 0.95 ? { x: w * 0.72, y: h * 0.46, r: Math.max(h * 0.64, w * 0.36), turn: Math.PI / 3 } : { x: w * 0.5, y: h * 0.46, r: Math.min(w * 0.62, h * 0.32), turn: Math.PI / 2 });

export function Hero() {
  return (
    <section className={s.hero}>
      <EndlessNetwork className={s.art} tagClassName={s.tag} tags={TAGS} centre={centre} />
      <p className={s.line}>Experience the conversation before it happens.</p>
      <div className={s.foot}>
        <h1 className={s.word}>Ananta</h1>
        <Link href="/scenarios" className={s.go}>Start a conversation</Link>
      </div>
    </section>
  );
}
