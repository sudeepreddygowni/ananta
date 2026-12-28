import type { ReactNode } from "react";

/** The approved prototype's icons: a 20-unit box, 1.5 lines, round ends. Decorative, because the words beside them carry the meaning. */
const PATHS = {
  quantity: <path d="m3 7 7-3.5L17 7l-7 3.5zM3 10.5l7 3.5 7-3.5M3 14l7 3.5 7-3.5" />,
  size: <><rect x="2.5" y="6.5" width="15" height="7" rx="1" /><path d="M6 6.5v3M9 6.5v4M12 6.5v3M15 6.5v4" /></>,
  time: <><circle cx="10" cy="10" r="7.25" /><path d="M10 5.75V10l3 2" /></>,
  item: <path d="M4 4.5h12v11H4zM4 8h12M7.5 8v7.5" />,
  dont: <><circle cx="10" cy="10" r="7.25" /><path d="m5 5 10 10" /></>,
  place: <><path d="M10 17s5.5-5 5.5-9a5.5 5.5 0 0 0-11 0c0 4 5.5 9 5.5 9z" /><circle cx="10" cy="8" r="1.9" /></>,
  condition: <><path d="M5 3.5v13M5 7h6a3 3 0 0 1 3 3v2.5" /><path d="m11.25 10.5 2.75 2.75 2.75-2.75" /></>,
  words: <path d="M4 6h12M4 10h12M4 14h7" />,
  mic: <><rect x="7.25" y="2.75" width="5.5" height="9" rx="2.75" /><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.25" /></>,
  done: <rect x="5.5" y="5.5" width="9" height="9" rx="1.5" />,
  sound: <><path d="M3 8v4h2.75L9.5 15.5v-11L5.75 8z" /><path d="M12.5 7.5a3.6 3.6 0 0 1 0 5M14.75 5.25a6.7 6.7 0 0 1 0 9.5" /></>,
  check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
  ask: <><circle cx="10" cy="10" r="7.25" /><path d="M8 8a2 2 0 1 1 2.7 1.9c-.5.2-.7.6-.7 1.1v.4M10 13.9v.1" /></>,
  differ: <path d="M4.5 7.5h11M4.5 12.5h11M12.5 4l-5 12" />,
  edit: <path d="M4 16h3l8.5-8.5-3-3L4 13z" />,
  one: <><circle cx="10" cy="6.5" r="3" /><path d="M4 17c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /></>,
  two: <><circle cx="6.75" cy="7" r="2.6" /><circle cx="13.5" cy="7" r="2.6" /><path d="M1.75 16.5c0-3 2.2-4.75 5-4.75 1.4 0 2.6.4 3.4 1.2.8-.8 2-1.2 3.4-1.2 2.7 0 4.7 1.75 4.7 4.75" /></>,
  phone: <><rect x="2.5" y="4" width="7" height="12.5" rx="1.5" /><path d="M12 10.25h5.5M14.75 7.5l2.75 2.75L14.75 13" /></>,
} satisfies Record<string, ReactNode>;
export type MarkName = keyof typeof PATHS;
export const Mark = ({ name, size = 20 }: { name: MarkName; size?: number }) => <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;
