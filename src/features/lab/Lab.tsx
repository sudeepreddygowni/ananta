"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { useAccess } from "@/features/live/useAccess";
import { LANGUAGES } from "@/features/scenarios/data";
import { askCapabilities, CallError } from "@/lib/api";
import { player } from "@/lib/player";
import type { Condition, Source } from "@/schemas";
import { BlindSetup } from "./BlindSetup";
import { Compare } from "./Compare";
import type { Voices } from "./describe";
import { Settings } from "./Panel";
import { Results } from "./Results";
import { FIRST, type Line } from "./ScriptEditor";
import { sectionOf } from "./sections";
import { Studio } from "./Studio";
import { Workspace } from "./Workspace";

const start = (speaker: "one" | "two"): Condition => ({ voice: "stable", speaker, delivery: "neutral", settings: {} });

export function Lab() {
  const here = sectionOf("/lab", useSearchParams().get("tab"))!, tab = here.tab ?? "studio";
  const access = useAccess(), source: Source = access.active ? "live" : "fixture";
  const [loaded, setVoices] = useState<{ source: Source; voices: Voices } | null>(null), voices = loaded?.source === source ? loaded.voices : null;
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** The sound on the screen, for the portraits in the settings. */
  const [sounds, setSounds] = useState<(ArrayBuffer | null)[]>([]);
  const [saved, setLine] = useState<Line>(FIRST);
  const [one, setOne] = useState<Condition>(start("one")), [a, setA] = useState<Condition>(start("one")), [b, setB] = useState<Condition>(start("two"));

  useEffect(() => {
    let live = true;
    askCapabilities({ source }).then((c) => { if (live) { setVoices(c); setError(null); } }, (e) => { if (live) setError(e instanceof CallError ? e.message : "The voices didn't load."); });
    return () => { live = false; };
  }, [attempt, source]);
  useEffect(() => () => player.stop(), [tab]);

  // A recording has no controls, so settings chosen for live voices are left behind. So is a language only live voices speak.
  const now = (c: Condition): Condition => (source === "live" ? c : { ...c, settings: {} });
  const line = source === "live" || LANGUAGES.some((l) => l.id === saved.language) ? saved : FIRST;

  const sides = tab === "studio" ? [{ value: now(one), set: setOne }] : [{ name: "A", value: now(a), set: setA }, { name: "B", value: now(b), set: setB }];
  const settings = tab !== "studio" && tab !== "compare" ? undefined : voices ? <Settings key={tab} voices={voices} sides={sides} language={line.language} access={access} sounds={sounds} /> : <p aria-busy="true">Loading voices</p>;
  return (
    <Workspace title={here.label} here={here.href} settings={settings}>
      {error && <Notice tone="error" action={<Button kind="secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}>{error}</Notice>}
      {tab === "results" ? <Results voices={voices} /> : !voices ? !error && <p className="quiet" aria-busy="true">Loading voices</p>
        : tab === "compare" ? <Compare key={source} source={source} voices={voices} line={line} setLine={setLine} a={now(a)} b={now(b)} setA={setA} setB={setB} onSound={setSounds} />
        : tab === "listen" ? <BlindSetup source={source} voices={voices} a={now(a)} b={now(b)} />
        : <Studio key={source} source={source} voices={voices} line={line} setLine={setLine} voice={now(one)} setVoice={setOne} onSound={setSounds} />}
    </Workspace>
  );
}
