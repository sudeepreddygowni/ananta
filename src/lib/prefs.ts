import { useSyncExternalStore } from "react";

/** Small choices kept in this browser. The server never sees them. */
const listeners = new Set<() => void>();
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export function savePref(key: string, value: string | null) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch {}
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); window.addEventListener("storage", l); return () => { listeners.delete(l); window.removeEventListener("storage", l); }; };
export const usePref = (key: string) => useSyncExternalStore(subscribe, () => read(key), () => null);
