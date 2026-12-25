"use client";
import Link from "next/link";
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { FineIcon } from "@/components/icons";
import { pillClass } from "./Controls";
import { LAB_SECTIONS } from "./sections";
import s from "./Workspace.module.css";

const WIDE = "(min-width: 1000px)";
const watch = (f: () => void) => { const m = matchMedia(WIDE); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
const useWide = () => useSyncExternalStore(watch, () => matchMedia(WIDE).matches, () => true);
/** Always one press away, at the top right. */
const NEAR = [["/lab?tab=results", "Results", "results"], ["/lab?tab=compare", "Compare", "compare"]] as const;

type Props = { title: string; /** The section open now, by its address. */ here: string; settings?: ReactNode; children: ReactNode };

/** One screen of the Voice Lab: the work in the middle and, where it has any, its settings. On a wide screen they are always there. On a smaller one they open over the work, and exist only once. */
export function Workspace({ title, here, settings, children }: Props) {
  const wide = useWide(), panel = useRef<HTMLDialogElement>(null), opener = useRef<HTMLButtonElement>(null);
  return (
    <main id="main" tabIndex={-1} className={s.work} data-settings={settings ? "" : undefined}>
      <header className={s.head}>
        <h1>{title}</h1>
        {NEAR.map(([href, label, icon]) => href !== here && <Link key={href} href={href} className={`${pillClass} ${s.near}`}><FineIcon name={icon} />{label}</Link>)}
        {settings && !wide && <button ref={opener} type="button" className={`${pillClass} ${s.open}`} aria-haspopup="dialog" onClick={() => panel.current?.showModal()}><FineIcon name="settings" />Settings</button>}
      </header>
      <nav className={s.sections} aria-label="Sections">
        {LAB_SECTIONS.map((x) => <Link key={x.href} href={x.href} scroll={false} aria-current={x.href === here ? "page" : undefined} aria-label={x.label}>{x.short}</Link>)}
      </nav>
      <div className={s.centre}><div className={s.editor}>{children}</div></div>
      {settings && (wide ? <aside className={s.side} aria-label="Settings"><div className={s.settings}><h2>Settings</h2>{settings}</div></aside> : (
        // Safari doesn't focus a button when it is pressed, so the browser alone would not bring the focus back to it.
        <dialog ref={panel} className={s.drawer} aria-label="Settings" onClose={() => opener.current?.focus()} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <div className={s.settings}><h2>Settings</h2><button type="button" className={s.close} aria-label="Close settings" onClick={() => panel.current?.close()}><FineIcon name="close" size={18} /></button>{settings}</div>
        </dialog>
      ))}
    </main>
  );
}
