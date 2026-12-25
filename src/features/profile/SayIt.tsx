"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Notice, TextButton } from "@/components/ui";
import { player } from "@/lib/player";
import { MAX_SECONDS, PROBLEMS, RecorderError, startRecording, type Recording } from "@/lib/recorder";
import s from "./About.module.css";

/** One recording about the person's work, up to 28 seconds. The clip stays in memory until it is sent, then it is dropped. */
export function SayIt({ disabled, onClip, onBusy }: { disabled: boolean; onClip: (wav: ArrayBuffer) => void; onBusy: (busy: boolean) => void }) {
  const [at, setAt] = useState<"idle" | "asking" | "recording">("idle"), [seconds, setSeconds] = useState(0), [level, setLevel] = useState(0), [problem, setProblem] = useState<string | null>(null);
  const recording = useRef<Recording | null>(null), here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; recording.current?.cancel(); }; }, []);
  const failed = (e: unknown) => setProblem(PROBLEMS[e instanceof RecorderError ? e.problem : "failed"].replace("Press Speak", "Press Say it").replace(/your reply/g, "your details"));
  const end = () => { recording.current = null; setAt("idle"); onBusy(false); };
  const stop = async () => { const r = recording.current; if (!r) return; end(); try { onClip(await r.stop()); } catch (e) { failed(e); } };
  const last = useRef(stop);
  useEffect(() => { last.current = stop; });
  const start = async () => {
    player.stop(); setProblem(null); setSeconds(0); setAt("asking"); onBusy(true);
    try {
      const r = await startRecording();
      if (!here.current) { r.cancel(); return; }
      recording.current = r; r.onLost = () => void last.current(); setAt("recording");
    } catch (e) { end(); failed(e); }
  };
  useEffect(() => {
    if (at !== "recording") return;
    const began = performance.now(), timer = setInterval(() => { const t = (performance.now() - began) / 1000; setSeconds(t); setLevel(recording.current?.level() ?? 0); if (t >= MAX_SECONDS) void last.current(); }, 100);
    return () => clearInterval(timer);
  }, [at]);
  const left = Math.ceil(MAX_SECONDS - seconds);
  return (
    <>
      {at === "recording" ? (
        <div className={s.recording} role="group" aria-label="Recording">
          <Button onClick={() => void stop()}>Stop recording</Button>
          <meter min={0} max={1} value={Math.min(1, level * 1.8)} aria-label="Microphone level" />
          <span className="data" role="timer" aria-live={left <= 8 ? "polite" : "off"}>{left} s left</span>
          <TextButton onClick={() => { recording.current?.cancel(); end(); }}>Cancel</TextButton>
        </div>
      ) : <Button kind="secondary" disabled={disabled || at === "asking"} onClick={() => void start()}>{at === "asking" ? "Waiting for permission" : "Say it"}</Button>}
      {problem && <div className={s.wide}><Notice tone="error">{problem}</Notice></div>}
    </>
  );
}
