import { openingLine, SCENARIOS } from "@/features/scenarios/data";
import { SessionExport, type ConversationNode, type Session, type SessionSettings, type Source, type VoiceKey } from "@/schemas";
import { initialState } from "./engine/reducer";

export type Setup = Omit<SessionSettings, "seed"> & { voice: VoiceKey; source?: Source };
/** The part of a session the server needs. */
export const settingsOf = (s: Session): SessionSettings => ({
  scenarioId: s.scenarioId, language: s.language, characterId: s.characterId, difficulty: s.difficulty, seed: s.seed,
  mode: s.mode, kind: s.kind, inputLanguage: s.inputLanguage, explanationLanguage: s.explanationLanguage, interfaceLanguage: s.interfaceLanguage,
});
export const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

export function newSession(setup: Setup, seed = crypto.getRandomValues(new Uint32Array(1))[0]!): { session: Session; root: ConversationNode } {
  const id = newId(), rootNodeId = newId(), createdAt = now();
  return {
    session: { schemaVersion: 1, id, createdAt, updatedAt: createdAt, scenarioVersion: SCENARIOS[setup.scenarioId].version, seed, rootNodeId, currentNodeId: rootNodeId, source: "fixture", ...setup },
    root: {
      id: rootNodeId, sessionId: id, parentId: null, createdAt, branch: { kind: "main", forkedFrom: null }, user: null,
      character: { text: openingLine(setup), delivery: setup.characterId === "arvind" || setup.characterId === "kavya" ? "warm" : "neutral" },
      state: initialState(setup.scenarioId), speech: [], judgements: [],
      source: "fixture", // the first line is always written by us, also in a live conversation
    },
  };
}

const NOTICE = "Fixture data. The character's lines, transcripts and feedback were produced by fixed rules, not by a Sarvam model.";

export const buildExport = (session: Session, nodes: ConversationNode[]): SessionExport => ({
  format: "ananta.session", exportedAt: now(), notice: session.source === "fixture" ? NOTICE : "Simulated conversation. Sarvam models wrote the character's lines, except the first, and the transcripts and feedback. They can be wrong.", session, nodes,
});

export function readExport(text: string): SessionExport | null {
  try { const p = SessionExport.safeParse(JSON.parse(text)); return p.success ? p.data : null; } catch { return null; }
}
