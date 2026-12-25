import { ConversationNode } from "@/schemas";
import raw from "./sample.json";

/** Generated from the engine by tests/integration/sample.test.ts, which fails if this file and the engine disagree. */
export const SAMPLE: ConversationNode[] = ConversationNode.array().parse(raw);
export const sampleNode = (id: string) => SAMPLE.find((n) => n.id === id)!;
