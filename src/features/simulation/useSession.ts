"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { askJudgements, askTurn, CallError, type Via } from "@/lib/api";
import { canHear, lineAudio } from "@/lib/speech";
import { getStore } from "@/lib/storage";
import type { ConversationNode, Language, Session, UserReply, VoiceKey } from "@/schemas";
import { byId, forkFrom, pathTo } from "./engine/tree";
import { newId, settingsOf } from "./session";
import { resolveLanguages } from "@/features/languages/registry";
import { characterOf, modeOf } from "@/features/scenarios/data";

export type Loaded = { session: Session; nodes: ConversationNode[] };
type View = { status: "loading" } | { status: "missing" } | { status: "broken"; message: string } | ({ status: "ready" } & Loaded);

/** A live conversation makes live calls for as long as it lasts. It never turns into a fixture one. */
export const viaOf = (s: Session, key?: string): Via => (s.source === "live" ? { source: "live", conversation: s.id, key } : { source: "fixture" });

/** Whether a turn can be played. When it can't, the page shows the words and says why. */
export const hears = (s: Session, n: ConversationNode) => canHear({ text: n.character.text, language: s.language, voice: s.voice, speaker: characterOf(s.scenarioId, s.characterId).speaker }, viaOf(s));
/** Why there is nothing to play. */
export const silence = (s: Session, name: string) => (s.voice === "latest" ? "This voice is not open yet, and no other voice is used in its place. Choose Fast conversation to hear the recordings." : `This line has no recorded voice. ${name}'s words are above.`);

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

  /** Changes the voice of the character from here on. Clips already made stay as they are. */
  const speakWith = useCallback(async (voice: VoiceKey) => {
    update((l) => ({ ...l, session: { ...l.session, voice } }));
    await (await getStore()).updateSession(id, { voice }).catch(() => {});
  }, [id, update]);

  const replaceNode = useCallback((node: ConversationNode) => update((l) => ({ ...l, nodes: l.nodes.map((n) => (n.id === node.id ? node : n)) })), [update]);

  /** Sends a reply. `retry` is the turn being answered again; the new turn becomes its sibling. */
  const reply = useCallback(async (user: UserReply, retry: string | null): Promise<ConversationNode> => {
    const { session, nodes } = latest.current!;
    const place = retry ? forkFrom(nodes, retry) : { parentId: session.currentNodeId, branch: { kind: "main" as const, forkedFrom: null } };
    const parent = byId(nodes, place.parentId);
    const nodeId = newId(), asked = performance.now();
    const answer = await askTurn({
      settings: settingsOf(session), nodeId, state: parent.state, reply: user.text,
      history: pathTo(nodes, parent.id).map((n) => ({ user: n.user?.text ?? null, character: n.character.text })),
    }, viaOf(session, nodeId));
    const replyMs = Math.round(performance.now() - asked);
    const node: ConversationNode = { id: nodeId, sessionId: session.id, createdAt: new Date().toISOString(), ...place, user, character: answer.character, state: answer.state, speech: [], judgements: [], source: answer.source, context: { mode: modeOf(session), languages: resolveLanguages(session) }, replyMs };
    const store = await getStore();
    try { await store.addNode(node); }
    catch { throw new CallError("bad_input", "This browser is out of storage space. Export or delete an older conversation, then send again.", true); }
    update((l) => ({ ...l, nodes: [...l.nodes, node] }));
    await goTo(nodeId);
    void askJudgements({ settings: settingsOf(session), nodeId, previousLine: parent.character.text, reply: user.text }, viaOf(session, `${nodeId}-judge`))
      .then(async ({ judgements }) => replaceNode(await store.attach(nodeId, { judgements })))
      .catch(() => {}); // review offers a retry
    return node;
  }, [goTo, replaceNode, update]);

  const audioFor = useCallback((nodeId: string) => async () => {
    const { session, nodes } = latest.current!;
    return lineAudio(session.id, byId(nodes, nodeId), session.language, session.voice, characterOf(session.scenarioId, session.characterId).speaker, viaOf(session), async (v) => replaceNode(await (await getStore()).attach(nodeId, { speech: [v] })));
  }, [replaceNode]);

  const assess = useCallback(async (nodeId: string) => {
    const { session, nodes } = latest.current!;
    const node = byId(nodes, nodeId);
    if (!node.user || !node.parentId) return;
    const { judgements } = await askJudgements({ settings: settingsOf(session), nodeId, previousLine: byId(nodes, node.parentId).character.text, reply: node.user.text }, viaOf(session));
    replaceNode(await (await getStore()).attach(nodeId, { judgements }));
  }, [replaceNode]);

  return { view, goTo, reply, audioFor, assess, explainIn, speakWith };
}
