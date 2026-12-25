import type { ConversationNode, Experiment, Judgement, ListeningTest, Session, SpeechVariant } from "@/schemas";
import type { StudyRun } from "@/schemas/study";

/**
 * Everything the app keeps. Screens depend on this interface only.
 * Today it is IndexedDB. A server store (Neon PostgreSQL is the approved choice) would implement the same methods.
 */
export interface AnantaStore {
  listSessions(): Promise<Session[]>;
  getSession(id: string): Promise<{ session: Session; nodes: ConversationNode[] } | null>;
  createSession(session: Session, root: ConversationNode): Promise<void>;
  updateSession(id: string, change: Partial<Pick<Session, "currentNodeId" | "updatedAt" | "explanationLanguage" | "voice">>): Promise<void>;
  deleteSession(id: string): Promise<void>;
  /** Rejects if the node already exists. */
  addNode(node: ConversationNode): Promise<void>;
  attach(nodeId: string, add: { speech?: SpeechVariant[]; judgements?: Judgement[] }): Promise<ConversationNode>;

  putAudio(key: string, owner: string, bytes: ArrayBuffer): Promise<void>;
  getAudio(key: string): Promise<ArrayBuffer | null>;

  listExperiments(): Promise<Experiment[]>;
  saveExperiment(e: Experiment): Promise<void>;
  deleteExperiment(id: string): Promise<void>;

  listTests(): Promise<ListeningTest[]>;
  getTest(id: string): Promise<ListeningTest | null>;
  saveTest(t: ListeningTest): Promise<void>;
  deleteTest(id: string): Promise<void>;

  /** Listening study. A finished run is never replaced. */
  listRuns(): Promise<StudyRun[]>;
  getRun(id: string): Promise<StudyRun | null>;
  saveRun(r: StudyRun): Promise<void>;
  deleteRun(id: string): Promise<void>;

  deleteEverything(): Promise<void>;
}
