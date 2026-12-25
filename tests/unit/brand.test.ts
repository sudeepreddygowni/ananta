import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HORIZON, HORIZON_SMALL } from "@/components/Logo";

const read = (p: string) => readFileSync(p, "utf8");
const COLOURS = { black: "#111111", white: "#f2f1eb", cobalt: "#1535ff" };

describe("brand assets", () => {
  it.each(Object.entries(COLOURS))("ships a transparent %s symbol and logo with the approved geometry", (name, hex) => {
    for (const kind of ["symbol", "logo"]) {
      const svg = read(`public/brand/ananta-${kind}-${name}.svg`);
      expect(svg).toContain(HORIZON);
      expect(svg).toContain(`fill="${hex}"`);
      expect(svg).not.toMatch(/<rect|<image|<script/);
    }
  });
  it("uses the small drawing for a favicon that adapts to dark browsers", () => {
    const svg = read("src/app/icon.svg");
    expect(svg).toContain(HORIZON_SMALL);
    expect(svg).toContain("prefers-color-scheme:dark");
  });
  it("has the fallback and social images at their expected sizes", () => {
    const size = (p: string) => { const b = readFileSync(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
    expect(size("src/app/apple-icon.png")).toEqual([180, 180]);
    expect(size("src/app/opengraph-image.png")).toEqual([1200, 630]);
    expect(size("public/brand/ananta-avatar.png")).toEqual([1024, 1024]);
    for (const n of [16, 32, 192, 512]) expect(size(`public/brand/ananta-icon-${n}.png`)).toEqual([n, n]);
    expect(existsSync("src/app/favicon.ico")).toBe(true);
  });
});
