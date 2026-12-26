"use client";
import { useEffect, useState } from "react";
import { htmlLang } from "@/features/languages/registry";
import { getStore } from "@/lib/storage";
import type { Session } from "@/schemas";
import { Preparation } from "@/schemas/prepare";
import { Pill, Text } from "./parts";
import { keepExchange, MAX_LINES, same, ticked, type Exchange } from "./preparation";
import { closestLine, exchangesOf } from "./talk";
import { usePreparation } from "./usePreparation";
import look from "./look.module.css";
import s from "./FromConversation.module.css";

/** Two ways to keep one exchange. Nothing is copied until one is pressed, and the same exchange is kept once. */
export function Keep({ p, x, onKeep }: { p: Preparation; x: Exchange; onKeep: (under: string) => void }) {
  const lines = ticked(p), near = closestLine(x.they, lines) ?? lines[0], [picked, setPicked] = useState<string | null>(null), under = lines.find((l) => l.id === picked) ?? near, nth = under ? lines.indexOf(under) + 1 : 0;
  const where = p.lines.find((l) => l.answers.some((a) => a.fromTalk?.nodeId === x.nodeId && a.fromTalk.sessionId === x.sessionId)), at = where ? lines.indexOf(where) + 1 : 0;
  if (where) return <p className={s.done} role="status">{where.from === "conversation" && where.answers[0]?.fromTalk?.nodeId === x.nodeId ? "Kept as a new line." : at ? `Kept under line ${at}.` : `Kept under “${where.text}”.`}</p>;
  const room = p.lines.length < MAX_LINES || p.lines.some((l) => same(l.text, x.they));
  return <div className={s.keep}>
    {under && <Pill onClick={() => onKeep(under.id)}>Keep under line {nth}</Pill>}
    <Pill disabled={!room} onClick={() => onKeep("new")}>Add as a new line</Pill>
    {lines.length > 1 && <label className={look.small}>Line <select value={under!.id} onChange={(e) => setPicked(e.target.value)}>{lines.map((l, i) => <option key={l.id} value={l.id}>{i + 1}: {l.text.length > 48 ? `${l.text.slice(0, 46)}…` : l.text}</option>)}</select></label>}
    {!room && <p className={look.small}>Twelve lines is the most, so it can only go under one of them.</p>}
  </div>;
}
const Pair = ({ x, p }: { x: Exchange; p: Preparation }) => <><p className={s.they} lang={htmlLang(p.situation.language)}>{x.they}</p><p className={s.you} lang={htmlLang(p.situation.language)}>{x.you}</p></>;

/** What came out of a whole conversation, when somebody comes back from one. */
export function FromConversation({ id, onClose }: { id: string; onClose: () => void }) {
  const { p, change } = usePreparation(), [said, setSaid] = useState<Exchange[] | null>(null);
  useEffect(() => { let here = true; void getStore().then((x) => x.getSession(id)).then((found) => { if (here && found) setSaid(exchangesOf(found)); }, () => {}); return () => { here = false; }; }, [id]);
  if (!said?.length || !p.sessionIds.includes(id)) return null;
  return <section className={s.back} aria-labelledby="back"><h2 id="back">From the whole conversation</h2><p className={look.small}>You decide what to keep.</p>
    <ul>{said.map((x) => <li key={x.nodeId}><Pair x={x} p={p} /><Keep p={p} x={x} onKeep={(under) => change((q) => keepExchange(q, x, under))} /></li>)}</ul>
    <Text onClick={onClose}>Close</Text></section>;
}

/** The preparation a conversation was started from, and a way to keep something in it. Null when there is none, or it was deleted. */
export function useTheirs(session: Session): { p: Preparation | null; keep: (x: Exchange, under: string) => Promise<void> } {
  const [p, setP] = useState<Preparation | null>(null), own = session.scenarioId === "own";
  useEffect(() => { let here = true; if (own) void getStore().then((x) => x.listPreparations()).then((all) => { if (here) setP(all.find((q) => q.sessionIds.includes(session.id)) ?? null); }, () => {}); return () => { here = false; }; }, [own, session.id]);
  const keep = async (x: Exchange, under: string) => {
    const store = await getStore(), now = p && (await store.getPreparation(p.id)); if (!now) return;
    const next = Preparation.safeParse({ ...keepExchange(now, x, under), updatedAt: new Date(Math.max(Date.now(), Date.parse(now.updatedAt) + 1)).toISOString() }); if (!next.success) return;
    await store.savePreparation(next.data); setP(next.data);
  };
  return { p, keep };
}
