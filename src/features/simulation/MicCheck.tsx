"use client";
import { useEffect, useRef, useState } from "react";
import { Notice, PlayButton, TextButton } from "@/components/ui";
import { player } from "@/lib/player";
import { PROBLEMS, RecorderError, startRecording, type Recording } from "@/lib/recorder";

const SECONDS = 3;
/** Records three seconds and plays them back. The clip stays in memory and goes nowhere. */
export function MicCheck() {
  const [at, setAt] = useState<"idle" | "asking" | "listening" | "done">("idle");
  const [level, setLevel] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [clip, setClip] = useState<ArrayBuffer | null>(null);
  const recording = useRef<Recording | null>(null), here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; recording.current?.cancel(); player.stop(); }; }, []);

  const check = async () => {
    player.stop(); setProblem(null); setClip(null); setAt("asking");
    try {
      const r = await startRecording();
      if (!here.current) { r.cancel(); return; }
      recording.current = r; setAt("listening");
      const meter = setInterval(() => setLevel(r.level()), 80);
      await new Promise((ok) => setTimeout(ok, SECONDS * 1000));
      clearInterval(meter); recording.current = null;
      if (!here.current) return;
      setClip(await r.stop()); setAt("done");
    } catch (e) { recording.current = null; setAt("idle"); setProblem(PROBLEMS[e instanceof RecorderError ? e.problem : "failed"]); }
  };
  return (
    <div role="group" aria-label="Microphone check" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 16px" }}>
      {at === "listening" ? <><p role="status">Say something. This takes {SECONDS} seconds.</p><meter min={0} max={1} value={Math.min(1, level * 1.8)} aria-label="Microphone level" /></>
        : <TextButton onClick={() => void check()} disabled={at === "asking"}>{at === "asking" ? "Waiting for permission" : at === "done" ? "Check again" : "Check your microphone"}</TextButton>}
      {at === "done" && clip && <><PlayButton small id="mic-check" load={async () => clip} label="your recording" /><p role="status">We heard you. Play it to be sure.</p></>}
      {problem && <Notice tone="error">{problem}</Notice>}
    </div>
  );
}
