import type { ReactNode } from "react";

/** One family: a 20-unit box, 1.5 lines, round ends. Decorative, so the words beside them carry the meaning. */
const PATHS = {
  discover: <><circle cx="10" cy="10" r="7.25" /><path d="M12.9 7.1 11.3 11.3 7.1 12.9 8.7 8.7z" /></>,
  sayback: <><path d="M3 4h14v9.5H9.5L6 16.75V13.5H3z" /><path d="m7.25 8.75 2 2 3.75-4" /></>,
  prepare: <><path d="M16.9 8.4A7.25 7.25 0 1 1 13.4 3.6" /><path d="m7 9.5 3 3 7-7.75" /></>,
  sessions: <path d="M3 5.5h14M3 10h14M3 14.5h8" />,
  lab: <path d="M3 8.5v3M6.5 5.5v9M10 3v14M13.5 6.5v7M17 8.5v3" />,
  research: <><path d="M5 2.75h7l3.25 3.25v11.25H5z" /><path d="M7.75 9h4.75M7.75 12.5h4.75" /></>,
  settings: <><path d="M3 6h7.5M14.5 6H17M3 14h2.5M9.5 14H17" /><circle cx="12.5" cy="6" r="2" /><circle cx="7.5" cy="14" r="2" /></>,
  help: <><circle cx="10" cy="10" r="7.25" /><path d="M8 8a2 2 0 1 1 2.7 1.9c-.5.2-.7.6-.7 1.1v.4M10 13.9v.1" /></>,
  panel: <><rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2" /><path d="M7.75 3.75v12.5" /></>,
  menu: <path d="M3 6.5h14M3 13.5h14" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  arrow: <path d="M4 10h12M11 5l5 5-5 5" />,
  up: <path d="M10 16V4M5 9l5-5 5 5" />,
  mic: <><rect x="7.25" y="2.75" width="5.5" height="9" rx="2.75" /><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.25" /></>,
  stop: <rect x="5.5" y="5.5" width="9" height="9" rx="1.5" />,
  down: <path d="m5.5 8 4.5 4.5L14.5 8" />,
  replay: <><path d="M4.5 10a5.75 5.75 0 1 0 1.9-4.25" /><path d="M4.25 3v3.25H7.5" /></>,
  download: <path d="M10 3v9.5M6 8.75l4 4 4-4M3.75 16.5h12.5" />,
  compare: <path d="M6 4v12M3 7v6M9 7v6M14 4v12M11.5 8v4M17 8v4" />,
  blind: <><path d="M3 10s2.6-4.75 7-4.75S17 10 17 10s-2.6 4.75-7 4.75S3 10 3 10z" /><path d="m4 16 12-12" /></>,
  headphones: <><path d="M3.75 13v-2.75a6.25 6.25 0 0 1 12.5 0V13" /><rect x="3" y="11.5" width="3.5" height="5" rx="1.25" /><rect x="13.5" y="11.5" width="3.5" height="5" rx="1.25" /></>,
  results: <path d="m3 6 1.5 1.5L7 5M3 13l1.5 1.5L7 12M10 6.5h7M10 13.5h7" />,
  home: <path d="M3.25 9 10 3.25 16.75 9v7.5h-4.5V12h-4.5v4.5h-4.5z" />,
  gauge: <><rect x="1.5" y="1.5" width="17" height="17" rx="4.5" /><path d="M6 13.5a5 5 0 0 1 4.6-6.4M14.2 9.2a5 5 0 0 1 .3 4.3M9.8 12.5l3.4-4.6" /></>,
  wavebox: <><rect x="1.5" y="1.5" width="17" height="17" rx="4.5" /><path d="M5.5 9v2M8.5 7v6M11.5 7.75v4.5M14.5 9v2" /></>,
  volume: <><rect x="1.5" y="1.5" width="17" height="17" rx="4.5" /><path d="M5.25 8.4v3.2h1.7L9.4 13.8V6.2L7 8.4zM12.2 8.3a2.5 2.5 0 0 1 0 3.4M14.2 6.7a4.8 4.8 0 0 1 0 6.6" /></>,
  sliders: <path d="M1.5 4h5M10 4h8.5M10 1.5v5M1.5 10h10M15 10h3.5M11.5 7.5v5M1.5 16h3M8 16h10.5M8 13.5v5" />,
  check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
  hint: <><path d="M7.5 14.5h5M8.25 17h3.5" /><path d="M7.5 12.2A5 5 0 1 1 12.5 12.2c-.5.4-.6.8-.6 1.3H8.1c0-.5-.1-.9-.6-1.3z" /></>,
  sound: <><path d="M3 8v4h2.75L9.5 15.5v-11L5.75 8z" /><path d="M12.5 7.5a3.6 3.6 0 0 1 0 5M14.75 5.25a6.7 6.7 0 0 1 0 9.5" /></>,
  fork: <><path d="M6 3v5c0 4 8 2 8 7v2M6 8v9" /></>,
  career: <><rect x="2.75" y="6.25" width="14.5" height="10" rx="1.5" /><path d="M7.25 6.25v-2.5h5.5v2.5M2.75 10.75h14.5" /></>,
  negotiation: <path d="M3 7h10.5M10.5 4l3 3-3 3M17 13H6.5M9.5 10l-3 3 3 3" />,
  education: <path d="M10 4 2 8l8 4 8-4zM5 9.75V14c2.8 2.2 7.2 2.2 10 0V9.75" />,
  business: <path d="M3 16.75h14M4.5 13.5V10M8.25 13.5V7M12 13.5V9M15.75 13.5V4" />,
  everyday: <path d="M3 4h9.5v7H7l-3 2.5V11H3zM15 8h2v7h-1v2.25L13 15H9.5v-1.5" />,
  speaking: <><path d="M4 8.5h12l-1.5 8.25h-9zM10 8.5V4.75" /><circle cx="10" cy="3.5" r="1.25" /></>,
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof PATHS;
/** Drawn to the edge of the box. The others keep a margin of two units, which the Lab's small sizes trim. */
const FULL: readonly string[] = ["home", "gauge", "wavebox", "volume", "sliders"];
/** The Voice Lab's icons: the same drawings, with a line of 1.3 px at any size. */
export const FineIcon = ({ name, size = 16 }: { name: IconName; size?: number }) => { const full = FULL.includes(name); return <svg viewBox={full ? "0 0 20 20" : "2 2 16 16"} width={size} height={size} fill="none" stroke="currentColor" strokeWidth={(((full ? 20 : 16) / size) * 1.3).toFixed(2)} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>{PATHS[name]}</svg>; };
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>{PATHS[name]}</svg>
);
