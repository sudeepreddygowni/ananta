"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { askJudgements, FIXTURE } from "@/lib/api";
import { getStore } from "@/lib/storage";
import { Preparation } from "@/schemas/prepare";
import { newId } from "@/features/simulation/session";
import { addAnswer, setNotes } from "./preparation";
import { settingsFor } from "./talk";

type View = "loading" | "missing" | "blocked" | "ready";
type Change = (p: Preparation) => Preparation;
type Shared = {
  p: Preparation;
  /** Applies one change and saves it. False when the result would not be valid, and then nothing changes. */ change: (f: Change) => boolean;
  /** Answers whose notes are on their way. */ asking: ReadonlySet<string>;
  /** Saves the answer first, then asks for notes on it. */ answer: (lineId: string, text: string) => boolean;
  askAgain: (lineId: string, answerId: string) => void;
  /** The last change is on the page but could not be stored. */ unsaved: boolean;
};
const Here = createContext<Shared | null>(null);
export const usePreparation = () => { const x = useContext(Here); if (!x) throw new Error("No preparation is open here"); return x; };

/** Keeps one preparation open for all its pages. Changes are made in order, each on top of the one before, and saved one after another. */
export function PreparationProvider({ id, children, otherwise }: { id: string; children: ReactNode; otherwise: (v: Exclude<View, "ready">) => ReactNode }) {
  const [view, setView] = useState<View>("loading"), [p, setP] = useState<Preparation | null>(null), [asking, setAsking] = useState<ReadonlySet<string>>(new Set()), [unsaved, setUnsaved] = useState(false);
  const latest = useRef<Preparation | null>(null), saving = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0);

  useEffect(() => {
    let live = true;
    const read = async () => {
      if (waiting.current) return; // our own change is newer than what is stored
      const found = await (await getStore()).getPreparation(id);
      if (!live || waiting.current || (latest.current && found && found.updatedAt <= latest.current.updatedAt)) return;
      latest.current = found; setP(found); setView(found ? "ready" : "missing");
    };
    const again = () => { if (document.visibilityState === "visible") void read().catch(() => {}); };
    void read().catch(() => { if (live) setView("blocked"); });
    document.addEventListener("visibilitychange", again); // another tab may have changed it
    return () => { live = false; document.removeEventListener("visibilitychange", again); };
  }, [id]);

  const change = useCallback((f: Change) => {
    const now = latest.current; if (!now) return false;
    const next = f(now); if (next === now) return true;
    const checked = Preparation.safeParse({ ...next, updatedAt: new Date(Math.max(Date.now(), Date.parse(now.updatedAt) + 1)).toISOString() });
    if (!checked.success) return false;
    latest.current = checked.data; setP(checked.data); waiting.current++;
    saving.current = saving.current.then(async () => { await (await getStore()).savePreparation(checked.data); setUnsaved(false); }).catch(() => setUnsaved(true)).finally(() => { waiting.current--; });
    return true;
  }, []);

  const notes = useCallback(async (lineId: string, answerId: string) => {
    const now = latest.current, line = now?.lines.find((l) => l.id === lineId), a = line?.answers.find((x) => x.id === answerId);
    if (!now || !line || !a) return;
    const seen = line.answers.find((x) => x.id !== answerId && x.checked === "done" && x.text === a.text);
    if (seen) { change((q) => setNotes(q, lineId, answerId, { judgements: seen.judgements, checked: "done", source: seen.source })); return; }
    setAsking((s) => new Set(s).add(answerId));
    try {
      const got = await askJudgements({ settings: settingsFor(now, a.text), nodeId: answerId, previousLine: line.text, reply: a.text }, FIXTURE);
      change((q) => setNotes(q, lineId, answerId, { judgements: got.judgements, checked: "done", source: got.source }));
    } catch { change((q) => setNotes(q, lineId, answerId, { judgements: [], checked: "failed", source: null })); }
    finally { setAsking((s) => { const n = new Set(s); n.delete(answerId); return n; }); }
  }, [change]);

  const answer = useCallback((lineId: string, text: string) => {
    const nth = latest.current?.lines.find((l) => l.id === lineId)?.answers.length ?? 0, answerId = newId();
    const ok = change((q) => ({ ...addAnswer(q, lineId, { text, input: "text", helped: false }, answerId), draft: null }));
    if (!ok || latest.current?.lines.find((l) => l.id === lineId)?.answers.length === nth) return false;
    void notes(lineId, answerId);
    return true;
  }, [change, notes]);

  const askAgain = useCallback((lineId: string, answerId: string) => { void notes(lineId, answerId); }, [notes]);
  const shared = useMemo(() => p && { p, change, asking, answer, askAgain, unsaved }, [p, change, asking, answer, askAgain, unsaved]);
  // eslint-disable-next-line react-hooks/refs -- it shares functions that use the refs when they are called, and reads none here
  return view === "ready" && shared ? <Here.Provider value={shared}>{children}</Here.Provider> : <>{otherwise(view === "ready" ? "loading" : view)}</>;
}
