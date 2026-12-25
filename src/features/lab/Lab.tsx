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
import p from "@/components/page.module.css";
import s from "./Lab.module.css";

const TABS = [["compare", "Compare"], ["listen", "Blind test"], ["results", "Results"]] as const;
export type Voices = Capabilities["voices"];

export function Lab() {
  const wanted = useSearchParams().get("tab"), tab = TABS.find(([id]) => id === wanted)?.[0] ?? "compare";
  const access = useAccess(), source: Source = access.active ? "live" : "fixture";
  const [loaded, setVoices] = useState<{ source: Source; voices: Voices } | null>(null), voices = loaded?.source === source ? loaded.voices : null;
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [a, setA] = useState<Condition>({ voice: "stable", speaker: "one", delivery: "neutral", settings: {} });
  const [b, setB] = useState<Condition>({ voice: "stable", speaker: "two", delivery: "neutral", settings: {} });

  useEffect(() => {
    let live = true;
    askCapabilities({ source }).then((c) => { if (live) { setVoices(c); setError(null); } }, (e) => { if (live) setError(e instanceof CallError ? e.message : "The voices didn't load."); });
    return () => { live = false; };
  }, [attempt, source]);
  useEffect(() => () => player.stop(), [tab]);

  // A recording has no controls, so settings chosen for live voices are left behind.
  const now = (c: Condition): Condition => (source === "live" ? c : { ...c, settings: {} });

  return (
    <main id="main" tabIndex={-1} className={p.page}>
      <div className={s.head}>
        <div><h1 className={p.title}>Voice Lab</h1><p className={p.lead}>Same words, two voices, one difference at a time.</p></div>
        <div className={s.state}>
          {source === "live" ? <p><SourceLabel source="live">Live voices</SourceLabel> Each clip is made by a Sarvam model and uses credits. Playing it again is free.</p>
            : <p><SourceLabel source="recorded">Prerecorded voices</SourceLabel> Real speech, made earlier with Sarvam&apos;s Bulbul. The latest checkpoint of Sarvam&apos;s TTS model isn&apos;t open yet, so it has no sound here.</p>}
          {source === "live" ? <LiveAccess access={access} /> : access.available && <details><summary>Use live voices</summary><LiveAccess access={access} /></details>}
        </div>
      </div>
      <nav className={s.tabs} aria-label="Voice Lab">
        {TABS.map(([id, label]) => <Link key={id} href={id === "compare" ? "/lab" : `/lab?tab=${id}`} scroll={false} aria-current={tab === id ? "page" : undefined}>{label}</Link>)}
      </nav>
      {error && <Notice tone="error" action={<Button kind="secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}>{error}</Notice>}
      {tab === "results" ? <Results voices={voices} /> : !voices ? !error && <p className="quiet" aria-busy="true">Loading voices</p>
        : tab === "compare" ? <Bench key={source} source={source} voices={voices} a={now(a)} b={now(b)} setA={setA} setB={setB} />
        : <TestSetup source={source} voices={voices} a={now(a)} b={now(b)} />}
    </main>
  );
}
