import type { ConversationNode } from "@/schemas";

type Nodes = readonly ConversationNode[];

export const byId = (nodes: Nodes, id: string): ConversationNode => {
  const found = nodes.find((n) => n.id === id);
  if (!found) throw new Error(`Unknown node ${id}`);
  return found;
};

export function pathTo(nodes: Nodes, id: string): ConversationNode[] {
  const path: ConversationNode[] = [];
  for (let n: ConversationNode | null = byId(nodes, id); n; n = n.parentId ? byId(nodes, n.parentId) : null) path.unshift(n);
  return path;
}

export const childrenOf = (nodes: Nodes, id: string) => nodes.filter((n) => n.parentId === id);
export const depthOf = (nodes: Nodes, id: string) => pathTo(nodes, id).length - 1;

/** The end of the path to show for a turn: the one already being read when the turn is part of it, otherwise the first that runs through it. */
export function endFrom(nodes: Nodes, id: string, reading: string): string {
  const onIt = nodes.some((n) => n.id === reading) && pathTo(nodes, reading).some((n) => n.id === id);
  for (let at = onIt ? reading : id; ; ) { const next = childrenOf(nodes, at)[0]; if (!next) return at; at = next.id; }
}

/** Where a new answer to this turn belongs. Nothing existing is changed. */
export function forkFrom(nodes: Nodes, id: string): Pick<ConversationNode, "branch"> & { parentId: string } {
  const node = byId(nodes, id);
  if (!node.parentId) throw new Error("The opening line has no reply to change.");
  return { parentId: node.parentId, branch: { kind: "word-fork", forkedFrom: id } };
}

export function ancestorOf(nodes: Nodes, a: string, b: string): string {
  const inA = new Set(pathTo(nodes, a).map((n) => n.id));
  return pathTo(nodes, b).findLast((n) => inA.has(n.id))!.id;
}

export function compareNodes(nodes: Nodes, a: string, b: string) {
  const fork = ancestorOf(nodes, a, b);
  const left = pathTo(nodes, a);
  const right = pathTo(nodes, b);
  const at = left.findIndex((n) => n.id === fork) + 1;
  return { shared: left.slice(0, at), left: left.slice(at), right: right.slice(at) };
}

/** A is the first path. Each fork takes the next letter in the order it was made. */
export function branchName(nodes: Nodes, id: string): string {
  const forks = nodes.filter((n) => n.branch.kind === "word-fork").sort((x, y) => x.createdAt.localeCompare(y.createdAt));
  const own = pathTo(nodes, id).findLast((n) => n.branch.kind === "word-fork");
  const i = own ? forks.findIndex((f) => f.id === own.id) + 1 : 0;
  return i < 26 ? String.fromCharCode(65 + i) : `Z${i - 25}`;
}

export const turnName = (nodes: Nodes, id: string) => {
  const depth = depthOf(nodes, id);
  return depth === 0 ? "Start" : `${branchName(nodes, id)}${depth}`;
};

export type OutlineItem = { node: ConversationNode; depth: number; indent: number; name: string };

/** Depth-first reading order: the first path straight down, forks after it. */
export function outline(nodes: Nodes): OutlineItem[] {
  const out: OutlineItem[] = [];
  const visit = (node: ConversationNode, depth: number, indent: number) => {
    out.push({ node, depth, indent, name: turnName(nodes, node.id) });
    const kids = childrenOf(nodes, node.id);
    const forks = kids.filter((k) => k.branch.kind === "word-fork");
    kids.filter((k) => k.branch.kind === "main").forEach((k) => visit(k, depth + 1, indent));
    forks.forEach((k) => visit(k, depth + 1, indent + 1));
  };
  const root = nodes.find((n) => n.parentId === null);
  if (root) visit(root, 0, 0);
  return out;
}

/** The last node of every path. */
export const leaves = (nodes: Nodes) => outline(nodes).filter((i) => childrenOf(nodes, i.node.id).length === 0);

export type DiffPart = { text: string; changed: boolean };

/** Word-level difference (longest common subsequence). Works on any script that uses spaces. */
export function diffWords(a: string, b: string): { left: DiffPart[]; right: DiffPart[] } {
  const x = a.match(/\S+\s*/g) ?? [];
  const y = b.match(/\S+\s*/g) ?? [];
  const same = (i: number, j: number) => x[i]!.trim().normalize("NFC") === y[j]!.trim().normalize("NFC");
  const t = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--)
      t[i]![j] = same(i, j) ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);

  const left: DiffPart[] = [];
  const right: DiffPart[] = [];
  const push = (to: DiffPart[], text: string, changed: boolean) => {
    const last = to.at(-1);
    if (last?.changed === changed) last.text += text;
    else to.push({ text, changed });
  };
  let i = 0, j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && same(i, j)) { push(left, x[i++]!, false); push(right, y[j++]!, false); }
    else if (j >= y.length || (i < x.length && t[i + 1]![j]! >= t[i]![j + 1]!)) push(left, x[i++]!, true);
    else push(right, y[j++]!, true);
  }
  return { left, right };
}
