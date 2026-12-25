"use client";
import { useSyncExternalStore } from "react";
import { parseWav, peaks } from "./wav";

export type PlayerState = { key: string | null; status: "idle" | "loading" | "playing" | "paused" | "blocked"; time: number; duration: number; rate: number };

/** One player for the whole app, so two clips can never talk over each other. */
let audio: HTMLAudioElement | null = null;
let url: string | null = null;
let levels: { at: number[]; perSec: number } | null = null;
let state: PlayerState = { key: null, status: "idle", time: 0, duration: 0, rate: 1 };
let ended: (() => void) | null = null;
let ticket = 0;
let volume = 1;
const listeners = new Set<() => void>();
const set = (s: Partial<PlayerState>) => { state = { ...state, ...s }; listeners.forEach((l) => l()); };

function element(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "auto";
  audio.volume = volume;
  let frame = 0;
  const follow = () => { if (!audio || audio.paused) return; set({ time: audio.currentTime }); frame = requestAnimationFrame(follow); };
  audio.addEventListener("playing", () => { set({ status: "playing" }); cancelAnimationFrame(frame); follow(); });
  audio.addEventListener("pause", () => { if (state.status === "playing") set({ status: "paused", time: audio!.currentTime }); });
  audio.addEventListener("ended", () => { set({ status: "paused", time: 0 }); audio!.currentTime = 0; const done = ended; ended = null; done?.(); });
  return audio;
}

function unload() {
  audio?.pause();
  // Let go of the clip before its address is released: WebKit reports an error if it is still reading.
  if (audio && url) { audio.removeAttribute("src"); audio.load(); }
  // Letting go is not instant there, so the address outlives the clip by a moment.
  if (url) { const old = url; setTimeout(() => URL.revokeObjectURL(old), 3000); }
  url = null; levels = null; ended = null;
}

export const player = {
  /** Loads if needed, then plays. `from` sets where to start: a kept position when switching between two versions of a line, or 0 to play from the start. */
  async play(key: string, load: () => Promise<ArrayBuffer>, o: { from?: number; onEnd?: () => void } = {}) {
    const el = element(), mine = ++ticket;
    if (state.key !== key || !url) {
      unload();
      set({ key, status: "loading", time: o.from ?? 0, duration: 0 });
      let bytes: ArrayBuffer;
      try { bytes = await load(); } catch (e) { if (mine === ticket) set({ key: null, status: "idle" }); throw e; }
      if (mine !== ticket) return;
      const wav = parseWav(bytes);
      levels = wav && { at: peaks(wav.samples, Math.ceil(wav.durationSec * 30)), perSec: 30 };
      url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      el.src = url;
      set({ duration: wav?.durationSec ?? 0 });
      if (o.from) el.currentTime = Math.min(o.from, state.duration);
    } else if (o.from !== undefined) { el.currentTime = Math.min(o.from, state.duration); set({ time: el.currentTime }); }
    ended = o.onEnd ?? null;
    el.playbackRate = state.rate;
    try { await el.play(); } catch (e) { if (mine === ticket && (e as Error).name !== "AbortError") set({ status: "blocked" }); }
  },
  pause() { ticket++; ended = null; audio?.pause(); if (state.status === "loading") set({ key: null, status: "idle" }); },
  stop() { ticket++; unload(); if (state.key) set({ key: null, status: "idle", time: 0, duration: 0 }); },
  seek(t: number) { if (!audio || !url) return; audio.currentTime = t; set({ time: t }); },
  setRate(rate: number) { if (audio) audio.playbackRate = rate; set({ rate }); },
  /** From 0 to 1. Phones may ignore it and use their own buttons. */
  setVolume(v: number) { volume = Math.min(1, Math.max(0, v)); if (audio) audio.volume = volume; },
  /** How loud the clip is right now, measured from its samples. */
  level: () => (levels && state.status === "playing" && audio ? (levels.at[Math.floor(audio.currentTime * levels.perSec)] ?? 0) : 0),
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};

const server: PlayerState = { key: null, status: "idle", time: 0, duration: 0, rate: 1 };
export const usePlayer = () => useSyncExternalStore(player.subscribe, player.get, () => server);
/** Re-renders only when this clip's own state changes. */
export const useClip = (key: string | null) => {
  const s = usePlayer();
  return key !== null && s.key === key ? s : null;
};
/** The listening speed alone, so a screen that shows it is not drawn again sixty times a second. */
export const useRate = () => useSyncExternalStore(player.subscribe, () => state.rate, () => 1);
