import { outline } from "@/features/simulation/engine/tree";
import type { ConversationNode } from "@/schemas";
import s from "./ConversationGraph.module.css";

/** The same graph as text. Every turn is listed once, with its branch and who it answers. */
export function GraphOutline({ nodes, focusId, onSelect }: { nodes: ConversationNode[]; focusId: string; onSelect: (id: string) => void }) {
  return (
    <ol className={s.outline}>
      {outline(nodes).map(({ node, name, indent }) => (
        <li key={node.id} style={{ paddingLeft: Math.min(indent, 4) * 18 }}>
          <button type="button" aria-current={node.id === focusId || undefined} onClick={() => onSelect(node.id)}>
            <span className="data">{name}</span>
            <span className={s.said}>{node.user?.text ?? node.character.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
