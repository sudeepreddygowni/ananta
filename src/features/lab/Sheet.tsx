import type { ReactNode } from "react";
import s from "./Frame.module.css";

/** The same look with nothing but the page, for people who are listening. No menu, so nothing distracts them or hints at a voice. */
export const Sheet = ({ children }: { children: ReactNode }) => <div className={`${s.look} ${s.sheet}`}><div className={s.panel}>{children}</div></div>;
