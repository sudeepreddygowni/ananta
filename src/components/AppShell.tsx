"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { usePaused } from "@/features/art/motion";
import { useAccess } from "@/features/live/useAccess";
import { savePref, usePref } from "@/lib/prefs";
import { Header } from "./Header";
import { Icon, type IconName } from "./icons";
import { HorizonMark } from "./Logo";
import s from "./AppShell.module.css";

type Item = { href: string; label: string; icon: IconName; also?: RegExp };
const NAV: { title: string; items: Item[] }[] = [
  { title: "Practise", items: [{ href: "/check", label: "Say it back", icon: "sayback" }, { href: "/prepare", label: "Prepare", icon: "prepare" }, { href: "/scenarios", label: "Conversations", icon: "discover" }, { href: "/sessions", label: "Your sessions", icon: "sessions", also: /^\/(simulation|review)\// }] },
  { title: "Experiment", items: [{ href: "/lab", label: "Voice Lab", icon: "lab" }, { href: "/research", label: "Research", icon: "research" }] },
  { title: "System", items: [{ href: "/settings", label: "Settings", icon: "settings" }, { href: "/help", label: "Help and accessibility", icon: "help" }] },
];

function Links({ path, onGo }: { path: string; onGo?: () => void }) {
  return NAV.map((g) => (
    <div key={g.title} className={s.group}>
      <p className={s.heading} id={`nav-${g.title}`}>{g.title}</p>
      <ul aria-labelledby={`nav-${g.title}`}>
        {g.items.map((i) => (
          <li key={i.href}><Link href={i.href} onClick={onGo} className={s.item} aria-current={path.startsWith(i.href) || i.also?.test(path) ? "page" : undefined}><Icon name={i.icon} /><span className={s.text}>{i.label}</span></Link></li>
        ))}
      </ul>
    </div>
  ));
}

function Status() {
  const { active, creditsLeft } = useAccess();
  return <p className={s.status} data-live={active || undefined}><i aria-hidden="true" /><span className={s.text}>{active ? `Live. ${creditsLeft} credits left` : "Sample version"}</span></p>;
}

/** The working side of Ananta. The landing page keeps its own header, and people taking a listening test see neither. */
export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname(), sim = path.startsWith("/simulation/"), key = sim ? "ananta.sidebar.simulation" : "ananta.sidebar", saved = usePref(key);
  const closed = saved ? saved === "closed" : sim, paused = usePaused(), drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => { document.documentElement.toggleAttribute("data-still", paused); }, [paused]);
  if (path === "/") return <><Header />{children}</>;
  // The Voice Lab draws its own frame, see features/lab/Frame.tsx.
  if (path === "/lab" || path.startsWith("/lab/")) return children;
  const here = NAV.flatMap((g) => g.items).find((i) => path.startsWith(i.href) || i.also?.test(path));
  return (
    <div className={s.shell} data-closed={closed || undefined}>
      <aside className={s.side}>
        <div className={s.top}>
          <Link href="/" className={s.mark} aria-label="Ananta home"><HorizonMark /><span className={s.text}>Ananta</span></Link>
          <button type="button" className={s.toggle} aria-expanded={!closed} aria-label={closed ? "Open the sidebar" : "Close the sidebar"} onClick={() => savePref(key, closed ? "open" : "closed")}><Icon name="panel" /></button>
        </div>
        <nav aria-label="Main"><Links path={path} /></nav>
        <Status />
      </aside>
      <header className={s.bar}>
        <button type="button" className={s.toggle} aria-label="Open the menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Icon name="menu" /></button>
        <Link href="/" className={s.mark} aria-label="Ananta home"><HorizonMark /><span>Ananta</span></Link>
        <span className={s.where}>{here?.label}</span>
      </header>
      <dialog ref={drawer} className={s.drawer} aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div>
          <div className={s.top}><span className={s.mark}><HorizonMark />Ananta</span><button type="button" className={s.toggle} aria-label="Close the menu" onClick={() => drawer.current?.close()}><Icon name="close" /></button></div>
          <nav aria-label="Menu"><Links path={path} onGo={() => drawer.current?.close()} /></nav>
          <Status />
        </div>
      </dialog>
      <div className={s.body}>{children}</div>
    </div>
  );
}
