import type { ReactNode } from "react";

/** One family: a 20-unit box, 1.5 lines, round ends. Decorative, so the words beside them carry the meaning. */
const PATHS = {
  discover: <><circle cx="10" cy="10" r="7.25" /><path d="M12.9 7.1 11.3 11.3 7.1 12.9 8.7 8.7z" /></>,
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
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>{PATHS[name]}</svg>
);
