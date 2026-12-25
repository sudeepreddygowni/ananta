import { z } from "zod";
import { badInput, ProviderError } from "@/lib/http";
import type { ReadResult } from "@/providers/types";
import { Language, type Source } from "@/schemas";
import { CollectRequest } from "@/schemas/profile";
import { defaultDeps, type Deps } from "./deps";
import { inspectFile, MAX_FILE_BYTES } from "./documentFile";
import { json, route, type Tickets } from "./gateway";
import { pageCost } from "./prices";

const Query = z.object({ language: Language });
/** The job's name stays on the server. The visitor gets a sealed ticket that only they can use. */
const answer = (r: ReadResult, source: Source, tickets?: Tickets) => {
  if (r.status === "done") return Response.json({ status: "done", details: r.details, partial: r.partial, source });
  if (!tickets) throw new ProviderError("timeout");
  return Response.json({ status: "waiting", ticket: tickets.seal(r.job), source });
};

/** The file lives only in this request's memory. It is never written to disk, a database or a log. */
export const documentRoute = (deps: Deps = defaultDeps) => ({
  read: route({
    name: "document", service: "document", maxBytes: MAX_FILE_BYTES, timeoutMs: 50_000,
    read: (bytes, req) => {
      const q = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
      if (!q.success) throw badInput();
      return { bytes, language: q.data.language, ...inspectFile(bytes) };
    },
    estimate: ({ pages }, c) => { if (!c.documents) throw new ProviderError("documents_off", "no"); return { milli: pageCost(pages), units: pages }; },
    run: async (input, { providers: { reader, source }, ctx, tickets }) => answer(await reader.read(input, ctx), source, tickets),
  }, deps),
  /** Comes back for a document that was already sent and already counted, so it holds no credits. */
  collect: route({
    name: "document.collect", service: "document", maxBytes: 2_000, timeoutMs: 30_000, read: (bytes) => json(CollectRequest)(bytes),
    estimate: () => ({ milli: 0, units: 0 }),
    run: async ({ ticket }, { providers: { reader, source }, ctx, tickets }) => {
      const job = tickets?.open(ticket);
      if (!job) throw new ProviderError("bad_input", "no");
      return answer(await reader.collect(job, ctx), source, tickets);
    },
  }, deps),
});
