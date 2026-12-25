"use client";
import { encodeWav } from "./wav";

export const MAX_SECONDS = 28;
export const MIN_SECONDS = 0.6;
export type RecorderProblem = "denied" | "dismissed" | "system" | "no-device" | "in-use" | "unsupported" | "too-short" | "silent" | "failed";
export class RecorderError extends Error { constructor(readonly problem: RecorderProblem) { super(problem); } }

export const PROBLEMS: Record<RecorderProblem, string> = {
  denied: "The microphone is blocked. Allow it in your browser's site settings, or type your reply.",
  dismissed: "The question about your microphone was closed. Press Speak again and choose Allow, or type your reply.",
  system: "Your computer is blocking this browser's microphone. On a Mac, turn it on in System Settings, Privacy & Security, Microphone, then restart the browser. You can also type your reply.",
  "no-device": "No microphone was found. Connect one, or type your reply.",
  "in-use": "Another app is using the microphone. Close it and try again, or type your reply.",
  unsupported: "This browser can't record here. Type your reply.",
  "too-short": "That was too short to hear. Press Speak and try again.",
  silent: "Nothing was heard. Check your microphone, then try again.",
  failed: "The recording could not be read. Try again, or type your reply.",
};

export type Recording = { /** Called when the microphone goes away by itself: unplugged, or blocked in the browser. */ onLost?: () => void; level: () => number; stop: () => Promise<ArrayBuffer>; cancel: () => void };

/** Browsers use one error name for three cases, and only the message tells them apart. An unknown message counts as blocked. */
export const problemOf = (e: unknown): RecorderProblem => {
  const name = e instanceof DOMException ? e.name : "", message = e instanceof DOMException ? e.message : "";
  if (name === "NotAllowedError" && /dismissed/i.test(message)) return "dismissed";
  if (name === "NotAllowedError" && /by system/i.test(message)) return "system";
  return name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" ? "no-device" : name === "NotReadableError" ? "in-use" : "failed";
};

/** Asks for the microphone only when called. The recording stays in memory and becomes 16 kHz mono WAV. */
export async function startRecording(): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new RecorderError("unsupported");
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
  catch (e) { throw new RecorderError(problemOf(e)); }

  try { return capture(stream); }
  catch { stream.getTracks().forEach((t) => t.stop()); throw new RecorderError("unsupported"); } // never leave the microphone on
}

function capture(stream: MediaStream): Recording {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  context.createMediaStreamSource(stream).connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.start(250);
  const release = () => { stream.getTracks().forEach((t) => t.stop()); void context.close().catch(() => {}); };
  const recording: Recording = {
    level() { analyser.getFloatTimeDomainData(buffer); return Math.min(1, buffer.reduce((m, v) => Math.max(m, Math.abs(v)), 0)); },
    cancel() { recorder.ondataavailable = null; if (recorder.state !== "inactive") recorder.stop(); release(); },
    async stop() {
      if (recorder.state !== "inactive") await new Promise<void>((done) => { recorder.onstop = () => done(); recorder.stop(); });
      release();
      return toWav(new Blob(chunks, { type: recorder.mimeType }));
    },
  };

  stream.getAudioTracks()[0]?.addEventListener("ended", () => recording.onLost?.());
  return recording;
}

async function toWav(blob: Blob): Promise<ArrayBuffer> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try { decoded = await context.decodeAudioData(await blob.arrayBuffer()); } catch { throw new RecorderError("failed"); } finally { void context.close().catch(() => {}); }
  if (decoded.duration < MIN_SECONDS) throw new RecorderError("too-short");
  const offline = new OfflineAudioContext(1, Math.ceil(Math.min(decoded.duration, MAX_SECONDS) * 16000), 16000);
  const source = offline.createBufferSource();
  source.buffer = decoded; source.connect(offline.destination); source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  if (samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) < 0.008) throw new RecorderError("silent");
  return encodeWav(samples, 16000);
}
