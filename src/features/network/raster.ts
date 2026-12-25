import type { Point } from "./hyperbolic";

export type Segment = { a: Point; b: Point; width: number; tone: number; level: number };
export type Raster = { cols: number; rows: number; level: Float32Array; slope: Uint8Array; tone: Uint8Array };

/** Turns lines into a grid of characters: how strong, which way it runs, and in which tone. Coordinates are in pixels. */
export function rasterise(o: { cols: number; rows: number; cell: Point; segments: readonly Segment[] }, into?: Raster): Raster {
  const { cols, rows, cell: [cw, ch], segments } = o;
  const n = cols * rows;
  const r = into && into.level.length === n && into.cols === cols ? into : { cols, rows, level: new Float32Array(n), slope: new Uint8Array(n), tone: new Uint8Array(n) };
  r.level.fill(0); r.tone.fill(0);
  for (const s of segments) {
    const [ax, ay] = s.a, dx = s.b[0] - ax, dy = s.b[1] - ay;
    const long = dx * dx + dy * dy || 1e-9;
    const reach = s.width + Math.max(cw, ch) * 0.5;
    const x0 = Math.max(0, Math.floor((Math.min(ax, s.b[0]) - reach) / cw)), x1 = Math.min(cols - 1, Math.floor((Math.max(ax, s.b[0]) + reach) / cw));
    const y0 = Math.max(0, Math.floor((Math.min(ay, s.b[1]) - reach) / ch)), y1 = Math.min(rows - 1, Math.floor((Math.max(ay, s.b[1]) + reach) / ch));
    const slope = slopeOf(dx, dy);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = (x + 0.5) * cw - ax, py = (y + 0.5) * ch - ay;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / long));
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d >= reach) continue;
      const v = (1 - d / reach) * s.level;
      const i = y * cols + x;
      if (v > r.level[i]!) { r.level[i] = v; r.slope[i] = slope; r.tone[i] = s.tone; }
    }
  }
  return r;
}

/** 0 flat, 1 rising, 2 upright, 3 falling. Screen y points down. */
function slopeOf(dx: number, dy: number): number {
  const angle = (Math.atan2(-dy, dx) + Math.PI) % Math.PI;
  return Math.round(angle / (Math.PI / 4)) % 4;
}
