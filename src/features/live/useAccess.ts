"use client";
import { useEffect, useSyncExternalStore } from "react";
import { access } from "@/lib/access";
import type { AccessStatus } from "@/schemas";

/** Whether live conversations are open to this visitor. Asks the server once per page. The code that asks is fetched when it is needed, because every page has this and the landing page never asks. */
export function useAccess(ask = true): AccessStatus {
  const now = useSyncExternalStore(access.subscribe, access.get, access.server);
  useEffect(() => { if (ask) void import("@/lib/live").then((m) => m.refresh(), () => {}); }, [ask]);
  return now;
}
