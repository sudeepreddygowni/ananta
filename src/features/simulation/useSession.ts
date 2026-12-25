"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { askJudgements, askTurn, CallError } from "@/lib/api";
import { lineAudio } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { ConversationNode, Language, Session, UserReply } from "@/schemas";
import { byId, forkFrom, pathTo } from "./engine/tree";
import { newId, settingsOf } from "./session";
import { resolveLanguages } from "@/features/languages/registry";
import { modeOf } from "@/features/scenarios/data";

export type Loaded = { session: Session; nodes: ConversationNode[] };
type View = { status: "loading" } | { status: "missing" } | { status: "broken"; message: string } | ({ status: "ready" } & Loaded);

/** Loads one session and offers the only ways to change it. Screens never write to storage themselves. */
export function useSession(id: string) {
  const [view, setView] = useState<View>({ status: "loading" });
  const latest = useRef<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    getStore().then((s) => s.getSession(id)).then(
      (found) => { if (!live) return; latest.current = found; setView(found ? { status: "ready", ...found } : { status: "missing" }); },
      () => { if (live) setView({ status: "broken", message: "This browser won't let the page store data, so conversations can't be saved. Private windows often do this." }); },
    );
    return () => { live = false; };
  }, [id]);

  const update = useCallback((change: (l: Loaded) => Loaded) => {
    if (!latest.current) return;
    latest.current = change(latest.current);
    setView({ status: "ready", ...latest.current });
  }, []);

  const goTo = useCallback(async (nodeId: string) => {
    const updatedAt = new Date().toISOString();
    update((l) => ({ ...l, session: { ...l.session, currentNodeId: nodeId, updatedAt } }));
    await (await getStore()).updateSession(id, { currentNodeId: nodeId, updatedAt });
  }, [id, update]);

  /** Changes the language of hints and feedback, and nothing else. */
  const explainIn = useCallback(async (explanationLanguage: Language) => {
    update((l) => ({ ...l, session: { ...l.session, explanationLanguage } }));
    await (await getStore()).updateSession(id, { explanationLanguage }).catch(() => {}); // still applies on this page
  }, [id, update]);

  const replaceNode = useCallback((node: ConversationNode) => update((l) => ({ ...l, nodes: l.nodes.map((n) => (n.id === node.id ? node : n)) })), [update]);

  /** Sends a reply. `retry` is the turn being answered again; the new turn becomes its sibling. */
  const reply = useCallback(async (user: UserReply, retry: string | null): Promise<ConversationNode> => {
    const { session, nodes } = latest.current!;
    const place = retry ? forkFrom(nodes, retry) : { parentId: session.currentNodeId, branch: { kind: "main" as const, forkedFrom: null } };
    const parent = byId(nodes, place.parentId);
    const nodeId = newId();
    const answer = await askTurn({
      settings: settingsOf(session), nodeId, state: parent.state, reply: user.text,
      history: pathTo(nodes, parent.id).map((n) => ({ user: n.user?.text ?? null, character: n.character.text })),
    });
    const node: ConversationNode = { id: nodeId, sessionId: session.id, createdAt: new Date().toISOString(), ...place, user, character: answer.character, state: answer.state, speech: [], judgements: [], source: answer.source, context: { mode: modeOf(session), languages: resolveLanguages(session) } };
    const store = await getStore();
    try { await store.addNode(node); }
    catch { throw new CallError("bad_input", "This browser is out of storage space. Export or delete an older conversation, then send again.", true); }
    update((l) => ({ ...l, nodes: [...l.nodes, node] }));
    await goTo(nodeId);
    void askJudgements({ settings: settingsOf(session), nodeId, previousLine: parent.character.text, reply: user.text })
      .then(async ({ judgements }) => replaceNode(await store.attach(nodeId, { judgements })))
      .catch(() => {}); // review offers a retry
    return node;
  }, [goTo, replaceNode, update]);

  const audioFor = useCallback((nodeId: string) => async () => {
    const { session, nodes } = latest.current!;
    return lineAudio(session.id, byId(nodes, nodeId), session.language, session.voice, async (v) => replaceNode(await (await getStore()).attach(nodeId, { speech: [v] })));
  }, [replaceNode]);

  const assess = useCallback(async (nodeId: string) => {
    const { session, nodes } = latest.current!;
    const node = byId(nodes, nodeId);
    if (!node.user || !node.parentId) return;
    const { judgements } = await askJudgements({ settings: settingsOf(session), nodeId, previousLine: byId(nodes, node.parentId).character.text, reply: node.user.text });
    replaceNode(await (await getStore()).attach(nodeId, { judgements }));
  }, [replaceNode]);

  return { view, goTo, reply, audioFor, assess, explainIn };
}
