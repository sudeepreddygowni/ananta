import { describe, expect, it } from "vitest";
import { apply, distance, geodesic, inverse, moveToCentre, multiply, translation, type Point } from "@/features/network/hyperbolic";
import { endlessTree, neighbour, onMainPath, rebase, ROOT } from "@/features/network/endless";
import { layoutConversation } from "@/features/graph/layout";
import { rasterise } from "@/features/network/raster";
import { node } from "../helpers";

const near = (a: Point, b: Point) => { expect(a[0]).toBeCloseTo(b[0], 6); expect(a[1]).toBeCloseTo(b[1], 6); };
const size = (p: Point) => Math.hypot(...p);

describe("hyperbolic plane", () => {
  it("undoes a move with its inverse", () => near(apply(multiply(inverse(translation([0.4, -0.2])), translation([0.4, -0.2])), [0.1, 0.3]), [0.1, 0.3]));
  it("keeps distances when the view moves", () => {
    const m = translation([0.5, 0.3]);
    expect(distance(apply(m, [0.1, 0]), apply(m, [0, -0.6]))).toBeCloseTo(distance([0.1, 0], [0, -0.6]), 8);
  });
  it("brings any point to the centre", () => near(apply(moveToCentre([0.7, 0.2]), [0.7, 0.2]), [0, 0]));
});

describe("shortest path", () => {
  it("always has the number of points asked for, even between a point and itself", () => {
    expect(geodesic([0.2, 0.1], [0.2, 0.1], 5)).toHaveLength(6);
    const g = geodesic([0.5, 0], [-0.2, 0.6], 5);
    expect(g).toHaveLength(6);
    near(g[0]!, [0.5, 0]); near(g[5]!, [-0.2, 0.6]);
  });
});

describe("endless network", () => {
  it("returns to the same point after going there and back", () => {
    const there = neighbour(ROOT, 1);
    const back = neighbour(there, 0);
    expect(back.word).toBe("");
    near(apply(back.at, [0, 0]), [0, 0]);
  });
  it("never repeats a point, and stays inside the disc", () => {
    const t = endlessTree(ROOT, 6);
    expect(new Set(t.map((n) => n.word)).size).toBe(t.length);
    t.forEach((n) => expect(size(apply(n.at, [0, 0]))).toBeLessThan(1));
  });
  it("looks the same from wherever you stand", () => {
    let base = ROOT;
    for (const k of [1, 2, 1, 1, 2]) base = neighbour(base, k);
    const moved = { ...base, at: multiply(moveToCentre(apply(base.at, [0, 0])), base.at) };
    expect(endlessTree(moved, 5).length).toBe(endlessTree(ROOT, 5).length);
  });
  it("hands over to the nearest point as you travel", () => {
    const n = neighbour(ROOT, 2);
    const view = moveToCentre(apply(n.at, [0, 0]));
    expect(rebase({ ...ROOT, at: multiply(view, ROOT.at) }).word).toBe(n.word);
  });
  it("marks one continuous path", () => {
    const path = endlessTree(ROOT, 5).filter((n) => onMainPath(n.word));
    expect(path.length).toBe(11); // the centre and five turns each way
  });
});

describe("conversation layout", () => {
  const nodes = [node("r", null), node("1", "r"), node("2", "1"), node("3", "2"), node("2b", "1", { branch: { kind: "word-fork", forkedFrom: "2" } }), node("3b", "2b")];
  it("puts the turn you are on at the centre", () => near(layoutConversation(nodes, "2b").find((n) => n.id === "2b")!.at, [0, 0]));
  it("shows the turn you came from straight above, and the first reply straight below the start", () => {
    const at = (focus: string, id: string) => layoutConversation(nodes, focus).find((n) => n.id === id)!.at;
    for (const [focus, parent] of [["2b", "1"], ["3b", "2b"], ["3", "2"]] as const) { expect(at(focus, parent)[0]).toBeCloseTo(0, 6); expect(at(focus, parent)[1]).toBeLessThan(-0.2); }
    expect(at("r", "1")[0]).toBeCloseTo(0, 6); expect(at("r", "1")[1]).toBeGreaterThan(0.2);
  });
  it("uses the space when there are few turns", () => {
    expect(Math.max(...layoutConversation(nodes.slice(0, 2), "1").map((n) => size(n.at)))).toBeGreaterThan(0.5);
  });
  it("keeps every turn visible and apart", () => {
    const long = [node("r", null), ...Array.from({ length: 10 }, (_, i) => node(`${i + 1}`, i ? `${i}` : "r"))];
    for (const set of [nodes, long]) for (const focus of set) {
      const l = layoutConversation(set, focus.id);
      expect(l).toHaveLength(set.length);
      l.forEach((n) => expect(size(n.at)).toBeLessThan(0.93));
      l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])).toBeGreaterThan(0.005)));
    }
  });
});

describe("rasteriser", () => {
  const draw = (to: Point) => rasterise({ cols: 20, rows: 20, cell: [10, 10], segments: [{ a: [100, 100], b: to, width: 8, tone: 1, level: 1 }] });
  it("draws where the line is and nowhere else", () => {
    const r = draw([180, 100]);
    expect(r.level[10 * 20 + 14]).toBeGreaterThan(0.3);
    expect(r.level[2 * 20 + 2]).toBe(0);
  });
  it("knows which way a line runs", () => {
    const dir = (to: Point) => { const r = draw(to); return r.slope[r.level.reduce((best, v, i) => (v > r.level[best]! ? i : best), 0)]; };
    expect([dir([180, 100]), dir([100, 180]), dir([170, 170]), dir([170, 30])]).toEqual([0, 2, 3, 1]); // - | \ /
  });
});
