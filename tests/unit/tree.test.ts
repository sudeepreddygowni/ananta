import { describe, expect, it } from "vitest";
import { ancestorOf, branchName, compareNodes, diffWords, forkFrom, outline, pathTo, endFrom } from "@/features/simulation/engine/tree";
import { node, state } from "../helpers";

const deepFreeze = <T,>(o: T): T => { if (o && typeof o === "object") { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
const fork = (id: string, parent: string, from: string) => node(id, parent, { branch: { kind: "word-fork", forkedFrom: from } });
const tree = () => [node("r", null), node("1", "r"), node("2", "1"), node("3", "2"), fork("2b", "1", "2"), node("3b", "2b"), fork("3c", "2b", "3b")];

describe("conversation tree", () => {
  it("reads the path from the root (context never includes other branches)", () => {
    expect(pathTo(tree(), "3b").map((n) => n.id)).toEqual(["r", "1", "2b", "3b"]);
  });
  it("forks a turn as a sibling and leaves every existing node untouched (U3)", () => {
    const nodes = deepFreeze(tree());
    const before = JSON.stringify(nodes);
    const f = forkFrom(nodes, "2");
    expect(f).toEqual({ parentId: "1", branch: { kind: "word-fork", forkedFrom: "2" } });
    expect(JSON.stringify(nodes)).toBe(before);
  });
  it("starts a fork from the parent's stored state (U4)", () => {
    const nodes = [node("r", null), node("1", "r", { state: state({ turn: 1, trust: 9 }) }), node("2", "1", { state: state({ turn: 2, trust: 3 }) })];
    const parent = nodes.find((n) => n.id === forkFrom(nodes, "2").parentId)!;
    expect(parent.state).toEqual(state({ turn: 1, trust: 9 }));
  });
  it("cannot fork the opening line", () => expect(() => forkFrom(tree(), "r")).toThrow());
  it("finds the common ancestor, including forks of forks (U5)", () => {
    expect(ancestorOf(tree(), "3", "3b")).toBe("1");
    expect(ancestorOf(tree(), "3b", "3c")).toBe("2b");
    expect(ancestorOf(tree(), "3", "1")).toBe("1");
  });
  it("aligns two branches from the turn where they part", () => {
    const c = compareNodes(tree(), "3", "3b");
    expect(c.shared.map((n) => n.id)).toEqual(["r", "1"]);
    expect(c.left.map((n) => n.id)).toEqual(["2", "3"]);
    expect(c.right.map((n) => n.id)).toEqual(["2b", "3b"]);
  });
  it("names branches by letter in the order they were made", () => {
    expect(["3", "3b", "3c"].map((id) => branchName(tree(), id))).toEqual(["A", "B", "C"]);
  });
  it("lists every node once in the outline, parents before children", () => {
    const o = outline(tree());
    expect(o.map((x) => x.node.id).sort()).toEqual(tree().map((n) => n.id).sort());
    o.forEach((x, i) => { if (x.node.parentId) expect(o.findIndex((y) => y.node.id === x.node.parentId)).toBeLessThan(i); });
  });
  it("marks only the words that differ, in any script", () => {
    expect(diffWords("I led the team", "I helped the team")).toEqual({
      left: [{ text: "I ", changed: false }, { text: "led ", changed: true }, { text: "the team", changed: false }],
      right: [{ text: "I ", changed: false }, { text: "helped ", changed: true }, { text: "the team", changed: false }],
    });
    expect(diffWords("मैंने काम किया", "मैंने कोड किया").right.filter((p) => p.changed).map((p) => p.text.trim())).toEqual(["कोड"]);
  });
});

describe("which path a turn is shown on", () => {
  it("stays on the path being read when the turn is part of it", () => { expect(endFrom(tree(), "1", "3b")).toBe("3b"); expect(endFrom(tree(), "2b", "3c")).toBe("3c"); });
  it("follows the first path from a turn that is not on it", () => { expect(endFrom(tree(), "2b", "3")).toBe("3b"); expect(endFrom(tree(), "2", "3b")).toBe("3"); expect(endFrom(tree(), "1", "gone")).toBe("3"); });
  it("always reaches the end of a path", () => expect(endFrom(tree(), "2", "2")).toBe("3"));
});
