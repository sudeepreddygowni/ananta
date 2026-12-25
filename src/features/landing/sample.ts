import type { ConversationNode } from "@/schemas";
import raw from "./sample.json";

/** Generated from the engine by tests/integration/sample.test.ts, which checks it against the schema and fails if this file and the engine disagree. */
export const SAMPLE = raw as ConversationNode[];
export const sampleNode = (id: string) => SAMPLE.find((n) => n.id === id)!;
