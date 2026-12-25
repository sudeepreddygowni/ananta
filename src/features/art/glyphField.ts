import { COVER, program, rgb, type Uniforms } from "./gl";
import type { Size } from "./useArt";

export type Inks = { background: string; light: string; main: string; deep: string };
type Options = { glyphs: string; cell: [number, number]; small?: [number, number]; font: string; weight: number; inks: Inks; field: string };

/**
 * Draws a picture out of characters. A small texture holds one texel per character: which glyph, how strong, which ink.
 * `field` is GLSL that defines `vec4 character(vec2 p, vec2 id)`, with p in CSS pixels. A second pass sets the type.
 */
export function glyphField(gl: WebGL2RenderingContext, o: Options) {
  const glyphs = [...o.glyphs];
  const think = program(gl, COVER, `uniform vec2 CELL; out vec4 o;\n${o.field}\nvoid main(){ vec2 id = floor(gl_FragCoord.xy); o = character((id + .5) * CELL, id); }`);
  const set = program(gl, COVER, `uniform sampler2D PLAN, SHEET; uniform vec2 BOX; uniform float HIGH, COUNT; uniform vec3 PAPER, LIGHT, MAIN, DEEP; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.x, HIGH - gl_FragCoord.y), box = ivec2(BOX), id = p / box;
  vec4 c = texelFetch(PLAN, id, 0);
  float m = texelFetch(SHEET, ivec2(int(c.r * 255. + .5) * box.x, 0) + p - id * box, 0).r * c.g;
  vec3 ink = c.b < .5 ? mix(LIGHT, MAIN, c.b * 2.) : mix(MAIN, DEEP, c.b * 2. - 1.);
  o = vec4(mix(PAPER, ink, m), 1);
}`);
  const texture = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    return t;
  };
  const plan = texture(), sheet = texture(), buffer = gl.createFramebuffer();
  let cols = 0, rows = 0, bw = 0, bh = 0, dpr = 1;

  return {
    cell: (): [number, number] => [bw / dpr, bh / dpr],
    resize({ width, height, dpr: d }: Size) {
      const [cw, ch] = width < 700 && o.small ? o.small : o.cell;
      dpr = d; bw = Math.max(3, Math.round(cw * d)); bh = Math.max(4, Math.round(ch * d));
      cols = Math.ceil((width * d) / bw); rows = Math.ceil((height * d) / bh);
      gl.bindTexture(gl.TEXTURE_2D, plan);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, plan, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      const c = document.createElement("canvas");
      c.width = bw * glyphs.length; c.height = bh;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.font = `${o.weight} ${bh * 1.12}px ${o.font}, monospace`;
      glyphs.forEach((ch, i) => { g.save(); g.beginPath(); g.rect(i * bw, 0, bw, bh); g.clip(); g.fillText(ch, (i + 0.5) * bw, bh * 0.8); g.restore(); });
      gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    },
    draw(values: Uniforms) {
      if (!cols) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.viewport(0, 0, cols, rows);
      think.use({ CELL: [bw / dpr, bh / dpr], ...values });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      set.use({ BOX: [bw, bh], HIGH: gl.drawingBufferHeight, COUNT: glyphs.length, PAPER: rgb(o.inks.background), LIGHT: rgb(o.inks.light), MAIN: rgb(o.inks.main), DEEP: rgb(o.inks.deep) });
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.uniform1i(set.at("SHEET"), 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, plan); gl.uniform1i(set.at("PLAN"), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
