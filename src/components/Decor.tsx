import type { ReactNode } from "react";

/** Artwork that carries no information. Screen readers skip everything inside, and the wrapper takes no part in the layout. */
export const Decor = ({ children }: { children: ReactNode }) => <span aria-hidden="true" style={{ display: "contents" }}>{children}</span>;
