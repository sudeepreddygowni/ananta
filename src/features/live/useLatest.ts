"use client";
import { useEffect, useState } from "react";
import { askCapabilities } from "@/lib/api";
import type { Language } from "@/schemas";

/** What the expressive voice can do right now. Asks only in live mode, where the answer matters. */
export function useLatest(live: boolean): { languages: Language[]; closed: string | null } {
  const [known, setKnown] = useState<{ languages: Language[]; closed: string | null }>({ languages: [], closed: null });
  useEffect(() => {
    if (!live) return;
    let here = true;
    askCapabilities({ source: "live" }).then(({ voices }) => {
      const v = voices.find((x) => x.key === "latest");
      if (here) setKnown({ languages: v?.languages ?? [], closed: v ? (v.closed ?? null) : "It is not set up here." });
    }).catch(() => {});
    return () => { here = false; };
  }, [live]);
  return live ? known : { languages: [], closed: null };
}
