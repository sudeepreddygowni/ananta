import type { ScenarioId, ScenarioState } from "@/schemas";

export type Stage = "ownership" | "action" | "result" | "reflection" | "reason" | "another" | "terms" | "decide";
/** What the person most needs to say next, from the engine's state alone. */
export function stageOf(scenarioId: ScenarioId, s: Pick<ScenarioState, "topicsCovered" | "offer">): Stage {
  const missing = (t: string) => !s.topicsCovered.includes(t);
  if (scenarioId === "interview") return (["ownership", "action", "result", "reflection"] as const).find(missing) ?? "reflection";
  if (missing("reason")) return "reason";
  if (s.offer && s.offer.movesUsed < 2) return "another";
  return missing("terms") ? "terms" : "decide";
}
