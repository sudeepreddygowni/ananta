import { describe, expect, it } from "vitest";
import { layoutDial, RADIUS } from "@/features/graph/layout";
import { changedAt } from "@/features/graph/observe";
import { node } from "../helpers";

const chain = (n: number) => [node("r", null), ...Array.from({ length: n }, (_, i) => node(`${i + 1}`, i ? `${i}` : "r"))];
const fork = (id: string, parent: string, from: string) => node(id, parent, { branch: { kind: "word-fork", forkedFrom: from } });
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("the dial", () => {
  const nodes = [...chain(4), fork("b2", "1", "2"), node("b3", "b2"), fork("c3", "2", "3")], at = new Map(layoutDial(nodes, 10).points.map((p) => [p.id, p]));
  it("draws one point for each real turn and nothing else", () => expect([...at.keys()].sort()).toEqual(nodes.map((n) => n.id).sort()));
  it("puts each turn on the ring of its number, so turns at the same depth share a ring", () => {
    const { rings, origin } = layoutDial(nodes, 10); expect(rings).toHaveLength(10);
    for (const [id, turn] of [["1", 1], ["2", 2], ["b2", 2], ["3", 3], ["b3", 3], ["c3", 3]] as const) { const ring = rings[turn - 1]!; expect(gap(at.get(id)!, ring)).toBeCloseTo(ring.r, 6); }
    expect(at.get("r")).toMatchObject(origin); for (const r of rings) expect(gap(origin, r)).toBeCloseTo(r.r, 6); // every ring touches the start
  });
  it("keeps the first answers on one straight line, and later branches off it", () => {
    const { origin } = layoutDial(nodes, 10), turn = (id: string) => Math.atan2(at.get(id)!.y - origin.y, at.get(id)!.x - origin.x);
    expect(turn("4")).toBeCloseTo(turn("1"), 6); expect(Math.abs(turn("b2") - turn("1"))).toBeGreaterThan(0.2); expect(turn("b3")).toBeCloseTo(turn("b2"), 6);
  });
  it("stays inside the dial with room for a finger between turns, even when there are many branches", () => {
    const busy = [...chain(10), fork("b", "r", "1"), fork("c", "r", "1"), fork("d", "3", "4"), fork("e", "3", "4"), fork("f", "6", "7"), node("f2", "f")], { points } = layoutDial(busy, 10);
    for (const p of points) expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(RADIUS + 1e-6);
    points.forEach((a, i) => points.slice(i + 1).forEach((b) => expect(gap(a, b), `${a.id} ${b.id}`).toBeGreaterThan(14))); // of 200 across
  });
  it("keeps the commonest map clear: one second answer to the first question stands well apart", () => {
    const { points } = layoutDial([node("r", null), node("1", "r"), fork("b", "r", "1")], 10); expect(gap(points[1]!, points[2]!)).toBeGreaterThan(27);
  });
  it("does not cross lines: a branch from an earlier turn sits outside a branch from a later one", () => {
    const l = layoutDial([...chain(4), fork("early", "r", "1"), fork("x", "1", "2"), fork("late", "2", "3")], 10), lane = (id: string) => l.points.find((p) => p.id === id)!.lane;
    expect(Math.sign(lane("early"))).toBe(Math.sign(lane("late"))); expect(Math.abs(lane("early"))).toBeGreaterThan(Math.abs(lane("late")));
  });
});

describe("what a turn changed", () => {
  const start = node("r", null), base = start.state;
  it("names only what the saved states show", () => {
    const one = node("1", "r", { state: { ...base, turn: 1, topicsCovered: ["ownership"] } }), two = node("2", "1", { state: { ...one.state, turn: 2 } });
    expect(changedAt("interview", [start, one, two], one)).toEqual(["Covered: Your part"]); expect(changedAt("interview", [start, one, two], two)).toEqual([]); expect(changedAt("interview", [start], start)).toEqual([]);
  });
  it("reports a better offer in figures", () => {
    const r = node("r", null, { state: { ...base, offer: { currentLpa: 9, movesUsed: 0 } } }), one = node("1", "r", { state: { ...base, topicsCovered: ["reason"], offer: { currentLpa: 9.5, movesUsed: 1 } } });
    expect(changedAt("offer", [r, one], one)).toEqual(["Covered: Your reason", "Offer moved from ₹9 lakh to ₹9.5 lakh"]);
  });
});
