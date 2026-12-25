import { openDB, type DBSchema } from "idb";
import type { z } from "zod";
import { ConversationNode, Experiment, ListeningTest, Session } from "@/schemas";
import type { AnantaStore } from "./types";

interface Db extends DBSchema {
  sessions: { key: string; value: Session };
  nodes: { key: string; value: ConversationNode; indexes: { session: string } };
  audio: { key: string; value: { key: string; owner: string; bytes: ArrayBuffer }; indexes: { owner: string } };
  experiments: { key: string; value: Experiment };
  tests: { key: string; value: ListeningTest };
}

/** Records written by an older build, or damaged, are skipped rather than trusted. */
const valid = <T extends z.ZodType>(schema: T, rows: unknown[]): z.output<T>[] =>
  rows.flatMap((r) => { const p = schema.safeParse(r); return p.success ? [p.data] : []; });
const newestFirst = <T extends { createdAt: string }>(rows: T[]) => rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export async function openStore(name = "ananta"): Promise<AnantaStore> {
  const db = await openDB<Db>(name, 1, {
    upgrade(d) {
      d.createObjectStore("sessions", { keyPath: "id" });
      d.createObjectStore("nodes", { keyPath: "id" }).createIndex("session", "sessionId");
      d.createObjectStore("audio", { keyPath: "key" }).createIndex("owner", "owner");
      d.createObjectStore("experiments", { keyPath: "id" });
      d.createObjectStore("tests", { keyPath: "id" });
    },
  });

  const dropAudio = async (owner: string) => {
    const tx = db.transaction("audio", "readwrite");
    for (const key of await tx.store.index("owner").getAllKeys(owner)) await tx.store.delete(key);
    await tx.done;
  };

  return {
    listSessions: async () => valid(Session, await db.getAll("sessions")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    async getSession(id) {
      const [session] = valid(Session, [await db.get("sessions", id)]);
      if (!session) return null;
      const nodes = valid(ConversationNode, await db.getAllFromIndex("nodes", "session", id));
      if (!nodes.some((n) => n.id === session.rootNodeId)) return null;
      return { session, nodes: nodes.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) };
    },
    async createSession(session, root) {
      const tx = db.transaction(["sessions", "nodes"], "readwrite");
      await Promise.all([tx.objectStore("sessions").add(session), tx.objectStore("nodes").add(root), tx.done]);
    },
    async updateSession(id, change) {
      const tx = db.transaction("sessions", "readwrite");
      const session = await tx.store.get(id);
      if (session) await tx.store.put({ ...session, ...change });
      await tx.done;
    },
    async deleteSession(id) {
      const tx = db.transaction(["sessions", "nodes", "audio"], "readwrite");
      const nodes = tx.objectStore("nodes"), audio = tx.objectStore("audio");
      for (const key of await nodes.index("session").getAllKeys(id)) await nodes.delete(key);
      for (const key of await audio.index("owner").getAllKeys(id)) await audio.delete(key);
      await tx.objectStore("sessions").delete(id);
      await tx.done;
    },
    async addNode(node) { await db.add("nodes", node); },
    async attach(nodeId, add) {
      const tx = db.transaction("nodes", "readwrite");
      const node = await tx.store.get(nodeId);
      if (!node) { await tx.done; throw new Error("Unknown node"); }
      const next = { ...node, speech: [...node.speech, ...(add.speech ?? [])], judgements: add.judgements ?? node.judgements };
      await tx.store.put(next);
      await tx.done;
      return next;
    },
    async putAudio(key, owner, bytes) { await db.put("audio", { key, owner, bytes }); },
    getAudio: async (key) => (await db.get("audio", key))?.bytes ?? null,

    listExperiments: async () => newestFirst(valid(Experiment, await db.getAll("experiments"))),
    async saveExperiment(e) { await db.put("experiments", e); },
    async deleteExperiment(id) { await db.delete("experiments", id); await dropAudio(id); },

    listTests: async () => newestFirst(valid(ListeningTest, await db.getAll("tests"))),
    getTest: async (id) => valid(ListeningTest, [await db.get("tests", id)])[0] ?? null,
    async saveTest(t) { await db.put("tests", t); },
    async deleteTest(id) { await db.delete("tests", id); await dropAudio(id); },

    async deleteEverything() {
      const names = ["sessions", "nodes", "audio", "experiments", "tests"] as const;
      const tx = db.transaction(names, "readwrite");
      await Promise.all([...names.map((s) => tx.objectStore(s).clear()), tx.done]);
    },
  };
}
