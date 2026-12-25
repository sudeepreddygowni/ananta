import type { AccessStatus } from "@/schemas";

/** What this visitor may do. Closed until the server says otherwise. The page only shows it: the server checks every request itself. */
const CLOSED: AccessStatus = { available: false, active: false, expiresAt: null, kind: null, creditsLeft: null };
let state = CLOSED;
const listeners = new Set<() => void>();
export const setAccess = (s: AccessStatus | null) => { state = s ?? CLOSED; listeners.forEach((l) => l()); };
export const access = {
  get: () => state,
  server: () => CLOSED,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  spent(milli: number) { if (state.creditsLeft !== null) setAccess({ ...state, creditsLeft: Math.max(0, Math.round(state.creditsLeft * 1000 - milli) / 1000) }); },
  ended() { if (state.active) setAccess({ ...CLOSED, available: state.available }); },
};
