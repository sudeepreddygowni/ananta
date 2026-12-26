"use client";
import { SourceLabel } from "@/components/ui";
import { LiveAccess } from "@/features/live/LiveAccess";
import { useAccess } from "@/features/live/useAccess";
import { savePref, usePref } from "@/lib/prefs";
import type { AccessStatus } from "@/schemas";
import s from "./LiveBar.module.css";

const AGREED = "ananta.prepare.live";
export type LiveMode = { access: AccessStatus; /** Live AI is open here, and they agreed to use it. */ on: boolean; /** They were using it, and it has closed. */ ended: boolean; agree: (yes: boolean) => void };
/** Whether models may be used for a preparation. Agreeing counts for one visit: a new code asks again. */
export function useLiveMode(): LiveMode {
  const access = useAccess(), agreed = usePref(AGREED);
  return { access, on: access.active && agreed !== null && agreed === access.expiresAt, ended: access.available && !access.active && agreed !== null, agree: (yes) => savePref(AGREED, yes ? access.expiresAt : null) };
}

/** Nothing at all where live AI is closed to everyone, as on the public site. */
export function LiveBar({ live: { access, on, ended, agree } }: { live: LiveMode }) {
  if (!access.available) return null;
  return (
    <section className={s.bar} data-on={on || undefined} aria-label="Live AI">
      {ended && <p role="status">Live AI has closed. What you wrote is saved. Until you enter your code again, notes come from fixed rules.</p>}
      {access.active && !on && <p><SourceLabel source="live">Live</SourceLabel> It can suggest lines, say your own lines aloud, write down what you say, and give notes. For that, what you write here, your answers and your voice go to Sarvam AI. Don&apos;t use real names or private details.</p>}
      {access.active && <label className={s.agree}><input type="checkbox" checked={on} onChange={(e) => agree(e.target.checked)} /><span>I agree to send these to Sarvam AI</span></label>}
      {(on || !access.active) && <LiveAccess access={access} />}
    </section>
  );
}
