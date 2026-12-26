"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CallError } from "@/lib/api";
import { player } from "@/lib/player";
import { MAX_SECONDS, PROBLEMS, RecorderError, startRecording, type Recording } from "@/lib/recorder";

const itsMessage = (e: CallError) => e.message;
export type RecorderStatus = "idle" | "asking" | "recording" | "reading";
/**
 * One recording at a time, from the microphone to words. `read` gets the sound and returns what is wrong with it, or null.
 * When reading fails the sound is kept, so the person needn't say it again.
 */
export function useRecorder(read: (wav: ArrayBuffer) => Promise<string | null>, explain: (e: CallError) => string = itsMessage) {
  const [status, setStatus] = useState<RecorderStatus>("idle"), [problem, setProblem] = useState<string | null>(null), [seconds, setSeconds] = useState(0), [unread, setUnread] = useState<ArrayBuffer | null>(null);
  const recording = useRef<Recording | null>(null), meter = useRef<HTMLCanvasElement>(null), levels = useRef<number[]>([]), here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; recording.current?.cancel(); }; }, []);

  const turnIntoWords = useCallback(async (wav: ArrayBuffer) => {
    setStatus("reading"); setProblem(null); setUnread(null);
    try { setProblem(await read(wav)); } catch (e) { setUnread(wav); setProblem(e instanceof CallError ? explain(e) : PROBLEMS.failed); }
    setStatus("idle");
  }, [read, explain]);

  const stop = useCallback(async () => {
    const r = recording.current;
    if (!r) return;
    recording.current = null;
    setStatus("reading");
    try { await turnIntoWords(await r.stop()); }
    catch (e) { setStatus("idle"); setProblem(PROBLEMS[e instanceof RecorderError ? e.problem : "failed"]); }
  }, [turnIntoWords]);

  // If the microphone is unplugged, keep what was said up to then.
  const stopRef = useRef(stop);
  useEffect(() => { stopRef.current = stop; }, [stop]);

  const cancel = useCallback(() => { recording.current?.cancel(); recording.current = null; setStatus("idle"); }, []);

  /** False when there is no microphone to use, and then `problem` says why. */
  const start = useCallback(async () => {
    player.stop();
    setProblem(null); setUnread(null); setStatus("asking");
    try {
      const r = await startRecording();
      if (!here.current) { r.cancel(); return true; } // the page was left while the browser was still asking
      recording.current = r; r.onLost = () => void stopRef.current(); levels.current = []; setSeconds(0); setStatus("recording");
      return true;
    } catch (e) { setStatus("idle"); setProblem(PROBLEMS[e instanceof RecorderError ? e.problem : "failed"]); return false; }
  }, []);

  // The clock follows the recording and nothing else: starting it over on a new render would undo the limit.
  useEffect(() => {
    if (status !== "recording") return;
    const began = performance.now();
    const timer = setInterval(() => {
      const t = (performance.now() - began) / 1000;
      setSeconds(t);
      if (t >= MAX_SECONDS) { void stopRef.current(); return; }
      levels.current.push(recording.current?.level() ?? 0);
      const c = meter.current, g = c?.getContext("2d");
      if (!c || !g) return;
      const d = Math.min(devicePixelRatio, 2);
      c.width = c.clientWidth * d; c.height = c.clientHeight * d;
      g.fillStyle = "#b3261e";
      const step = 5 * d, fit = Math.floor(c.width / step);
      levels.current.slice(-fit).forEach((v, i) => { const h = Math.max(2 * d, Math.min(1, v * 1.8) * c.height); g.fillRect(i * step, (c.height - h) / 2, 3 * d, h); });
    }, 60);
    return () => clearInterval(timer);
  }, [status]);

  const left = Math.ceil(MAX_SECONDS - seconds);
  return { status, problem, unread, meter, start, stop, cancel, again: turnIntoWords, left, clock: left <= 8 ? `${left} s left` : `${Math.floor(seconds)} s` };
}
