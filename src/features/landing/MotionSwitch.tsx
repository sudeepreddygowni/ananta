"use client";
import { motion, usePaused } from "@/features/art/motion";

/** The artwork moves on its own, so there has to be a way to stop it. */
export function MotionSwitch({ className }: { className?: string }) {
  const paused = usePaused();
  return <button type="button" className={className} aria-pressed={paused} onClick={motion.toggle}>Pause motion</button>;
}
