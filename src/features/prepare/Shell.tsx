"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink, Message, Notice } from "@/components/ui";
import { NO_STORAGE } from "@/features/sessions/useEarlier";
import { titleOf, whoAndWhen } from "./card";
import { LiveBar } from "./LiveBar";
import { readyCount, ticked } from "./preparation";
import { PreparationProvider, usePreparation } from "./usePreparation";
import s from "./look.module.css";

/** One preparation: its name, and three places. */
function Head() {
  const { p, unsaved, live } = usePreparation(), path = usePathname(), base = `/prepare/${p.id}`, n = ticked(p).length;
  const tab = (href: string, label: string, note = "") => (href === base || n
    ? <Link href={href} className={s.tab} aria-current={path === href ? "page" : undefined}>{label}{note && <small>{note}</small>}</Link>
    : <span className={s.tab} aria-disabled="true">{label}<span className="sr">, pick a line first</span></span>);
  return <><header className={s.top}><div><h1>{titleOf(p)}</h1><p>{whoAndWhen(p)}</p>
    <nav className={s.tabs} aria-label="This preparation">{tab(base, "Prepare")}{tab(`${base}/rehearse`, "Rehearse", n ? `${readyCount(p)} of ${n}` : "")}{tab(`${base}/card`, "Take it with you")}</nav>
    {unsaved && <Notice tone="error">Your last change couldn&apos;t be saved in this browser. Copy what you need before you close the page.</Notice>}</div></header>{path !== `${base}/card` && <LiveBar live={live} />}</>;
}
const TELL = { missing: ["This preparation isn't here.", "It may have been deleted, or made in another browser. Preparations stay in the browser they were made in."], blocked: ["This page can't open.", NO_STORAGE] } as const;
export function Shell({ id, children }: { id: string; children: ReactNode }) {
  return <PreparationProvider id={id} otherwise={(v) => (v === "loading" ? <Message title="Opening your preparation">{null}</Message> : <Message title={TELL[v][0]}><p>{TELL[v][1]}</p><ButtonLink href="/prepare">Prepare a conversation</ButtonLink></Message>)}>
    <main id="main" tabIndex={-1} className={s.look}><Head />{children}</main>
  </PreparationProvider>;
}
