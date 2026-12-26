import { openingLine, SCENARIOS } from "@/features/scenarios/data";
import { SessionExport, type ConversationNode, type Session, type SessionSettings, type Source, type VoiceKey } from "@/schemas";
import { initialState } from "./engine/reducer";

export type Setup = Omit<SessionSettings, "seed"> & { voice: VoiceKey; source?: Source };
/** The part of a session the server needs. */
export const settingsOf = (s: Session): SessionSettings => ({
  scenarioId: s.scenarioId, language: s.language, characterId: s.characterId, difficulty: s.difficulty, seed: s.seed,
  mode: s.mode, kind: s.kind, inputLanguage: s.inputLanguage, explanationLanguage: s.explanationLanguage, interfaceLanguage: s.interfaceLanguage, ...(s.plan && { plan: s.plan }), ...(s.own && { own: s.own }),
});
export const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

export function newSession(setup: Setup, seed = crypto.getRandomValues(new Uint32Array(1))[0]!): { session: Session; root: ConversationNode } {
  const id = newId(), rootNodeId = newId(), createdAt = now();
  return {
    session: { schemaVersion: 1, id, createdAt, updatedAt: createdAt, scenarioVersion: SCENARIOS[setup.scenarioId].version, seed, rootNodeId, currentNodeId: rootNodeId, source: "fixture", ...setup },
    root: {
      id: rootNodeId, sessionId: id, parentId: null, createdAt, branch: { kind: "main", forkedFrom: null }, user: null,
      character: { text: setup.plan?.opening ?? openingLine(setup), delivery: setup.characterId === "arvind" || setup.characterId === "kavya" ? "warm" : "neutral" },
      state: initialState(setup.scenarioId), speech: [], judgements: [],
      source: setup.plan ? (setup.source ?? "fixture") : "fixture", // we write the first line, also in a live conversation, unless it was prepared for this person
    },
  };
}

const NOTICE = "Fixture data. The character's lines, transcripts and feedback were produced by fixed rules, not by a Sarvam model.";

/** The person's details, the job description and what they told us about their own situation stay out of the file. What was said is in it. */
export const buildExport = ({ plan, ...session }: Session, nodes: ConversationNode[]): SessionExport => ({
  format: "ananta.session", exportedAt: now(), notice: session.source === "fixture" ? NOTICE : `Simulated conversation. Sarvam models wrote the character's lines, ${plan ? "" : "except the first, "}and the transcripts and feedback. They can be wrong.`, session: { ...session, own: undefined }, nodes,
});

export function readExport(text: string): SessionExport | null {
  try { const p = SessionExport.safeParse(JSON.parse(text)); return p.success ? p.data : null; } catch { return null; }
}
