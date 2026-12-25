"use client";
import Link from "next/link";
import { useState } from "react";
import { ButtonLink, Confirm, Notice, SourceLabel, TextButton } from "@/components/ui";
import p from "@/components/page.module.css";
import { languageName } from "@/features/languages/registry";
import { characterOf, SCENARIOS } from "@/features/scenarios/data";
import { NO_STORAGE, useEarlier, when, type Earlier } from "./useEarlier";
import s from "./Sessions.module.css";

const VIEWS = [["all", "All"], ["open", "In progress"], ["done", "Finished"]] as const;

export function Sessions() {
  const { rows, blocked, remove } = useEarlier(), [view, setView] = useState<(typeof VIEWS)[number][0]>("all"), [removing, setRemoving] = useState<Earlier | null>(null);
  const shown = rows?.filter((r) => view === "all" || (view === "open") === r.open);
  return (
    <main id="main" tabIndex={-1} className={p.page}>
      <h1 className={p.title}>Your sessions</h1>
      <p className={p.lead}>Every conversation you practise is saved here, in this browser and nowhere else.</p>
      {blocked && <Notice tone="error">{NO_STORAGE}</Notice>}
      {!!rows?.length && <div className={s.views} role="group" aria-label="Show">{VIEWS.map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label} <span className="data">{rows.filter((r) => id === "all" || (id === "open") === r.open).length}</span></button>)}</div>}
      {!shown ? <p className={s.empty}>Looking in this browser</p> : !rows?.length ? <div className={s.empty}><p>Conversations you practise will appear here.</p><ButtonLink href="/scenarios">Find a conversation</ButtonLink></div> : !shown.length ? <p className={s.empty}>None of these yet.</p> : (
        <ul className={s.list}>
          {shown.map((r) => (
            <li key={r.session.id}>
              <div className={s.what}>
                <h2><Link href={`/simulation/${r.session.id}`}>{SCENARIOS[r.session.scenarioId].title}</Link></h2>
                <p>{characterOf(r.session.scenarioId, r.session.characterId).name}, in {languageName(r.session.language)}</p>
              </div>
              <div className={s.line}><p>{r.line}</p><p className="data"><time dateTime={r.session.updatedAt}>{when(r.session.updatedAt)}</time> <SourceLabel source={r.session.source === "live" ? "live" : "fixture"} /></p></div>
              <div className={s.actions}>
                <Link href={`/simulation/${r.session.id}`}>{r.open ? "Continue" : "Open"}</Link>
                {r.turns > 0 && <Link href={`/review/${r.session.id}`}>Review</Link>}
                <TextButton onClick={() => setRemoving(r)} aria-label={`Delete ${SCENARIOS[r.session.scenarioId].title}, ${when(r.session.updatedAt)}`}>Delete</TextButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!removing} title="Delete this conversation?" confirm="Delete conversation" onConfirm={() => { if (removing) void remove(removing.session.id); setRemoving(null); }} onClose={() => setRemoving(null)}>
        <p>Every turn, branch and audio clip in it will be removed from this browser. There is no other copy.</p>
      </Confirm>
    </main>
  );
}
