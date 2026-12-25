import type { ReactNode } from "react";
import s from "./marks.module.css";

/** Small shared pieces with no data behind them, so any page can use them without loading storage or schemas. */
export const SourceLabel = ({ source = "fixture", children }: { source?: "live" | "recorded" | "fixture"; children?: ReactNode }) =>
  <span className={s.source} data-source={source}>{children ?? (source === "live" ? "Live" : source === "recorded" ? "Prerecorded" : "Fixture")}</span>;

export const PlayIcon = ({ on }: { on: boolean }) => <svg viewBox="0 0 16 16" aria-hidden="true">{on ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M3 1.5v13L14 8z" />}</svg>;
