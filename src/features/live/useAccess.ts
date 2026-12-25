"use client";
import { useEffect, useSyncExternalStore } from "react";
import { access } from "@/lib/access";
import { refresh } from "@/lib/live";
import type { AccessStatus } from "@/schemas";

/** Whether live conversations are open to this visitor. Asks the server once per page. */
export function useAccess(ask = true): AccessStatus {
  const now = useSyncExternalStore(access.subscribe, access.get, access.server);
  useEffect(() => { if (ask) void refresh(); }, [ask]);
  return now;
}
