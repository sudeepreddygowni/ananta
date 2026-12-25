/** The few WebGL2 calls the artwork needs. No library: three programs, no scene graph. */
export type Uniforms = Record<string, number | readonly number[]>;
export type Program = { use(values: Uniforms): void; at(name: string): WebGLUniformLocation | null };

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${source}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "link");
  const seen = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => { if (!seen.has(name)) seen.set(name, gl.getUniformLocation(p, name)); return seen.get(name)!; };
  return {
    at,
    use(values) {
      gl.useProgram(p);
      for (const [name, v] of Object.entries(values)) {
        const to = at(name);
        if (!to) continue;
        if (typeof v === "number") gl.uniform1f(to, v);
        else if (v.length === 2) gl.uniform2fv(to, v as number[]);
        else if (v.length === 3) gl.uniform3fv(to, v as number[]);
        else gl.uniform4fv(to, v as number[]);
      }
    },
  };
}

/** One triangle that covers the canvas; no buffers needed. */
export const COVER = "void main(){ gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }";
export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
