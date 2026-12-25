import { player } from "@/lib/player";

/** Sound choices, kept in this browser only. */
const SOUND = "ananta.sound", VOLUME = "ananta.volume";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
export const readSound = () => get(SOUND) !== "off";
export const saveSound = (on: boolean) => put(SOUND, on ? "on" : "off");
export const readVolume = () => { const v = get(VOLUME), n = Number(v); return v !== null && n >= 0 && n <= 1 ? n : 1; };
export const saveVolume = (v: number) => { player.setVolume(v); put(VOLUME, String(v)); };
