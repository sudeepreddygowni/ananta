"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useRef, type ReactNode } from "react";
import { FineIcon, type IconName } from "@/components/icons";
import { HorizonMark } from "@/components/Logo";
import { useAccess } from "@/features/live/useAccess";
import { savePref, usePref } from "@/lib/prefs";
import { LAB_SECTIONS, sectionOf } from "./sections";
import s from "./Frame.module.css";

const FOLD = "ananta.sidebar.lab";
/** The parts of Ananta, in the narrow strip. */
const AREAS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" }, { href: "/prepare", label: "Prepare", icon: "prepare" }, { href: "/scenarios", label: "Conversations", icon: "discover" }, { href: "/sessions", label: "Your sessions", icon: "sessions" }, { href: "/lab", label: "Voice Lab", icon: "lab" }, { href: "/research", label: "Research", icon: "research" },
];
const FOOT: typeof AREAS = [{ href: "/settings", label: "Settings", icon: "settings" }, { href: "/help", label: "Help", icon: "help" }];

function Sections({ onGo }: { onGo?: () => void }) {
  const here = sectionOf(usePathname(), useSearchParams().get("tab"));
  return LAB_SECTIONS.map((x) => <Row key={x.href} href={x.href} icon={x.icon} label={x.label} onGo={onGo} here={x === here} />);
}
const Row = ({ href, icon, label, here, onGo, quiet }: { href: string; icon: IconName; label: string; here?: boolean; onGo?: () => void; quiet?: boolean }) => (
  <li><Link href={href} onClick={onGo} className={s.row} data-quiet={quiet || undefined} aria-current={here ? "page" : undefined}><FineIcon name={icon} />{label}</Link></li>
);

/** The menu. `all` adds what only the narrow strip has, for screens without room for the strip. */
function Menu({ onGo, all }: { onGo?: () => void; all?: boolean }) {
  return (
    <>
      <nav aria-label="Voice Lab" className={s.menu}>
        <ul><Row href="/scenarios" icon="discover" label="Practise a conversation" onGo={onGo} quiet />{all && <Row href="/sessions" icon="sessions" label="Your sessions" onGo={onGo} quiet />}</ul>
        <ul><Row href="/" icon="home" label="Home" onGo={onGo} /></ul>
        <p id="lab-experiment">Experiment</p><ul aria-labelledby="lab-experiment"><Suspense><Sections onGo={onGo} /></Suspense></ul>
        <p id="lab-more">More</p><ul aria-labelledby="lab-more"><Row href="/research" icon="research" label="Research" onGo={onGo} /><Row href="/help" icon="help" label="Help" onGo={onGo} /></ul>
      </nav>
      <ul className={s.last}><Row href="/settings" icon="settings" label="Settings" onGo={onGo} /></ul>
    </>
  );
}

function Title({ children }: { children: ReactNode }) {
  const { active, creditsLeft } = useAccess();
  return <div className={s.top}><div><p className={s.name}>Voice Lab</p><p className={s.plan}>{active ? `Live, ${creditsLeft} credits left` : "Sample version"}</p></div>{children}</div>;
}

/** The Voice Lab's window: the narrow strip, the menu, and the work. */
export function Frame({ children, plain }: { children: ReactNode; /** For a page without the Lab's own header. */ plain?: boolean }) {
  const folded = usePref(FOLD) === "closed", drawer = useRef<HTMLDialogElement>(null), opener = useRef<HTMLButtonElement>(null);
  const strip = (items: typeof AREAS) => items.map((x) => <Link key={x.href} href={x.href} className={s.area} aria-label={x.label} title={x.label} aria-current={x.href === "/lab" ? "true" : undefined}><FineIcon name={x.icon} size={20} /></Link>);
  return (
    <div className={`${s.look} ${s.frame}`} data-folded={folded || undefined} data-plain={plain || undefined}>
      <div className={s.rail}>
        <Link href="/" className={s.mark} aria-label="Ananta home"><HorizonMark /></Link>
        <button type="button" className={`${s.area} ${s.unfold}`} aria-label="Show the menu" title="Show the menu" onClick={() => savePref(FOLD, null)}><FineIcon name="panel" size={18} /></button>
        <nav aria-label="Main">{strip(AREAS)}</nav>
        <nav aria-label="App" className={s.foot}>{strip(FOOT)}</nav>
      </div>
      <button ref={opener} type="button" className={s.opener} aria-label="Open the menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><FineIcon name="menu" size={18} /></button>
      <div className={s.side}><Title><button type="button" className={s.fold} aria-label="Fold the menu" title="Fold the menu" onClick={() => savePref(FOLD, "closed")}><FineIcon name="panel" /></button></Title><Menu /></div>
      <dialog ref={drawer} className={s.drawer} aria-label="Menu" onClose={() => opener.current?.focus()} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div><Title><button type="button" className={s.fold} aria-label="Close the menu" onClick={() => drawer.current?.close()}><FineIcon name="close" /></button></Title><Menu all onGo={() => drawer.current?.close()} /></div>
      </dialog>
      <div className={s.panel}>{children}</div>
    </div>
  );
}
