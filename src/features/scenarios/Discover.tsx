"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { SourceLabel } from "@/components/marks";
import p from "@/components/page.module.css";
import { LANGUAGE_CODES, languageName, sampledIn } from "@/features/languages/registry";
import { useAccess } from "@/features/live/useAccess";
import { useEarlier, when } from "@/features/sessions/useEarlier";
import type { ScenarioId } from "@/schemas";
import { CATALOGUE, characterOf, SCENARIOS } from "./data";
import { RULES } from "./rules";
import s from "./Discover.module.css";

const ORDER = CATALOGUE.flatMap((c) => c.scenarios.map((x) => x.id));
const number = (id: ScenarioId) => String(ORDER.indexOf(id) + 1).padStart(2, "0");
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

function Preview({ id, live }: { id: ScenarioId; live: boolean }) {
  const x = SCENARIOS[id], samples = sampledIn(id);
  return (
    <aside className={s.preview} aria-label="Selected conversation" key={id}>
      <p className="data">{number(id)}</p>
      <h2>{x.title}</h2>
      <p className={s.setting}>{x.setting}</p>
      <dl>
        <div><dt>Your goal</dt><dd>{x.goal}</dd></div>
        <div><dt>You&apos;ll talk to</dt><dd>{x.characters.map((c) => <span key={c.id}>{c.name}<small>{c.role}</small></span>)}</dd></div>
        <div><dt>Length</dt><dd>Up to {RULES[id].maxTurns} turns, {RULES[id].topics.length} things to cover</dd></div>
        <div><dt>Languages</dt><dd>{live ? `All ${LANGUAGE_CODES.length} are open to you now.` : `Sample in ${list(samples.map((l) => (l === "hi-en" ? "mixed Hindi and English" : languageName(l))))}. ${LANGUAGE_CODES.length} with a live model.`}</dd></div>
      </dl>
      <Link href={`/scenarios/${id}`} className={s.open}>Set up this conversation <Icon name="arrow" /></Link>
    </aside>
  );
}

export function Discover() {
  const [shown, setShown] = useState<ScenarioId>("interview"), { active } = useAccess(), { rows } = useEarlier(), last = rows?.find((r) => r.open && r.turns > 0);
  return (
    <main id="main" tabIndex={-1} className={p.page}>
      <div className={s.head}>
        <div><h1 className={p.title}>What would you like to practise?</h1><p className={p.lead}>Prepare for the conversations that matter. Someone answers back, and you can go back and try again.</p></div>
        <p className={s.mode}>{active ? <SourceLabel source="live">Live</SourceLabel> : <SourceLabel>Sample</SourceLabel>} {active ? "Real models answer you." : "They follow fixed rules, with real recorded voices."}</p>
      </div>
      {last && (
        <Link href={`/simulation/${last.session.id}`} className={s.resume}>
          <span className={s.resumeName}>Carry on: {SCENARIOS[last.session.scenarioId].title} with {characterOf(last.session.scenarioId, last.session.characterId).name}</span>
          <span className={s.resumeLine}>{last.line}</span><time className="data" dateTime={last.session.updatedAt}>{when(last.session.updatedAt)}</time><Icon name="arrow" />
        </Link>
      )}
      <Link href="/prepare" className={s.resume}><span className={s.resumeName}>Have a conversation coming up?</span><span className={s.resumeLine}>Prepare for the hard part.</span><span /><Icon name="arrow" /></Link>
      <div className={s.split}>
        <div>
          {CATALOGUE.map((c) => (
            <section key={c.id} className={s.category} aria-labelledby={`c-${c.id}`}>
              <h2 id={`c-${c.id}`}><Icon name={c.id} size={24} /><span>{c.label}</span></h2>
              <ul>
                {c.scenarios.map((x) => (
                  <li key={x.id}>
                    <Link href={`/scenarios/${x.id}`} className={s.item} data-on={shown === x.id || undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse") setShown(x.id); }} onFocus={() => setShown(x.id)}>
                      <span className="data" aria-hidden="true">{number(x.id)}</span>
                      <span className={s.words}><strong>{x.title}</strong><span>{x.summary}</span></span>
                      <Icon name="arrow" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Preview id={shown} live={active} />
      </div>
    </main>
  );
}
