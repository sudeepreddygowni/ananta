"use client";
import { Decor } from "@/components/Decor";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Notice, PlayButton, SourceLabel, TextButton } from "@/components/ui";
import { askTranscript, CallError } from "@/lib/api";
import { player } from "@/lib/player";
import { MAX_SECONDS, PROBLEMS, RecorderError, startRecording, type Recording } from "@/lib/recorder";
import { Help } from "@/features/assist/Help";
import { placeholders } from "@/features/assist/placeholders";
import { htmlLang, isPlayable, resolveLanguages } from "@/features/languages/registry";
import { Icon } from "@/components/icons";
import { modeOf } from "@/features/scenarios/data";
import { sampleReply } from "@/features/scenarios/samples";
import type { Language, ScenarioState, Session, UserReply } from "@/schemas";
import { viaOf } from "./useSession";
import s from "./Composer.module.css";

type Voice = { status: "idle" | "asking" | "recording" | "reading" } ;
type Props = { session: Session; state: ScenarioState; previousLine: string; busy: boolean; onSend: (r: UserReply) => Promise<boolean>; onExplain: (l: Language) => void; /** Tells the page what the microphone is doing. */ onVoice?: (v: Voice["status"]) => void; autoFocus: boolean };

export function Composer({ session, state, previousLine, busy, onSend, onExplain, onVoice, autoFocus }: Props) {
  const mode = modeOf(session), { input } = resolveLanguages(session);
  const [helping, setHelping] = useState(mode === "guided");
  // Set when the reply began as a suggestion. `gaps` are the facts it left for the person to fill in.
  const [from, setFrom] = useState<{ gaps: string[] } | null>(null);
  const [unfilled, setUnfilled] = useState(false);
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<Voice>({ status: "idle" });
  const [heard, setHeard] = useState<UserReply["transcript"] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [retry, setRetry] = useState<ArrayBuffer | null>(null);
  /** The last recording, kept in memory until the reply is sent, so the person can hear it. */
  const [mine, setMine] = useState<{ id: string; bytes: ArrayBuffer } | null>(null);
  const live = session.source === "live";
  const recording = useRef<Recording | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const meter = useRef<HTMLCanvasElement>(null);
  const canvasLevels = useRef<number[]>([]);
  useEffect(() => { onVoice?.(voice.status); return () => onVoice?.("idle"); }, [voice.status, onVoice]);

  useEffect(() => { if (autoFocus) field.current?.focus({ preventScroll: true }); }, [autoFocus]);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; recording.current?.cancel(); }; }, []);

  const read = useCallback(async (wav: ArrayBuffer) => {
    setVoice({ status: "reading" }); setProblem(null); setRetry(null);
    const began = performance.now();
    try {
      const t = await askTranscript(wav, { scenarioId: session.scenarioId, language: input, topics: state.topicsCovered, turn: state.turn }, viaOf(session));
      if (!t.text.trim()) { setProblem(PROBLEMS.silent); setVoice({ status: "idle" }); return; }
      setText(t.text); setFrom(null); setMine({ id: `mine-${crypto.randomUUID()}`, bytes: wav });
      setHeard({ raw: t.text, edited: false, languageCode: t.languageCode, durationSec: t.durationSec, source: t.source, hearMs: Math.round(performance.now() - began) });
      requestAnimationFrame(() => field.current?.focus());
    } catch (e) { setRetry(wav); setProblem(e instanceof CallError ? e.message : PROBLEMS.failed); }
    setVoice({ status: "idle" });
  }, [input, session, state.topicsCovered, state.turn]);

  const stop = useCallback(async () => {
    const r = recording.current;
    if (!r) return;
    recording.current = null;
    setVoice({ status: "reading" });
    try { await read(await r.stop()); }
    catch (e) { setVoice({ status: "idle" }); setProblem(PROBLEMS[e instanceof RecorderError ? e.problem : "failed"]); }
  }, [read]);

  // If the microphone is unplugged, keep what was said up to then.
  const stopRef = useRef(stop);
  useEffect(() => { stopRef.current = stop; }, [stop]);

  const cancel = useCallback(() => { recording.current?.cancel(); recording.current = null; setVoice({ status: "idle" }); }, []);

  const start = useCallback(async () => {
    player.stop();
    setProblem(null); setRetry(null); setMine(null); setVoice({ status: "asking" });
    try {
      const r = await startRecording();
      if (!here.current) { r.cancel(); return; } // the page was left while the browser was still asking
      recording.current = r; r.onLost = () => void stopRef.current(); canvasLevels.current = []; setSeconds(0); setVoice({ status: "recording" });
    }
    catch (e) { setVoice({ status: "idle" }); setProblem(PROBLEMS[e instanceof RecorderError ? e.problem : "failed"]); field.current?.focus(); }
  }, []);

  useEffect(() => {
    if (voice.status !== "recording") return;
    const began = performance.now();
    const timer = setInterval(() => {
      const t = (performance.now() - began) / 1000;
      setSeconds(t);
      if (t >= MAX_SECONDS) { void stop(); return; }
      canvasLevels.current.push(recording.current?.level() ?? 0);
      const c = meter.current, g = c?.getContext("2d");
      if (!c || !g) return;
      const d = Math.min(devicePixelRatio, 2);
      c.width = c.clientWidth * d; c.height = c.clientHeight * d;
      g.fillStyle = "#b3261e";
      const step = 5 * d, fit = Math.floor(c.width / step);
      canvasLevels.current.slice(-fit).forEach((v, i) => { const h = Math.max(2 * d, Math.min(1, v * 1.8) * c.height); g.fillRect(i * step, (c.height - h) / 2, 3 * d, h); });
    }, 60);
    return () => clearInterval(timer);
  }, [voice.status, stop]);

  // Space talks when nothing else has focus; Escape throws the recording away.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && recording.current) { e.preventDefault(); cancel(); return; }
      const t = e.target as HTMLElement;
      if (e.code !== "Space" || e.repeat || busy || t.closest("button, a, input, textarea, select, dialog")) return;
      if (recording.current) { e.preventDefault(); void stop(); } else if (voice.status === "idle") { e.preventDefault(); void start(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, cancel, start, stop, voice.status]);

  const send = async () => {
    const value = text.trim();
    if (!value || busy) return;
    if (from && placeholders(value).some((p) => from.gaps.includes(p))) { setUnfilled(true); field.current?.focus(); return; }
    const ok = await onSend({ text: value, input: heard ? "voice" : "text", ...(heard && { transcript: { ...heard, edited: heard.raw.trim() !== value } }), ...(from && { helped: true }) });
    if (ok) { setText(""); setHeard(null); setMine(null); }
  };
  const startFrom = (value: string, gaps: string[]) => { setText(value); setHeard(null); setFrom({ gaps }); setUnfilled(false); field.current?.focus(); };
  const left = Math.ceil(MAX_SECONDS - seconds);

  return (
    <div className={s.composer}>
      {problem && <Notice tone="error" action={retry ? <Button kind="secondary" onClick={() => void read(retry)}>Try again</Button> : undefined}>{problem}</Notice>}
      {unfilled && <Notice tone="error">Fill in the parts in [brackets] first. Only you know them.</Notice>}
      {helping && voice.status !== "recording" && <Help session={session} state={state} previousLine={previousLine} draft={text} onUse={startFrom} onExplain={onExplain} onExample={isPlayable(input) ? () => startFrom(sampleReply({ scenarioId: session.scenarioId, language: input }, state), []) : undefined} />}
      <form className={s.surface} data-voice={voice.status} onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {voice.status === "recording" ? (
          <div className={s.recording}>
            <Decor><canvas ref={meter} className={s.meter} /></Decor>
            <div className={s.row}>
              <button type="button" className={s.record} data-on onClick={() => void stop()} aria-label="Stop recording"><Icon name="stop" /><span>Stop</span></button>
              <span className="data" role="timer" aria-live={left <= 8 ? "polite" : "off"}>{left <= 8 ? `${left} s left` : `${Math.floor(seconds)} s`}</span>
              <TextButton className={s.last} onClick={cancel}>Cancel</TextButton>
            </div>
          </div>
        ) : (
          <>
            <label htmlFor="reply" className="sr">Your reply</label>
            <textarea id="reply" ref={field} rows={2} maxLength={1200} value={text} lang={htmlLang(input)} disabled={voice.status !== "idle"}
              placeholder={voice.status === "asking" ? "Waiting for permission to use the microphone" : voice.status === "reading" ? "Reading your recording" : "Speak, or type your reply"}
              onChange={(e) => { setText(e.target.value); setUnfilled(false); if (!e.target.value.trim()) setFrom(null); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
            <div className={s.row}>
              <button type="button" className={s.record} onClick={() => void start()} disabled={busy || voice.status !== "idle"} aria-label={heard ? "Record again" : "Speak your reply"}><Icon name="mic" /><span>{heard ? "Again" : "Speak"}</span></button>
              {mode === "challenge" ? !heard && <span className={s.none}>No help in Challenge. Your review comes after.</span>
                : <button type="button" className={s.hint} aria-expanded={helping} disabled={busy || voice.status !== "idle"} onClick={() => setHelping(!helping)} aria-label={helping ? "Hide help" : "Help me answer"}><Icon name="hint" /><span>{helping ? "Hide help" : <>Help<i> me answer</i></>}</span></button>}
              <Button type="submit" className={s.send} disabled={busy || !text.trim()}>Send<Icon name="up" /></Button>
            </div>
          </>
        )}
      </form>
      <div className={s.foot}>
        {heard ? <p><SourceLabel source={heard.source}>{live ? "Written down by a model" : "Fixture transcript"}</SourceLabel> {live ? "Check the words before you send." : "This is an example, not what you said. Edit it before you send."}{mine && <><PlayButton small id={mine.id} load={async () => mine.bytes} label="your recording" /> Hear yourself</>}</p>
          : <SourceLabel source={session.source} />}
      </div>
    </div>
  );
}
