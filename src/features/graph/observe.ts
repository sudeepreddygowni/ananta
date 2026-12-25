import { lakh } from "@/features/review/outcome";
import { SCENARIOS } from "@/features/scenarios/data";
import { TOPICS } from "@/features/simulation/engine/reducer";
import type { ConversationNode, ScenarioId } from "@/schemas";

/** What one turn changed, in words. Read from the saved states and nothing else. */
export function changedAt(scenarioId: ScenarioId, nodes: readonly ConversationNode[], node: ConversationNode): string[] {
  const before = nodes.find((n) => n.id === node.parentId)?.state, now = node.state, names = SCENARIOS[scenarioId].topics;
  if (!before) return [];
  const fresh = now.topicsCovered.filter((t) => !before.topicsCovered.includes(t)).map((t) => names[TOPICS[scenarioId].indexOf(t)]!);
  return [
    ...(fresh.length ? [`Covered: ${fresh.join(", ")}`] : []),
    ...(now.offer && before.offer && now.offer.currentLpa !== before.offer.currentLpa ? [`Offer moved from ${lakh(before.offer.currentLpa)} to ${lakh(now.offer.currentLpa)}`] : []),
  ];
}
