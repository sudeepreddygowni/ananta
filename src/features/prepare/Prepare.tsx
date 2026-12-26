"use client";
import { useState } from "react";
import { FineIcon } from "@/components/icons";
import { Button, ButtonLink, Notice, SourceLabel } from "@/components/ui";
import { htmlLang, languageName } from "@/features/languages/registry";
import type { HardLine, Preparation, Situation } from "@/schemas/prepare";
import { commonIn, HEADINGS, KIND } from "./common";
import { Add, Editable, onEnter, Pill, Text, TheySpeak } from "./parts";
import { addLine, addTopic, inLanguage, MAX_LINES, MAX_TICKED, reword, same, tick, ticked, withoutLine } from "./preparation";
import { refuse } from "./refuse";
import { usePreparation } from "./usePreparation";
import look from "./look.module.css";
import s from "./Prepare.module.css";

const MAX_FACTS = 5, PLAIN = "Please write it in a few plain words.";

export function Prepare() {
  const { p, change, live, suggest, finding, noLines } = usePreparation(), suggested = p.lines.some((l) => l.from === "suggested"), { situation: at } = p, n = ticked(p).length, common = p.lines.some((l) => l.from === "common"), topic = HEADINGS.find((h) => h.id === at.topic);
  const [picking, setPicking] = useState(false), choosing = picking || (!common && !topic && (!live.on || (!!noLines && !suggested)));
  /** Checks what somebody wrote before it is kept. Returns what is wrong, or null. */
  const keep = (words: Partial<Situation>, f: (q: Preparation) => Preparation) => refuse({ ...at, ...words })?.message ?? (change(f) ? null : PLAIN);
  const situation = (words: Partial<Situation>) => keep(words, (q) => ({ ...q, situation: { ...q.situation, ...words } }));

  return (
    <div className={`${look.page} ${look.enter}`}><div className={s.two}>
      <section aria-labelledby="sit"><h2 id="sit" className={s.sit}>What&apos;s going on</h2>
        <div className={s.block}><Editable label="What you want" value={at.want} hint="What should be different afterwards?" max={200} onSave={(want) => situation({ want })} /></div>
        <div className={s.block}><Editable label="What would be enough for now" value={at.enough ?? ""} hint="If you can't get everything, what would still be good?" max={200} onSave={(t) => situation({ enough: t.trim() || null })} /></div>
        <div className={s.block}><Editable label="Who you'll talk to" value={at.who} hint="A role is enough." max={80} onSave={(who) => situation({ who })}>
          <div className={s.day}><label className={look.label} htmlFor="day">On</label><input id="day" type="date" className={look.field} value={at.date ?? ""} onChange={(e) => { const date = e.target.value || null; change((q) => ({ ...q, situation: { ...q.situation, date } })); }} /></div></Editable></div>
        <div className={s.block}><p className={look.label}>Facts on your side</p>
          {at.facts.length ? <ul className={s.facts}>{at.facts.map((f) => <li key={f}><span>{f}</span><button type="button" aria-label={`Remove: ${f}`} onClick={() => situation({ facts: at.facts.filter((x) => x !== f) })}><FineIcon name="close" size={14} /></button></li>)}</ul> : <p className="quiet">True things you could point to.</p>}
          {at.facts.length < MAX_FACTS && <Add label="Another fact" hint="Something true" max={160} onAdd={(t) => (at.facts.some((f) => same(f, t)) ? "That one is already there." : situation({ facts: [...at.facts, t] }))} />}
        </div>
      </section>
      <section aria-labelledby="hard" className={s.lines}>
        <div className={s.head}><h2 id="hard">They might say</h2><TheySpeak value={at.language} onChange={(l) => change((q) => inLanguage(q, l))} live={live.on} /></div>
        <p className={`${look.small} ${s.about}`}>Pick up to five to rehearse. These are guesses to practise with, not predictions.</p>
        {live.on && <div className={s.suggest}>
          {finding ? <p role="status">Thinking of lines for your situation. It can take half a minute.</p> : <Pill onClick={() => void suggest()}>{suggested ? "Suggest others" : "Suggest lines for me"}</Pill>}
          {noLines && <Notice tone="error">{noLines}</Notice>}</div>}
        {suggested && <p className={`${look.small} ${s.model}`}><SourceLabel source="live">Suggested</SourceLabel> Lines with this mark were written by a Sarvam model from what you told us. No person has checked them.</p>}
        {choosing ? <div className={s.topics} role="group" aria-labelledby="closest"><p id="closest" className={look.label}>Which is closest to yours?</p><div>
          {HEADINGS.map((h) => <Pill key={h.id} aria-pressed={at.topic === h.id} onClick={() => { change((q) => addTopic(q, h.id)); setPicking(false); }}>{h.label}</Pill>)}</div></div>
          : !common && !topic ? <Text onClick={() => setPicking(true)}>Add common lines</Text> : <div className={`${look.small} ${s.topic}`}>{commonIn(at.topic, at.language) ? <span>Common lines for “{topic?.label}”, written by hand</span> : <span>Nobody has written common lines for this in {languageName(at.language)} yet. Add your own below.</span>}<Text onClick={() => setPicking(true)}>Change</Text></div>}
        {p.lines.length > 0 && <ul className={s.moments}>{p.lines.map((l) => <Moment key={l.id} l={l} full={n >= MAX_TICKED} />)}</ul>}
        {n >= MAX_TICKED && <p className={`${look.small} ${s.most}`} role="status">Five is the most. Untick one to swap it.</p>}
        {p.lines.length < MAX_LINES && <Add label="Another line they might say" hint="Add a line in their words" max={200} onAdd={(t) => (p.lines.some((l) => same(l.text, t)) ? "That line is already there." : keep({ dread: t }, (q) => addLine(q, t, "you")))} />}
        <div className={s.foot}>{n ? <ButtonLink href={`/prepare/${p.id}/rehearse`}>{n === 1 ? "Rehearse this line" : `Rehearse these ${n}`}</ButtonLink> : <Button disabled>Pick at least one</Button>}
          <p className={look.small}>One at a time: hear or read the line, answer it, and try again until you like your answer.</p></div>
      </section>
    </div></div>
  );
}

