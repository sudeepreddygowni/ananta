"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveMode } from "@/features/prepare/LiveBar";
import { FIXTURE, type Via } from "@/lib/api";
import { getStore } from "@/lib/storage";
import { Check } from "@/schemas/check";
import { act, type Action } from "./check";
import { sampleOf } from "./samples";
import { problemOf, read, translate, weighAnswer, type Translated } from "./steps";
import type { Word } from "./words";

export const LIVE_KEY = "ananta.check.live";
export const LIVE_USES = {
  closed: "Live AI has closed. What you both said is saved. Enter your code to go on.",
  what: "It can write down what you both say, translate, read the message aloud and find the parts to compare. For that, both people's words and voices go to Sarvam AI. Don't use real names or private details.",
};

/** One check: opens it, applies actions to it in order, and saves each result. */
export function useCheck(id: string) {
  const [view, setView] = useState<"loading" | "missing" | "blocked" | "ready">("loading"), [c, setC] = useState<Check | null>(null), [unsaved, setUnsaved] = useState(false);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<Word | null>(null), [changed, setChanged] = useState<Translated | null>(null);
  const latest = useRef<Check | null>(null), saving = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0), working = useRef(false), live = useLiveMode(LIVE_KEY);

  useEffect(() => {
    let here = true;
    const load = async () => {
      if (waiting.current) return;
      let found = await (await getStore()).getCheck(id);
      // Reload may interrupt the IndexedDB write after the message was hidden.
      // Only the round number survives synchronously, never the message.
      if (found?.step === "listen" && sessionStorage.getItem("check.hidden." + id) === String(found.round)) {
        found = act(found, { do: "putAway" });
      }
      if (!here || waiting.current || (latest.current && found && found.updatedAt <= latest.current.updatedAt)) return;
      latest.current = found; setC(found); setView(found ? "ready" : "missing");
    };
    const again = () => { if (document.visibilityState === "visible") void load().catch(() => {}); };
    void load().catch(() => { if (here) setView("blocked"); });
    document.addEventListener("visibilitychange", again);
    return () => { here = false; document.removeEventListener("visibilitychange", again); };
  }, [id]);

  const apply = useCallback((a: Action) => {
    const now = latest.current; if (!now) return;
    const next = act(now, a); if (next === now) return;
    const checked = Check.safeParse({ ...next, updatedAt: new Date(Math.max(Date.now(), Date.parse(now.updatedAt) + 1)).toISOString() });
    if (!checked.success) { setProblem("err_failed"); return; }
    if (a.do === "putAway" || a.do === "hearAgain") {
      try {
        const key = "check.hidden." + now.id;
        if (a.do === "putAway") sessionStorage.setItem(key, String(now.round));
        else sessionStorage.removeItem(key);
      } catch { setView("blocked"); return; }
    }
    latest.current = checked.data; setC(checked.data); setProblem(null); setChanged(null); waiting.current++;
    saving.current = saving.current.then(async () => { await (await getStore()).saveCheck(checked.data); setUnsaved(false); }).catch(() => setUnsaved(true)).finally(() => { waiting.current--; });
  }, []);

  /** A check that began with real models goes on with them or waits. It never turns into the sample version, nor the other way round. */
  const via: Via | null = c?.said.source === "live" ? (live.on ? { source: "live", conversation: id } : null) : FIXTURE;
  const run = async (work: (now: Check, via: Via) => Promise<void>) => {
    const now = latest.current; if (!now || working.current) return;
    if (!via) { setProblem("err_closed"); return; }
    working.current = true; setBusy(true); setProblem(null); setChanged(null);
    try { await work(now, via); } catch (e) { setProblem(problemOf(e)); } finally { working.current = false; setBusy(false); }
  };
  const pass = () => run(async (now, by) => {
    const t = await translate(now, by); if (latest.current?.step !== "translate") return; // stopped meanwhile
    if (t.lines) setChanged(t); else apply({ do: "translated", message: t.message, scores: t.scores });
  });
  return {
    view, c, live, via, unsaved, busy, problem, changed, apply,
    /** The speaker's yes. The translation and its check follow by themselves, and stop only when something changed. */
    approve: () => { if (!via) return setProblem("err_closed"); apply({ do: "approve" }); return pass(); }, pass,
    share: () => run(async (now, by) => { if (now.draft) apply({ do: "ownWords", ...(await weighAnswer(now, by)) }); }),
    /** True when the new words were taken. */
    restate: async (text: string) => { let ok = false; await run(async (now, by) => { const said = await read(text, now.speaker, "text", by), s = now.sample && sampleOf(said.text, now.speaker); apply({ do: "restate", said, sample: s && s.id === now.sample!.id ? now.sample : null }); ok = true; }); return ok; },
    remove: async () => { await saving.current; await (await getStore()).deleteCheck(id); },
  };
}
export type Open = ReturnType<typeof useCheck>;
