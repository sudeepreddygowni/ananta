"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink, ClipPlayer, Message, Notice, PlayButton, SourceLabel, TextButton } from "@/components/ui";
import { ConversationGraph, GraphOutline } from "@/features/graph/ConversationGraph";
import { lakh, outcomeSentence } from "@/features/review/outcome";
import { htmlLang, languageName, resolveLanguages } from "@/features/languages/registry";
import { LiveAccess } from "@/features/live/LiveAccess";
import { useAccess } from "@/features/live/useAccess";
import { useLatest } from "@/features/live/useLatest";
import { characterOf, DIFFICULTIES, modeOf, MODES, SCENARIOS, VOICE_MODES } from "@/features/scenarios/data";
import { CallError } from "@/lib/api";
import { player, useClip } from "@/lib/player";
import { clipOf } from "@/lib/speech";
import type { ConversationNode, UserReply, VoiceKey } from "@/schemas";
import { Composer } from "./Composer";
import { MAX_TURNS, TOPICS } from "./engine/reducer";
import { branchName, byId, childrenOf, forkFrom, pathTo, turnName } from "./engine/tree";
import { readSound, readVolume, saveSound, saveVolume } from "./sound";
import { hears, silence, useSession, type Loaded } from "./useSession";
import s from "./Simulation.module.css";

export function Simulation({ id }: { id: string }) {
  const actions = useSession(id);
  const { view } = actions;
  if (view.status === "loading") return <main id="main" tabIndex={-1} className={s.loading} aria-busy="true"><p className="quiet">Opening your conversation</p></main>;
  if (view.status === "broken") return <Message title="This conversation can't be opened"><p>{view.message}</p><ButtonLink href="/scenarios">Back to conversations</ButtonLink></Message>;
  if (view.status === "missing") return <Message title="That conversation isn't in this browser"><p>Conversations are kept only where they were made. It may have been deleted, or started on another device.</p><ButtonLink href="/scenarios">Start a conversation</ButtonLink></Message>;
  return <Workspace {...view} {...actions} />;
}

type Pending = { text: string; since: number };

