"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { HorizonMark } from "@/components/Logo";
import { Button } from "@/components/ui";
import { htmlLang, writtenIn } from "@/features/languages/registry";
import type { Preparation } from "@/schemas/prepare";
import { asText, buildCard, whoAndWhen } from "./card";
import { Pill, Text } from "./parts";
import { usePreparation } from "./usePreparation";
import look from "./look.module.css";
import s from "./CardSheet.module.css";

type Key = keyof Preparation["card"];

export function CardSheet() {
  const { p } = usePreparation(), c = buildCard(p), lang = htmlLang(p.situation.language), of = (text: string) => (writtenIn(text, "en-IN") ? "en" : lang);
  const [said, setSaid] = useState<"" | "copied" | "refused">(""), box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => { try { await navigator.clipboard.writeText(asText(p)); setSaid("copied"); } catch { setSaid("refused"); requestAnimationFrame(() => { box.current?.focus(); box.current?.select(); }); } };
  return (
    <div className={`${look.page} ${look.enter}`}><div className={s.cardpage}>
      <article className={s.sheet} aria-label="Your card">
        <header><div><h2>{c.title}</h2><p>{whoAndWhen(p)}</p></div><HorizonMark /></header>
        <section className={s.part}><h3>I want</h3><p className={s.big}>{c.want}</p></section>
        {c.enough && <section className={s.part}><h3>Enough for now</h3><p>{c.enough}</p></section>}
        <Own of="opening" label="I'll start with" text={c.opening} hint="Your first sentence is worth deciding now." big />
        {c.facts.length > 0 && <section className={s.part}><h3>What&apos;s true</h3><ul>{c.facts.map((f) => <li key={f}>{f}</li>)}</ul></section>}
        {c.pairs.length > 0 && <section className={`${s.part} ${s.if}`}><h3>If they say this, I&apos;ll say that</h3><dl>{c.pairs.map((x, i) => { const to = `/prepare/${p.id}/rehearse?line=${x.lineId}`; return <div key={x.lineId}><dt lang={of(x.say)}>{x.say}</dt><dd>{x.answer ? <><span lang={of(x.answer)}>{x.answer}</span><div className={`${s.meta} ${s.noprint}`}><span>Your answer {x.nth}{x.fromTalk && ", from the whole conversation"}</span><Link href={to} className={look.text} aria-label={`Answer again: line ${i + 1}`}>Answer again</Link></div></>
          : <span className={s.noprint}><span className="quiet">{p.lines.find((l) => l.id === x.lineId)?.answers.length ? "No answer picked yet." : "Not answered yet."}</span> <Link href={to} className={look.text} aria-label={`Rehearse it: line ${i + 1}`}>Rehearse it</Link></span>}</dd></div>; })}</dl></section>}
        <Own of="leaveWith" label="Before I leave" text={c.leaveWith.text} ours={c.leaveWith.ours} />
        <Own of="stuck" label="If I get stuck" text={c.stuck.text} ours={c.stuck.ours} />
      </article>
      <div className={s.tools}><Button onClick={() => print()}>Print</Button><Pill onClick={() => void copy()}>Copy as text</Pill>
        <p className={look.small} role="status">{said === "copied" ? "Copied." : said === "refused" ? "Your browser didn't allow copying. The text is selected here, so you can copy it yourself." : ""}</p>
        {said === "refused" && <textarea ref={box} className={look.field} readOnly rows={8} value={asText(p)} aria-label="Your card as text" />}
        <p className={look.small}>Only your words, and two suggestions of ours until you change them. No model wrote this page.</p></div>
    </div></div>
  );
}

function Own({ of: key, label, text, hint, ours, big }: { of: Key; label: string; text: string; hint?: string; ours?: boolean; big?: boolean }) {
  const { change } = usePreparation(), [draft, setDraft] = useState<string | null>(null), max = key === "opening" ? 600 : 300;
  const done = () => { if (draft === null) return; const v = draft.trim(); change((q) => ({ ...q, card: { ...q.card, [key]: ours && v === text ? "" : v } })); setDraft(null); };
  return (
    <section className={`${s.part} ${!text ? s.noprint : ""}`}><h3>{label}</h3><div>{draft !== null
      ? <><textarea className={look.field} autoFocus rows={2} maxLength={max} value={draft} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={done} /><div className={s.meta}><Text onClick={done}>Done</Text></div></>
      : <>{text ? <p className={big ? s.big : undefined}>{text}</p> : <p className="quiet">{hint}</p>}<div className={`${s.meta} ${s.noprint}`}>{ours && <span>Our suggestion</span>}<Text aria-label={`${text ? "Edit" : "Write it"}: ${label}`} onClick={() => setDraft(text)}>{text ? "Edit" : "Write it"}</Text></div></>}</div></section>
  );
}
