"use client";
import { Decor } from "@/components/Decor";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Notice, PlayButton, SourceLabel, TextButton } from "@/components/ui";
import { askTranscript } from "@/lib/api";
import { PROBLEMS } from "@/lib/recorder";
import { Help } from "@/features/assist/Help";
import { placeholders } from "@/features/assist/placeholders";
import { htmlLang, isPlayable, resolveLanguages } from "@/features/languages/registry";
import { Icon } from "@/components/icons";
import { modeOf } from "@/features/scenarios/data";
import { sampleReply } from "@/features/scenarios/samples";
import type { Language, ScenarioState, Session, UserReply } from "@/schemas";
import { useRecorder, type RecorderStatus } from "./useRecorder";
import { viaOf } from "./useSession";
import s from "./Composer.module.css";

type Props = { session: Session; state: ScenarioState; previousLine: string; busy: boolean; onSend: (r: UserReply) => Promise<boolean>; onExplain: (l: Language) => void; /** Tells the page what the microphone is doing. */ onVoice?: (v: RecorderStatus) => void; autoFocus: boolean };

export function Composer({ session, state, previousLine, busy, onSend, onExplain, onVoice, autoFocus }: Props) {
  const mode = modeOf(session), { input } = resolveLanguages(session);
  const [helping, setHelping] = useState(mode === "guided");
  // Set when the reply began as a suggestion. `gaps` are the facts it left for the person to fill in.
  const [from, setFrom] = useState<{ gaps: string[] } | null>(null);
  const [unfilled, setUnfilled] = useState(false);
  const [text, setText] = useState("");
  const [heard, setHeard] = useState<UserReply["transcript"] | null>(null);
  /** The last recording, kept in memory until the reply is sent, so the person can hear it. */
  const [mine, setMine] = useState<{ id: string; bytes: ArrayBuffer } | null>(null);
  const live = session.source === "live";
  const sampleScope = !live && session.scenarioId === "scope";
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (autoFocus) field.current?.focus({ preventScroll: true }); }, [autoFocus]);

  const read = useCallback(async (wav: ArrayBuffer) => {
    if (session.scenarioId === "scope" && session.source === "fixture") {
      setMine({ id: crypto.randomUUID(), bytes: wav });
      requestAnimationFrame(() => field.current?.focus());
      return null;
    }
    const began = performance.now(), t = await askTranscript(wav, { scenarioId: session.scenarioId, language: input, topics: state.topicsCovered, turn: state.turn }, viaOf(session));
    if (!t.text.trim()) return PROBLEMS.silent;
    setText(t.text); setFrom(null); setMine({ id: `mine-${crypto.randomUUID()}`, bytes: wav });
    setHeard({ raw: t.text, edited: false, languageCode: t.languageCode, durationSec: t.durationSec, source: t.source, hearMs: Math.round(performance.now() - began) });
    requestAnimationFrame(() => field.current?.focus());
    return null;
  }, [input, session, state.topicsCovered, state.turn]);
  const { status, problem, unread, meter, stop, cancel, again, left, clock, start: listen } = useRecorder(read);
  const start = useCallback(async () => { setMine(null); if (!(await listen())) field.current?.focus(); }, [listen]);
  useEffect(() => { onVoice?.(status); return () => onVoice?.("idle"); }, [status, onVoice]);

  // Space talks when nothing else has focus; Escape throws the recording away.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && status === "recording") { e.preventDefault(); cancel(); return; }
      const t = e.target as HTMLElement;
      if (sampleScope || e.code !== "Space" || e.repeat || busy || t.closest("button, a, input, textarea, select, dialog")) return;
      if (status === "recording") { e.preventDefault(); void stop(); } else if (status === "idle") { e.preventDefault(); void start(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, cancel, start, stop, status, sampleScope]);

  const send = async () => {
    const value = text.trim();
    if (!value || busy) return;
    if (from && placeholders(value).some((p) => from.gaps.includes(p))) { setUnfilled(true); field.current?.focus(); return; }
    const ok = await onSend({ text: value, input: heard ? "voice" : "text", ...(heard && { transcript: { ...heard, edited: heard.raw.trim() !== value } }), ...(from && { helped: true }) });
    if (ok) { setText(""); setHeard(null); setMine(null); }
  };
  const startFrom = (value: string, gaps: string[]) => { setText(value); setHeard(null); setFrom({ gaps }); setUnfilled(false); field.current?.focus(); };

  return (
    <div className={s.composer}>
      {problem && <Notice tone="error" action={unread ? <Button kind="secondary" onClick={() => void again(unread)}>Try again</Button> : undefined}>{problem}</Notice>}
      {unfilled && <Notice tone="error">Fill in the parts in [brackets] first. Only you know them.</Notice>}
      {helping && status !== "recording" && <Help session={session} state={state} previousLine={previousLine} draft={text} onUse={startFrom} onExplain={onExplain} onExample={isPlayable(input) ? () => startFrom(sampleReply({ scenarioId: session.scenarioId, language: input }, state), []) : undefined} />}
      {sampleScope && mode!=="challenge" && status==="idle" && !text && state.turn===0 && <button type="button" className={s.example} onClick={()=>startFrom(autoFocus?"I can show a prototype Friday. The full app needs a separate quote.":"Sure, we can get that in by Friday.",[])}>Try an editable example</button>}
      <form className={s.surface} data-voice={status} onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {status === "recording" ? (
          <div className={s.recording}>
            <Decor><canvas ref={meter} className={s.meter} /></Decor>
            <div className={s.row}>
              <button type="button" className={s.record} data-on onClick={() => void stop()} aria-label="Stop recording"><Icon name="stop" /><span>Stop</span></button>
              <span className="data" role="timer" aria-live={left <= 8 ? "polite" : "off"}>{clock}</span>
              <TextButton className={s.last} onClick={cancel}>Cancel</TextButton>
            </div>
          </div>
        ) : (
          <>
            <label htmlFor="reply" className="sr">Your reply</label>
            <textarea id="reply" ref={field} rows={2} maxLength={1200} value={text} lang={htmlLang(input)} disabled={status !== "idle"}
              placeholder={status === "asking" ? "Waiting for permission to use the microphone" : status === "reading" ? "Reading your recording" : sampleScope ? "Type the words you’d use" : "Speak, or type your reply"}
              onChange={(e) => { setText(e.target.value); setUnfilled(false); if (!e.target.value.trim()) setFrom(null); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
            <div className={s.row}>
              <button type="button" className={s.record} onClick={() => void start()} disabled={busy || status !== "idle"} aria-label={sampleScope?"Rehearse with local recording":heard ? "Record again" : "Speak your reply"}><Icon name="mic" /><span>{sampleScope?"Rehearse":heard ? "Again" : "Speak"}</span></button>
              {mode === "challenge" ? !heard && <span className={s.none}>No help in Challenge. Your review comes after.</span>
                : <button type="button" className={s.hint} aria-expanded={helping} disabled={busy || status !== "idle"} onClick={() => setHelping(!helping)} aria-label={helping ? "Hide help" : "Help me answer"}><Icon name="hint" /><span>{helping ? "Hide help" : <>Help<i> me answer</i></>}</span></button>}
              <Button type="submit" className={s.send} disabled={busy || !text.trim()}>Send<Icon name="up" /></Button>
            </div>
          </>
        )}
      </form>
      <div className={s.foot}>
        {sampleScope ? <p>{mine && <><PlayButton small id={mine.id} load={async () => mine.bytes} label="your recording" /> Hear yourself · </>}Sample · Rehearse records locally for playback. Type your reply. No live transcription.</p> : heard ? <p><SourceLabel source={heard.source}>{live ? "Written down by a model" : "Sample transcript"}</SourceLabel> {live ? "Check the words before you send." : "This is an example, not what you said. Edit it before you send."}{mine && <><PlayButton small id={mine.id} load={async () => mine.bytes} label="your recording" /> Hear yourself</>}</p>
          : <SourceLabel source={session.source} />}
      </div>
    </div>
  );
}
