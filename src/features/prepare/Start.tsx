"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Confirm, Notice } from "@/components/ui";
import { htmlLang } from "@/features/languages/registry";
import { NO_STORAGE } from "@/features/sessions/useEarlier";
import { getStore } from "@/lib/storage";
import { Situation, type Preparation, type Topic } from "@/schemas/prepare";
import { comingUp, titleOf, whoAndWhen } from "./card";
import { EXAMPLES, situationOf } from "./examples";
import { LiveBar, useLiveMode } from "./LiveBar";
import { onEnter, Text, TheySpeak } from "./parts";
import { addTopic, readyCount, start, ticked } from "./preparation";
import { refuse } from "./refuse";
import { waitingForLines } from "./usePreparation";
import look from "./look.module.css";
import s from "./Start.module.css";

const EMPTY = { who: "", want: "", dread: "", language: "en-IN" as Situation["language"], example: null as (typeof EXAMPLES)[number]["id"] | null };
type Form = typeof EMPTY;
const DRAFT = "ananta.prepare";
const ASK = [
  { id: "who", label: "Who will you talk to?", hint: "My manager", max: 80, need: "A role is enough, such as “my manager”." },
  { id: "want", label: "What do you want from it?", hint: "The raise we agreed on in April", max: 200, need: "One sentence is enough." },
  { id: "dread", label: "What do you hope they won't say?", hint: "Write it the way they would say it", max: 200, need: null },
] as const;
type Field = (typeof ASK)[number]["id"];
const focus = (id: Field) => document.getElementById(id)?.focus();

export function Start() {
  const router = useRouter(), [form, setForm] = useState<Form>(EMPTY), [wrong, setWrong] = useState<Partial<Record<Field, string>>>({}), [no, setNo] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const live = useLiveMode(), heading = useRef<HTMLHeadingElement>(null);
  const [saved, setSaved] = useState<Preparation[]>([]), [removing, setRemoving] = useState<Preparation | null>(null);

  useEffect(() => {
    // Half-written answers stay in this tab, and go when it is closed.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first render can't know what this tab holds
    try { const kept = sessionStorage.getItem(DRAFT); if (kept) setForm({ ...EMPTY, ...(JSON.parse(kept) as Form) }); } catch { /* nothing kept */ }
    void getStore().then((x) => x.listPreparations()).then((all) => setSaved(comingUp(all)), () => setNo(NO_STORAGE));
  }, []);
  const edit = (change: Partial<Form>) => setForm((f) => { const next = { ...f, ...change }; try { sessionStorage.setItem(DRAFT, JSON.stringify(next)); } catch { /* it is only a convenience */ } return next; });

  const go = async () => {
    if (busy) return;
    const base = form.example ? situationOf(form.example, form.language) : { enough: null, facts: [], date: null, topic: "other" as Topic };
    const read = Situation.safeParse({ ...base, who: form.who, want: form.want, dread: form.dread.trim() || null, language: form.language });
    if (!read.success) {
      const bad = new Set(read.error.issues.map((i) => i.path[0])), first = ASK.find((a) => bad.has(a.id));
      setWrong(Object.fromEntries(ASK.filter((a) => bad.has(a.id)).map((a) => [a.id, a.need ?? "Please write it without symbols."]))); if (first) focus(first.id);
      return;
    }
    const stop = refuse(read.data); if (stop) return setNo(stop.message);
    setBusy(true);
    try {
      const made = start(read.data, form.example), p = form.example ? addTopic(made, form.example) : made;
      await (await getStore()).savePreparation(p);
      try { sessionStorage.removeItem(DRAFT); } catch { /* nothing kept */ }
      if (live.on) waitingForLines.add(p.id);
      router.push(`/prepare/${p.id}`);
    } catch { setNo(NO_STORAGE); setBusy(false); }
  };
  const remove = async () => {
    const p = removing; setRemoving(null); if (!p) return;
    try { await (await getStore()).deletePreparation(p.id); setSaved((x) => x.filter((y) => y.id !== p.id)); requestAnimationFrame(() => heading.current?.focus()); } catch { setNo("It couldn't be deleted. Try again."); }
  };
  const next: Record<Field, () => void> = { who: () => focus("want"), want: () => focus("dread"), dread: () => void go() };

  return (
    <main id="main" tabIndex={-1} className={look.look}><LiveBar live={live} /><div className={look.page}><div className={s.start}>
      <div>
        <h1 ref={heading} tabIndex={-1}>Get ready for a hard conversation</h1>
        <p className={s.lead}>Hear what they might say. Find your answer. Take it with you on one page.</p>
        {saved.length > 0 && <section className={s.coming} aria-labelledby="coming"><h2 id="coming">Coming up</h2><ul>{saved.map((p) => <li key={p.id}>
          <ContinueLink p={p} /><Text aria-label={`Delete: ${titleOf(p)}`} onClick={() => setRemoving(p)}>Delete</Text></li>)}</ul></section>}
        <form onSubmit={(e) => { e.preventDefault(); void go(); }}>
          {ASK.map((a) => <div key={a.id} className={s.ask}>
            <label htmlFor={a.id}>{a.label}</label>
            <textarea id={a.id} className={look.field} rows={1} maxLength={a.max} value={form[a.id]} placeholder={a.hint} lang={a.id === "dread" ? htmlLang(form.language) : undefined} aria-invalid={!!wrong[a.id] || undefined} aria-describedby={wrong[a.id] ? `${a.id}-w` : undefined}
              onChange={(e) => { edit({ [a.id]: e.target.value }); setWrong((w) => ({ ...w, [a.id]: undefined })); setNo(null); }} onKeyDown={onEnter(next[a.id])} />
            {wrong[a.id] && <p className={look.wrong} id={`${a.id}-w`}>{wrong[a.id]}</p>}
          </div>)}
          <div className={s.line}><span className={look.label} aria-hidden="true">They speak</span><TheySpeak value={form.language} onChange={(language) => edit({ language })} live={live.on} /></div>
          {no && <div className={s.refused}><Notice tone="error">{no}</Notice></div>}
          <div className={`${s.line} ${s.send}`}><Button type="submit" disabled={busy}>Find the hard moments</Button><p className={look.small}>A role is enough. You don&apos;t need names. {live.on ? "It is saved in this browser, and it goes to Sarvam AI to find lines." : "It is saved in this browser, and no AI model reads it."}</p></div>
        </form>
      </div>
      <aside><h2>Or start from an example</h2><p className={look.small}>It fills in the form.</p>
        {EXAMPLES.map((e) => <button key={e.id} type="button" className={s.example} onClick={() => { edit({ who: e.who, want: e.want, dread: "", example: e.id }); setWrong({}); setNo(null); focus("who"); }}><b>{e.title}</b><span>{e.note}</span></button>)}
      </aside>
    </div></div>
    <Confirm open={!!removing} title="Delete this preparation?" confirm="Delete preparation" onConfirm={() => void remove()} onClose={() => setRemoving(null)}><p>Its answers, sounds and card go too. This can&apos;t be undone.</p></Confirm>
    </main>
  );
}

function ContinueLink({ p }: { p: Preparation }) {
  const all = ticked(p).length, title = titleOf(p);
  return <Link href={`/prepare/${p.id}${all ? "/rehearse" : ""}`}><u>Continue</u><span><b>{title}</b>{whoAndWhen(p)}. <i>{all ? `${readyCount(p)} of ${all} ready` : "No lines yet"}</i></span></Link>;
}