function Workspace({ session, nodes, goTo, reply, audioFor, explainIn, speakWith }: Loaded & Omit<ReturnType<typeof useSession>, "view">) {
  const scenario = SCENARIOS[session.scenarioId], who = characterOf(session.scenarioId, session.characterId), first = who.name.split(" ")[0]!;
  // Review links here with ?retry=<turn> to answer that turn again.
  const wanted = useSearchParams().get("retry");
  const [retry, setRetry] = useState<string | null>(() => (nodes.some((n) => n.id === wanted && n.parentId) ? wanted : null));
  const [pending, setPending] = useState<Pending | null>(null);
  const [waited, setWaited] = useState(0);
  const [error, setError] = useState<CallError | null>(null);
  const [voiceError, setVoiceError] = useState(false);
  const [sound, setSound] = useState(true);
  const [volume, setVolume] = useState(1);
  const live = session.source === "live", access = useAccess(live), latest = useLatest(live && access.active), locked = live && !access.active && (error?.code === "unauthorised" || error?.code === "live_off");
  const [said, setSaid] = useState("");
  const map = useRef<HTMLDialogElement>(null);
  const leaveRetry = () => { setRetry(null); if (location.search) history.replaceState(null, "", location.pathname); };
  const script = useRef<HTMLDivElement>(null);
  const lang = htmlLang(session.language), mine = htmlLang(resolveLanguages(session).input);

  const current = byId(nodes, session.currentNodeId);
  const place = retry ? byId(nodes, forkFrom(nodes, retry).parentId) : current;
  const path = pathTo(nodes, place.id);
  const last = path.at(-1)!;
  const hasNext = childrenOf(nodes, place.id).length > 0;
  const canReply = place.state.outcome === "open" && (retry !== null || !hasNext);
  const waitingForPress = useClip(last.id)?.status === "blocked";
  const speechKey = clipOf(last, session.voice)?.audioKey ?? null, heard = hears(session, last);

  const play = useCallback((nodeId: string) => { setVoiceError(false); void player.play(nodeId, audioFor(nodeId)).catch(() => setVoiceError(true)); }, [audioFor]);

  useEffect(() => { setSound(readSound()); setVolume(readVolume()); player.setVolume(readVolume()); return () => player.stop(); }, []); // eslint-disable-line react-hooks/set-state-in-effect -- reads a browser-only preference
  // Speak the opening line on arrival. If the browser wants a click first, the Play button is right there.
  const opened = useRef(false);
  useEffect(() => { if (!opened.current && nodes.length === 1 && readSound() && hears(session, nodes[0]!)) { opened.current = true; play(session.rootNodeId); } }, [nodes, session, play]);
  useEffect(() => { script.current?.scrollTo({ top: script.current.scrollHeight, behavior: "instant" }); }, [last.id, pending]);
  // Opening help or typing a long reply makes the transcript shorter. If the last line was in view, keep it there.
  useEffect(() => {
    const el = script.current;
    if (!el) return;
    let height = el.clientHeight;
    const watch = new ResizeObserver(() => {
      if (el.scrollTop + height >= el.scrollHeight - 4) el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
      height = el.clientHeight;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setWaited(Math.floor((performance.now() - pending.since) / 1000)), 500);
    return () => { clearInterval(t); setWaited(0); };
  }, [pending]);

  const send = async (user: UserReply) => {
    setError(null); setPending({ text: user.text, since: performance.now() });
    try {
      const node = await reply(user, retry);
      leaveRetry();
      setSaid(`${first} says: ${node.character.text}`);
      if (sound && hears(session, node)) play(node.id);
      return true;
    } catch (e) {
      setError(e instanceof CallError ? e : new CallError("provider_down", "Something went wrong. Your reply is still here.", true));
      return false;
    } finally { setPending(null); }
  };
  const select = (nodeId: string) => { player.pause(); leaveRetry(); setError(null); void goTo(nodeId); };
  const startRetry = (nodeId: string) => { player.pause(); setError(null); setRetry(nodeId); map.current?.close(); };
  const toggleSound = () => { const next = !sound; setSound(next); saveSound(next); if (!next) player.pause(); };
  const end = (n: ConversationNode): ConversationNode => { const kids = childrenOf(nodes, n.id); return kids.length ? end(kids.at(-1)!) : n; };

  const facts = (
    <dl className={s.facts}>
      <div><dt>Turn</dt><dd>{place.state.turn} of {MAX_TURNS}</dd></div>
      {place.state.offer ? <div><dt>Offer</dt><dd>{lakh(place.state.offer.currentLpa)}</dd></div> : <div><dt>Topics</dt><dd>{place.state.topicsCovered.length} of {TOPICS.interview.length}</dd></div>}
      <div><dt>Branch</dt><dd>{retry ? "New" : branchName(nodes, place.id)}</dd></div>
    </dl>
  );
  const controls = (at: string) => (
    <>
      <p><SourceLabel source={session.source} /></p>
      <label className={s.setting}><span>Voice</span><select value={session.voice} onChange={(e) => { player.stop(); void speakWith(e.target.value as VoiceKey); }}>{VOICE_MODES.map((v) => <option key={v.id} value={v.id} disabled={v.id === "latest" && !!latest.closed}>{v.label}{v.id === "latest" && latest.closed ? ", not open yet" : ""}</option>)}</select></label>
      <label className={s.setting}><span>Volume</span><input id={`volume-${at}`} type="range" min={0} max={1} step={0.05} value={volume} disabled={!sound} aria-valuetext={`${Math.round(volume * 100)}%`} onChange={(e) => { const v = Number(e.target.value); setVolume(v); saveVolume(v); }} /></label>
    </>
  );
  const graph = <ConversationGraph nodes={nodes} focusId={place.id} onSelect={select} label="Conversation map" level={player.level} className={s.graph} />;

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <h1 className="sr">{scenario.title} with {who.name}</h1>
      <section className={s.stage} aria-label="Conversation">
        <div className={s.bar}>
          <p><b>{who.name}</b> <span className="quiet">{who.role}</span></p>
          <div className={s.compact}>{facts}<Button kind="secondary" className={s.mapButton} onClick={() => map.current?.showModal()}>Map</Button></div>
        </div>

        <div className={s.script} ref={script} tabIndex={0} role="region" aria-label="Transcript">
          <ol>
            {path.map((n) => (
              <li key={n.id} data-now={n === last && !pending ? true : undefined}>
                {n.user && (
                  <div className={s.you}>
                    <p lang={mine}>{n.user.text}</p>
                    <TextButton onClick={() => startRetry(n.id)} aria-label={`Answer differently, turn ${turnName(nodes, n.id)}`} disabled={!!pending}>Answer differently</TextButton>
                  </div>
                )}
                <div className={s.them}>
                  <blockquote lang={lang}>{n.character.text}</blockquote>
                  {n !== last && <PlayButton small id={n.id} load={audioFor(n.id)} disabled={!hears(session, n)} label={`${first}'s line at ${turnName(nodes, n.id)}`} onError={() => setVoiceError(true)} />}
                </div>
              </li>
            ))}
            {pending && (
              <li data-now>
                <div className={s.you}><p lang={mine}>{pending.text}</p></div>
                <p className={s.thinking}>{first} is thinking{waited >= 4 ? `, ${waited} seconds so far` : ""}</p>
              </li>
            )}
          </ol>
        </div>

        <div className={s.dock}>
          {!pending && <ClipPlayer id={last.id} audioKey={speechKey} load={audioFor(last.id)} disabled={!heard} label={`${first}'s line`} onError={() => setVoiceError(true)} />}
          {!live && !pending && <p className={s.voice}>{heard ? <SourceLabel source="recorded">Prerecorded voice</SourceLabel> : silence(session, first)}</p>}
          {voiceError && <Notice tone="error" action={<Button kind="secondary" onClick={() => play(last.id)}>Retry audio</Button>}>The voice didn&apos;t load. The words above are complete, so you can carry on.</Notice>}
          {waitingForPress && <p className="quiet">Your browser wants a press before it plays sound. Press Play to hear {first}.</p>}
          {error && <Notice tone="error">{error.message}{error.retryable ? " Press Send to try again." : ""}{locked ? " This conversation is live, so it can't carry on without access. Your reply is still here." : ""}</Notice>}
          {locked && <LiveAccess access={access} />}
          {retry && <Notice action={<TextButton onClick={leaveRetry}>Keep the first answer</TextButton>}>You&apos;re back at turn {turnName(nodes, retry)}. Answer it another way. Your first answer stays in branch {branchName(nodes, retry)}.</Notice>}
          {canReply ? <Composer key={place.id} session={session} state={place.state} previousLine={place.character.text} onExplain={(l) => void explainIn(l)} busy={!!pending} onSend={send} autoFocus={retry !== null} />
            : hasNext ? (
              <div className={s.choices}>
                <p>You&apos;re looking back at {turnName(nodes, place.id)}.</p>
                {place.parentId && <Button onClick={() => startRetry(place.id)}>Answer {turnName(nodes, place.id)} differently</Button>}
                <Button kind="secondary" onClick={() => select(end(place).id)}>Go to the latest turn</Button>
              </div>
            ) : (
              <div className={s.choices}>
                <p>{outcomeSentence(session.scenarioId, place.state)}</p>
                <ButtonLink href={`/review/${session.id}`}>Review this conversation</ButtonLink>
                <Button kind="secondary" onClick={() => startRetry(place.id)}>Answer the last turn differently</Button>
              </div>
            )}
        </div>
        <p className="sr" aria-live="polite">{pending ? `${first} is thinking` : said}</p>
      </section>

      <aside className={s.side} aria-label="Map and session">
        {facts}
        {graph}
        <div className={s.session}>
          {controls("side")}
          <p className="quiet">{languageName(session.language)}, {DIFFICULTIES.find((d) => d.id === session.difficulty)!.label.toLowerCase()}. {MODES.find((m) => m.id === modeOf(session))!.label} mode. {live ? `Voices are made by AI.${access.creditsLeft === null ? "" : ` ${access.creditsLeft} credits left.`}` : "Fixed rules choose the words. The voice was recorded earlier with Sarvam's Bulbul."}</p>
          <div>
            <TextButton onClick={toggleSound} aria-pressed={sound}>{sound ? "Turn sound off" : "Turn sound on"}</TextButton>
            {nodes.length > 1 && <ButtonLink kind="secondary" href={`/review/${session.id}`}>Review</ButtonLink>}
          </div>
        </div>
      </aside>

      <dialog ref={map} className={s.sheet} aria-label="Conversation map">
        <div className={s.sheetHead}><h2>Conversation map</h2><Button kind="secondary" onClick={() => map.current?.close()}>Close</Button></div>
        <ConversationGraph nodes={nodes} focusId={place.id} onSelect={select} label="Conversation map" className={s.sheetGraph} />
        <GraphOutline nodes={nodes} focusId={place.id} onSelect={select} />
        <div className={s.session}>
          {controls("sheet")}
          <div><TextButton onClick={toggleSound} aria-pressed={sound}>{sound ? "Turn sound off" : "Turn sound on"}</TextButton>{nodes.length > 1 && <ButtonLink kind="secondary" href={`/review/${session.id}`}>Review</ButtonLink>}</div>
        </div>
      </dialog>
    </main>
  );
}
