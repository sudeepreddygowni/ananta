import { rasterise, type Raster, type Segment } from "./raster";

export type Palette = { background: string; dots: string; tones: readonly string[] };
export type Disc = { x: number; y: number; rx: number; ry: number };
export type Frame = { segments: Segment[]; disc: Disc; palette: Palette; dots?: boolean };

const GLYPHS = [..."·:-/|\\*%#@"];
const DOT = 0, COLON = 1, SLOPE = 2, STAR = 6, PERCENT = 7, HASH = 8, AT = 9;

/**
 * Draws character artwork on a 2D canvas from a pre-drawn sheet of glyphs.
 * 2D rather than WebGL: the browser keeps the last frame when the tab is hidden or the page is resized, so it cannot go black.
 */
export class GlyphSurface {
  width = 0; height = 0;
  /** Goes up whenever the canvas has been cleared and has to be drawn again. */
  version = 0;
  private dpr = 1; private cols = 0; private rows = 0; private cw = 0; private ch = 0;
  private sheet: HTMLCanvasElement; private sheetKey = ""; private raster: Raster | undefined; private g: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement, private cell: [number, number], private font: string) {
    const g = canvas.getContext("2d");
    if (!g) throw new Error("no 2d canvas");
    this.g = g;
    this.sheet = document.createElement("canvas");
  }

  resize(): boolean {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.width = box.width; this.height = box.height;
    const fine = box.width < 600 ? 0.84 : 1;
    this.cw = Math.round(this.cell[0] * fine * this.dpr) / this.dpr; this.ch = Math.round(this.cell[1] * fine * this.dpr) / this.dpr;
    this.cols = Math.ceil(box.width / this.cw); this.rows = Math.ceil(box.height / this.ch);
    this.canvas.width = Math.round(box.width * this.dpr); this.canvas.height = Math.round(box.height * this.dpr);
    this.sheetKey = "";
    this.version++;
    return true;
  }

  private drawSheet(p: Palette) {
    const key = [p.dots, ...p.tones, this.cw].join();
    if (key === this.sheetKey) return;
    this.sheetKey = key;
    const w = Math.round(this.cw * this.dpr), h = Math.round(this.ch * this.dpr), colours = [p.dots, ...p.tones];
    this.sheet.width = w * GLYPHS.length; this.sheet.height = h * colours.length;
    const g = this.sheet.getContext("2d")!;
    g.font = `600 ${this.ch * 0.86 * this.dpr}px ${this.font}`;
    g.textAlign = "center"; g.textBaseline = "middle";
    colours.forEach((c, row) => {
      g.fillStyle = c;
      GLYPHS.forEach((ch, i) => { g.save(); g.beginPath(); g.rect(i * w, row * h, w, h); g.clip(); g.fillText(ch, (i + 0.5) * w, (row + 0.54) * h); g.restore(); });
    });
  }

  draw({ segments, disc, palette, dots = true }: Frame) {
    if (!this.cols) return;
    this.drawSheet(palette);
    const { g, cols, rows, cw, ch } = this;
    const r = (this.raster = rasterise({ cols, rows, cell: [cw, ch], segments }, this.raster));
    const w = Math.round(cw * this.dpr), h = Math.round(ch * this.dpr);
    g.globalAlpha = 1;
    g.fillStyle = palette.background;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let y = 0, i = 0; y < rows; y++) {
      const v = ((y + 0.5) * ch - disc.y) / disc.ry;
      for (let x = 0; x < cols; x++, i++) {
        const level = r.level[i]!;
        let glyph: number, row: number;
        if (level > 0.1) {
          row = r.tone[i]! + 1;
          glyph = level > 0.84 ? AT : level > 0.7 ? HASH : level > 0.57 ? PERCENT : level > 0.46 ? STAR : level > 0.24 ? SLOPE + r.slope[i]! : COLON;
        } else {
          if (!dots || x % 2) continue;
          const u = ((x + 0.5) * cw - disc.x) / disc.rx;
          if (u * u + v * v > 0.985) continue;
          row = 0; glyph = DOT;
        }
        g.drawImage(this.sheet, glyph * w, row * h, w, h, x * w, y * h, w, h);
      }
    }
  }
}