function Moment({ l, full }: { l: HardLine; full: boolean }) {
  const { p, change } = usePreparation(), [draft, setDraft] = useState<string | null>(null), [wrong, setWrong] = useState<string | null>(null), id = `l-${l.id}`, lang = htmlLang(p.situation.language), own = l.from === "you";
  const done = () => {
    if (draft === null) return; const text = draft.trim();
    const no = !text ? PLAIN : p.lines.some((x) => x.id !== l.id && same(x.text, text)) ? "That line is already there." : (refuse({ ...p.situation, dread: text })?.message ?? (change((q) => reword(q, l.id, text)) ? null : PLAIN));
    setWrong(no); if (!no) setDraft(null);
  };
  if (draft !== null) return <li className={s.moment}><span /><div><textarea className={look.field} autoFocus rows={1} maxLength={200} value={draft} lang={lang} aria-label="Their words" aria-invalid={!!wrong || undefined} onChange={(e) => { setDraft(e.target.value); setWrong(null); }} onKeyDown={onEnter(done)} onBlur={done} />{wrong && <p className={look.wrong} role="alert">{wrong}</p>}</div><Text onClick={done}>Done</Text></li>;
  return (
    <li className={s.moment}>
      <input type="checkbox" id={id} checked={l.on} disabled={!l.on && full} onChange={(e) => { const on = e.target.checked; change((q) => tick(q, l.id, on)); }} />
      <label htmlFor={id} lang={lang}>{l.text}</label>
      <span className={s.kind}>{l.kind ? KIND[l.kind] : own ? "Yours" : ""}</span>
      {l.from === "suggested" && <span className={s.gloss}>Suggested</span>}
      {l.means && <span className={s.gloss}>{l.means}</span>}
      {/* Answers belong to the words they were said to, so a line that has some keeps its words. */}
      {own && !l.answers.length && <span className={s.gloss}><Text onClick={() => setDraft(l.text)}>Change the words</Text><Text aria-label={`Remove: ${l.text}`} onClick={() => change((q) => withoutLine(q, l.id))}>Remove</Text></span>}
    </li>
  );
}
