"use client";
import { useEffect, useState } from "react";
import { outcomeSentence } from "@/features/review/outcome";
import { getStore } from "@/lib/storage";
import type { Session } from "@/schemas";

export type Earlier = { session: Session; line: string; open: boolean; turns: number };
export const NO_STORAGE = "This browser won't let the page store data, so a conversation can't be saved. Private windows often do this.";

/** The conversations saved in this browser, newest first. Null while looking. */
export function useEarlier() {
  const [rows, setRows] = useState<Earlier[] | null>(null), [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const store = await getStore();
      const found = await Promise.all((await store.listSessions()).map(async (session): Promise<Earlier[]> => {
        const kept = await store.getSession(session.id), at = kept?.nodes.find((n) => n.id === session.currentNodeId) ?? kept?.nodes[0];
        return kept && at ? [{ session, line: at.state.turn ? outcomeSentence(session.scenarioId, at.state) : "Not started.", open: at.state.outcome === "open", turns: kept.nodes.length - 1 }] : [];
      }));
      if (live) setRows(found.flat());
    })().catch(() => { if (live) { setRows([]); setBlocked(true); } });
    return () => { live = false; };
  }, []);
  const remove = async (id: string) => { await (await getStore()).deleteSession(id); setRows((r) => r?.filter((x) => x.session.id !== id) ?? null); };
  return { rows, blocked, remove };
}
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
