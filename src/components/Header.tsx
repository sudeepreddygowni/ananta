"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import s from "./Header.module.css";

const LINKS = [["/scenarios", "Practise"], ["/lab", "Voice Lab"], ["/research", "Research"]] as const;

export function Header() {
  const path = usePathname();
  if (path === "/lab/listen") return null; // listeners see nothing but the test
  const home = path === "/";
  return (
    <header className={s.header} data-home={home || undefined}>
      {home ? <span /> : <Link href="/" className={s.mark}>Ananta</Link>}
      <nav aria-label="Main">
        <ul>
          {LINKS.map(([href, label]) => (
            <li key={href}><Link href={href} aria-current={path.startsWith(href) || (href === "/scenarios" && /^\/(simulation|review)/.test(path)) ? "page" : undefined}>{label}</Link></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
