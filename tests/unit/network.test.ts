import { describe, expect, it } from "vitest";
import { apply, distance, geodesic, inverse, moveToCentre, multiply, translation, type Point } from "@/features/network/hyperbolic";
import { EDGE, hubNear, LINKS, settle } from "@/features/network/tiling";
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
  const O: Point = [0, 0], hubs = LINKS.map((m) => apply(m, O));
  it("gives every hub seven links of one length", () => {
    expect(hubs).toHaveLength(7);
    hubs.forEach((h) => expect(distance(O, h)).toBeCloseTo(EDGE, 6));
  });
  it("closes every pair of neighbours into a triangle", () => hubs.forEach((h, i) => expect(distance(h, hubs[(i + 1) % 7]!)).toBeCloseTo(EDGE, 6)));
  it("leads back to where you came from", () => {
    for (const m of LINKS) expect(Math.min(...LINKS.map((n) => size(apply(multiply(m, n), O))))).toBeCloseTo(0, 6);
  });
  it("finds the hub nearest to any point", () => {
    near(hubNear([0.05, -0.03]), O);
    near(hubNear([hubs[3]![0] * 1.05, hubs[3]![1] * 1.05]), hubs[3]!);
    const far = apply(multiply(multiply(LINKS[1]!, LINKS[3]!), LINKS[4]!), O);
    near(hubNear(far), far);
  });
  it("shows the same picture after it hands over to a nearer hub", () => {
    const view = multiply(moveToCentre(hubs[2]!), translation([0.02, 0.01]));
    const { view: next, step } = settle(view);
    expect(step).not.toBeNull();
    expect(size(apply(next, O))).toBeLessThan(size(apply(view, O)));
    near(apply(next, apply(inverse(step!), [0.1, 0.2])), apply(view, [0.1, 0.2]));
const seen = apply(inverse(view), apply(next, hubs[5]!));
    near(hubNear(seen), seen);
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
