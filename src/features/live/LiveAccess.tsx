"use client";
import { useId, useState } from "react";
import { Button, Notice, SourceLabel, TextButton } from "@/components/ui";
import { CallError } from "@/lib/api";
import { enter, leave } from "@/lib/live";
import type { AccessStatus } from "@/schemas";
import s from "./LiveAccess.module.css";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** Swaps a code for live access. Shows nothing while live conversations are closed to everyone. */
export function LiveAccess({ access }: { access: AccessStatus }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const id = useId();
  if (!access.available) return null;
  const run = async (work: () => Promise<void>) => {
    setBusy(true); setProblem(null);
    try { await work(); setCode(""); } catch (e) { setProblem(e instanceof CallError && e.code === "unauthorised" ? "That code isn't right, or it has been switched off." : e instanceof CallError ? e.message : "That didn't work. Try again."); }
    setBusy(false);
  };
  if (access.active) return (
    <div className={s.live}>
      <p><SourceLabel source="live">Live</SourceLabel> Open until {time(access.expiresAt!)}. {access.creditsLeft} credits left{access.kind === "research" ? " for research" : ""}.</p>
      <TextButton onClick={() => void run(leave)} disabled={busy}>Leave live mode</TextButton>
    </div>
  );
  return (
    <form className={s.live} onSubmit={(e) => { e.preventDefault(); void run(() => enter(code)); }}>
      <label htmlFor={id}>Live access code</label>
      <input id={id} type="password" autoComplete="off" maxLength={200} value={code} onChange={(e) => setCode(e.target.value)} />
      <Button type="submit" kind="secondary" disabled={busy || !code.trim()}>{busy ? "Checking" : "Go live"}</Button>
      {!problem && <p className="quiet">With a code, real Sarvam models hear, answer and speak. Without one, you get the sample version.</p>}
      {problem && <Notice tone="error">{problem}</Notice>}
    </form>
  );
}
