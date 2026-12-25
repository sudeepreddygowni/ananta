import { describe, expect, it } from "vitest";
import { along, STEPS, story, strands } from "@/features/landing/strand";

const gap = (p: number, u: number, wide = true) => { const { a, b } = strands(story(p), wide, 0), x = along(a, u), y = along(b, u); return Math.hypot(x[0] - y[0], x[1] - y[1]); };

describe("one strand, two answers", () => {
  it("starts as a single strand from end to end", () => { for (const wide of [true, false]) for (const u of [0, 0.3, 0.6, 1]) expect(gap(0, u, wide)).toBeLessThan(1e-9); });
  it("ends as two paths that still share their beginning", () => {
    for (const wide of [true, false]) { expect(gap(1, 0.05, wide)).toBeLessThan(0.01); expect(gap(1, 0.75, wide)).toBeGreaterThan(0.25); }
  });
  it("opens steadily and never closes again", () => {
    const seen = Array.from({ length: 41 }, (_, i) => gap(i / 40, 0.8));
    seen.slice(1).forEach((g, i) => expect(g).toBeGreaterThanOrEqual(seen[i]! - 1e-9));
  });
  it("shows each answer only after its path has moved away", () => {
    expect(story(STEPS[0]!).a).toBeGreaterThan(0.4);
    expect(story(STEPS[2]!).b).toBeGreaterThan(0.4);
    expect([...STEPS].sort((x, y) => x - y)).toEqual([...STEPS]);
  });
  it("sends the signal down the first path, then the second", () => {
    const first = story(0.32).signals, second = story(0.62).signals;
    expect(first.a.power).toBeGreaterThan(0); expect(first.b.power).toBe(0);
    expect(second.b.power).toBeGreaterThan(0); expect(second.a.power).toBe(0);
  });
});
