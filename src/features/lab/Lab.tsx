"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Notice, SourceLabel } from "@/components/ui";
import { askCapabilities, CallError } from "@/lib/api";
import { LiveAccess } from "@/features/live/LiveAccess";
import { useAccess } from "@/features/live/useAccess";
import { player } from "@/lib/player";
import type { Capabilities, Condition, Source } from "@/schemas";
import { Bench } from "./Bench";
import { Results } from "./Results";
import { TestSetup } from "./TestSetup";
import s from "./Lab.module.css";

const TABS = [["compare", "Compare"], ["listen", "Listen blind"], ["results", "Results"]] as const;
export type Voices = Capabilities["voices"];

export function Lab() {
  const wanted = useSearchParams().get("tab"), tab = TABS.find(([id]) => id === wanted)?.[0] ?? "compare";
  const access = useAccess(), source: Source = access.active ? "live" : "fixture";
  const [loaded, setVoices] = useState<{ source: Source; voices: Voices } | null>(null), voices = loaded?.source === source ? loaded.voices : null;
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [a, setA] = useState<Condition>({ voice: "stable", speaker: "one", delivery: "neutral", settings: {} });
  const [b, setB] = useState<Condition>({ voice: "latest", speaker: "one", delivery: "neutral", settings: {} });

  useEffect(() => {
    let live = true;
    askCapabilities({ source }).then((c) => { if (live) { setVoices(c); setError(null); } }, (e) => { if (live) setError(e instanceof CallError ? e.message : "The voices didn't load."); });
    return () => { live = false; };
  }, [attempt, source]);
  useEffect(() => () => player.stop(), [tab]);

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <div className={s.head}>
        <h1>Voice Lab</h1>
        <p>Same words, two voices, one difference at a time.</p>
      </div>
      <nav className={s.tabs} aria-label="Voice Lab">
        {TABS.map(([id, label]) => <Link key={id} href={id === "compare" ? "/lab" : `/lab?tab=${id}`} scroll={false} aria-current={tab === id ? "page" : undefined}>{label}</Link>)}
      </nav>
      {source === "live" ? <p className={s.fixture}><SourceLabel source="live">Live voices</SourceLabel> Each clip is made by a Sarvam model and uses credits. Playing it again is free.</p>
        : <p className={s.fixture}><SourceLabel>Fixture tones</SourceLabel> You are hearing generated tones, not Sarvam&apos;s voices. They let you try every step. Nothing here says how a real voice sounds.</p>}
      <div className={s.access}><LiveAccess access={access} /></div>
      {error && <Notice tone="error" action={<Button kind="secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}>{error}</Notice>}
      {tab === "results" ? <Results voices={voices} /> : !voices ? !error && <p className="quiet" aria-busy="true">Loading voices</p>
        : tab === "compare" ? <Bench key={source} source={source} voices={voices} a={a} b={b} setA={setA} setB={setB} />
        : <TestSetup source={source} voices={voices} a={a} b={b} />}
    </main>
  );
}
