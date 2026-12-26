import { openDB, type DBSchema } from "idb";
import type { z } from "zod";
import { ConversationNode, Experiment, ListeningTest, Session } from "@/schemas";
import { Profile, Translation } from "@/schemas/profile";
import { Preparation } from "@/schemas/prepare";
import { Check } from "@/schemas/check";
import { StudyRun } from "@/schemas/study";
import type { AnantaStore } from "./types";

interface Db extends DBSchema {
  sessions: { key: string; value: Session };
  nodes: { key: string; value: ConversationNode; indexes: { session: string } };
  audio: { key: string; value: { key: string; owner: string; bytes: ArrayBuffer }; indexes: { owner: string } };
  experiments: { key: string; value: Experiment };
  /** Quick tests, study runs, translations, the details for a personal interview, preparations, and instructions that were checked. They share a store so that the database version stays 1, and an earlier release can still open it after a rollback. */
  tests: { key: string; value: ListeningTest | StudyRun | Translation | Profile | Preparation | Check };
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

  /** Owners deleted since the page opened. A clip that was still loading must not be saved for them afterwards. */
  const gone = new Set<string>();
  const dropAudio = async (owner: string) => {
    gone.add(owner);
    const tx = db.transaction("audio", "readwrite");
    for (const key of await tx.store.index("owner").getAllKeys(owner)) await tx.store.delete(key);
    await tx.done;
  };

  return {
    listSessions: async () => valid(Session, await db.getAll("sessions")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    async getSession(id) {
      const [session] = valid(Session, [await db.get("sessions", id)]);
      if (!session) return null;
      const stored = valid(ConversationNode, await db.getAllFromIndex("nodes", "session", id));
      const nodes = stored.filter((n) => n.id === session.rootNodeId);
      if (!nodes.length) return null;
      // Walk down from the opening line, so a damaged turn takes its followers with it and never leaves them without a parent.
      for (let i = 0; i < nodes.length; i++) nodes.push(...stored.filter((n) => n.parentId === nodes[i]!.id));
      nodes.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const here = nodes.some((n) => n.id === session.currentNodeId);
      return { session: here ? session : { ...session, currentNodeId: nodes.at(-1)!.id }, nodes };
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
      gone.add(id);
      const tx = db.transaction(["sessions", "nodes", "audio", "tests"], "readwrite");
      const nodes = tx.objectStore("nodes"), audio = tx.objectStore("audio");
      for (const key of await nodes.index("session").getAllKeys(id)) await nodes.delete(key);
      for (const key of await audio.index("owner").getAllKeys(id)) await audio.delete(key);
      const kept = tx.objectStore("tests");
      for (const t of await kept.getAll()) if ("format" in t && t.format === "ananta.translation" && t.owner === id) await kept.delete(t.id);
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
    getTranslation: async (id) => valid(Translation, [await db.get("tests", id)])[0] ?? null,
    async saveTranslation(t) { if (!gone.has(t.owner)) await db.put("tests", t); },

    getProfile: async () => valid(Profile, [await db.get("tests", "profile")])[0] ?? null,
    async saveProfile(p) { await db.put("tests", p); },
    async deleteProfile() {
      const tx = db.transaction(["sessions", "tests"], "readwrite"), sessions = tx.objectStore("sessions");
      await tx.objectStore("tests").delete("profile");
      for (const { plan, ...rest } of await sessions.getAll()) if (plan) await sessions.put(rest);
      await tx.done;
    },

    listPreparations: async () => valid(Preparation, await db.getAll("tests")).sort((a, b) => (a.situation.date ?? "9999").localeCompare(b.situation.date ?? "9999") || b.updatedAt.localeCompare(a.updatedAt)),
    getPreparation: async (id) => valid(Preparation, [await db.get("tests", id)])[0] ?? null,
    async savePreparation(p) { if (gone.has(p.id)) throw new Error("deleted"); await db.put("tests", p); },
    async deletePreparation(id) {
      gone.add(id);
      const tx = db.transaction("tests", "readwrite");
      for (const t of await tx.store.getAll()) if (t.id === id || ("format" in t && t.format === "ananta.translation" && t.owner === id)) await tx.store.delete(t.id);
      await tx.done; await dropAudio(id);
    },

    listChecks: async () => valid(Check, await db.getAll("tests")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    getCheck: async (id) => valid(Check, [await db.get("tests", id)])[0] ?? null,
    async saveCheck(c) { if (gone.has(c.id)) throw new Error("deleted"); await db.put("tests", c); },
    async deleteCheck(id) { gone.add(id); await db.delete("tests", id); await dropAudio(id); },

    async putAudio(key, owner, bytes) { if (!gone.has(owner)) await db.put("audio", { key, owner, bytes }); },
    getAudio: async (key) => (await db.get("audio", key))?.bytes ?? null,

    listExperiments: async () => newestFirst(valid(Experiment, await db.getAll("experiments"))),
    async saveExperiment(e) { await db.put("experiments", e); },
    async deleteExperiment(id) { await db.delete("experiments", id); await dropAudio(id); },

    listTests: async () => newestFirst(valid(ListeningTest, await db.getAll("tests"))),
    getTest: async (id) => valid(ListeningTest, [await db.get("tests", id)])[0] ?? null,
    async saveTest(t) { await db.put("tests", t); },
    async deleteTest(id) { await db.delete("tests", id); await dropAudio(id); },

    listRuns: async () => newestFirst(valid(StudyRun, await db.getAll("tests"))),
    getRun: async (id) => valid(StudyRun, [await db.get("tests", id)])[0] ?? null,
    async saveRun(r) {
      const tx = db.transaction("tests", "readwrite"), [old] = valid(StudyRun, [await tx.store.get(r.id)]);
      // Two tabs may hold the same run. Answers are only ever added, so the shorter copy never replaces the longer one.
      const older = old && (old.finishedAt !== null || old.answers.length >= r.answers.length) && old.answers.length > 0;
      if (!older) await tx.store.put(r);
      await tx.done;
      if (older) throw new Error("already answered");
    },
    async deleteRun(id) { await db.delete("tests", id); },

    async deleteEverything() {
      const names = ["sessions", "nodes", "audio", "experiments", "tests"] as const;
      const tx = db.transaction(names, "readwrite");
      await Promise.all([...names.map((s) => tx.objectStore(s).clear()), tx.done]);
    },
  };
}
