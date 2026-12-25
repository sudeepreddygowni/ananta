import { describe, expect, it } from "vitest";
import { atlasLayout, clearSide, link, type Spot } from "@/features/landing/atlasLayout";
import { SAMPLE } from "@/features/landing/sample";
import { childrenOf } from "@/features/simulation/engine/tree";

const size = (p: Spot) => Math.hypot(p.x, p.y);
const layouts = SAMPLE.map((n) => ({ focus: n.id, spots: atlasLayout(SAMPLE, n.id) }));

describe("conversation atlas", () => {
  it("places every real turn once, with the start in the middle", () => {
    for (const { spots } of layouts) { expect([...spots.keys()].sort()).toEqual(SAMPLE.map((n) => n.id).sort()); expect(size(spots.get("start")!)).toBe(0); }
  });
  it("puts each reply further out than the turn it answers, and inside the frame", () => {
    for (const { spots } of layouts) for (const n of SAMPLE) {
      expect(size(spots.get(n.id)!)).toBeLessThanOrEqual(1.0001);
      if (n.parentId) expect(size(spots.get(n.id)!)).toBeGreaterThan(size(spots.get(n.parentId)!));
    }
  });
  it("uses the whole field rather than one corner", () => {
    for (const { spots } of layouts) for (const sign of [1, -1]) for (const axis of ["x", "y"] as const) expect(Math.max(...[...spots.values()].map((p) => p[axis] * sign))).toBeGreaterThan(0.75);
  });
  it("keeps turns far enough apart to touch", () => {
    for (const { spots } of layouts) { const all = [...spots.values()]; all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} ${b.id}`).toBeGreaterThan(0.17))); }
  });
  it("lays one bundle of threads for every ending, and none is lost where a path divides", () => {
    const { spots } = layouts[0]!;
    for (const n of SAMPLE) { const kids = childrenOf(SAMPLE, n.id); expect(spots.get(n.id)!.endings).toBe(kids.length ? kids.reduce((sum, k) => sum + spots.get(k.id)!.endings, 0) : 1); }
  });
  it("gives the chosen path more room", () => {
    const wide = (focus: string) => { const s = atlasLayout(SAMPLE, focus); return Math.hypot(s.get("f2")!.x - s.get("b3")!.x, s.get("f2")!.y - s.get("b3")!.y); };
    expect(wide("f2")).toBeGreaterThan(wide("g1"));
  });
  it("puts each label where no thread leaves the turn", () => {
    for (const { spots } of layouts) for (const me of spots.values()) for (const o of spots.values()) {
      if (o.parentId !== me.id && me.parentId !== o.id) continue;
      const d = clearSide(spots, me.id) - Math.atan2(o.y - me.y, o.x - me.x);
      expect(Math.cos(d), `${me.id} ${o.id}`).toBeLessThan(0.72);
    }
  });
  it("draws a link that starts and ends on its turns", () => {
    const a = { x: 0, y: 0 }, b = { x: 100, y: 40 }, at = link(a, b, { x: 1, y: 0 }, { x: 0, y: 1 });
    expect(at(0)).toEqual(a); expect(at(1).x).toBeCloseTo(100); expect(at(1).y).toBeCloseTo(40);
  });
});
