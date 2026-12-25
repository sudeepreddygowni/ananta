import { ProviderError } from "@/lib/http";
import type { Budgets } from "../config";
import type { AccessKind, HoldResult, Service, UsageStore } from "./types";

export type Cost = { service: Service; milli: number; units: number };
/** Runs paid work only after the shared counter has set its estimate aside. */
export type Spend = <T>(cost: Cost, work: (t: { sending(): void; report(u: { milli: number }): void }) => Promise<T>) => Promise<T>;
/** For tests and rehearsals, where nothing leaves the machine. */
export const unmetered: Spend = (_, work) => work({ sending() {}, report() {} });

const WHY: Record<Exclude<HoldResult, "ok">, string> = {
  halted: "Live calls are switched off. npm run db -- on allows them again.", no_access: "This run has been open for too long. Start it again.", duplicate: "That request was already counted.", busy: "Another request is still running.",
  request_limit: "One request would cost more than the limit for a request.", conversation_limit: "The limit approved for this run is reached.", access_limit: "The limit approved for this run is reached.",
  pool_limit: "The share set aside for this kind of work, research or development, is used up.", global_limit: "The project's budget is used up.",
};
/** The counter said no, so nothing was sent. */
export class Refused extends Error { constructor(readonly limit: Exclude<HoldResult, "ok">) { super(WHY[limit]); } }

/**
 * Lets a script on the owner's machine spend from the same counter, under the same limits and the same off switch, as the app.
 * "research" is for the latest checkpoint of Sarvam's TTS model and the study's clips. "demo" is development with the released models.
 */
export async function openMeter({ store, kind, name, budgets, runCredits, now = Date.now }: { store: UsageStore; kind: AccessKind; name: string; budgets: Budgets; /** What the owner approved for this run. */ runCredits: number; now?: () => number }): Promise<{ spend: Spend; close(): Promise<void> }> {
  const accessId = `script-${name}-${crypto.randomUUID()}`.slice(0, 64), runMilli = Math.floor(runCredits * 1000);
  const limits = { requestMilli: budgets.requestMilli, conversationMilli: runMilli, accessMilli: runMilli, poolMilli: kind === "research" ? budgets.researchMilli : budgets.developmentMilli, globalMilli: budgets.totalMilli, inFlight: 8 };
  await store.openAccess({ id: accessId, kind, expiresAt: now() + 3 * 3_600_000, now: now() });
  return {
    close: () => store.revokeAccess(accessId, now()),
    spend: async (cost, work) => {
      const id = crypto.randomUUID(), held = await store.reserve({ id, requestKey: id, accessId, conversationId: name, service: cost.service, estimateMilli: cost.milli, units: cost.units, now: now(), limits });
      if (held !== "ok") throw new Refused(held);
      let sent = false, actualMilli: number | undefined;
      // If settling fails, the estimate stays counted in full.
      const settle = (s: Parameters<UsageStore["settle"]>[1]) => store.settle(id, s).catch(() => {});
      try { const out = await work({ sending() { sent = true; }, report(u) { actualMilli = u.milli; } }); await settle({ status: "charged", actualMilli }); return out; }
      catch (e) {
        const free = !sent || (e instanceof ProviderError && e.billed === "no");
        await settle(free ? { status: "released" } : actualMilli !== undefined ? { status: "charged", actualMilli } : { status: "unknown" });
        if (e instanceof ProviderError && e.code === "no_credits") await store.halt().catch(() => {});
        throw e;
      }
    },
  };
}
