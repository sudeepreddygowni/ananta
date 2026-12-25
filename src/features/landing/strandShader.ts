/** The short steps each thread is drawn in, and how many threads there are to a ply: fewer where the strand is thin. */
export const PARTS = 260, PLIES = 4, LAID = { wide: 18, tall: 12 };

/**
 * Four plies of fine threads, laid like rope: threads wind round a ply, plies wind round the strand.
 * Two plies belong to each answer, so separating the paths unlays the rope without cutting a thread.
 */
export const STRAND_VERTEX = `
uniform vec2 STAGE; uniform vec2 A[10]; uniform vec2 B[10];
uniform float THICK, LONG, TURN, LAID;
uniform vec2 OPEN;                       // how far each path has moved away
uniform vec4 SIGNAL_A, SIGNAL_B;         // two signals on each path: place, power, place, power
uniform vec3 TOUCH;                      // pointer in pixels, and how strong
out float vSide, vLight, vBranch, vGlow, vAt;

vec2 spine(float b, float u) {
  float t = clamp(u, 0., 1.) * 7.; int i = min(6, int(t)); float f = t - float(i), g = 1. - f;
  vec4 w = vec4(g * g * g, 3. * f * f * f - 6. * f * f + 4., -3. * f * f * f + 3. * f * f + 3. * f + 1., f * f * f) / 6.;
  vec2 p = vec2(0);
  for (int j = 0; j < 4; j++) p += w[j] * (b < .5 ? A[i + j] : B[i + j]);
  return p * STAGE;
}
float glow(float b, float u) {
  vec4 s = b < .5 ? SIGNAL_A : SIGNAL_B;
  vec2 d = (vec2(u) - s.xz) * LONG / (THICK * 1.7);
  return s.y * exp(-d.x * d.x) + s.w * exp(-d.y * d.y);
}
vec3 thread(float ply, float k, float u) {
  float b = mod(ply, 2.), open = b < .5 ? OPEN.x : OPEN.y, s = u * LONG / THICK;
  vec2 c = spine(b, u), d = normalize(spine(b, u + .004) - spine(b, u - .004)), n = vec2(-d.y, d.x);
  float away = open * smoothstep(.2, .55, u), g = glow(b, u);
  float hand = mod(k, 2.) * 2. - 1.;
  float a = ply * 1.5707963 + s * mix(.62, b < .5 ? .34 : .86, away) - TURN;            // each path finds its own rhythm
  float loose = open * exp(-pow((u - .3) * 7., 2.));                                    // the rope opens where it divides
  float lay = THICK * mix(.52, b < .5 ? .26 : .5, away) * (1. + .5 * loose + .4 * g) * (1. + .16 * sin(s * .31 + b * 2. + TURN * .7));
  float ring = THICK * mix(.40, b < .5 ? .21 : .40, away) * (1. + .9 * loose + .75 * g);
  float w = 6.2831853 * k / LAID + hand * s * .95 + TURN * .6 * hand;
  ring *= 1. + .07 * sin(k * 2.4 + s * .4);
  vec2 q = lay * vec2(cos(a), sin(a)) + ring * vec2(cos(w), sin(w));
  vec2 p = c + n * q.x * (1. + q.y / (THICK * 9.));
  vec2 off = p - TOUCH.xy; float near = length(off);
  p += off / max(near, 1.) * TOUCH.z * THICK * .8 * exp(-near * near / (THICK * THICK * 5.));
  return vec3(p, q.y);
}
void main() {
  float ply = float(gl_InstanceID / int(LAID)), k = float(gl_InstanceID % int(LAID)), u = float(gl_VertexID / 2) / ${PARTS}.;
  vec3 p = thread(ply, k, u);
  vec2 d = normalize(thread(ply, k, u + .0012).xy - thread(ply, k, u - .0012).xy + 1e-5);
  vSide = float(gl_VertexID % 2) * 2. - 1.;
  vBranch = mod(ply, 2.); vAt = u + .07 * fract(sin(ply * 7.1 + k * 12.9898) * 43758.5); vGlow = glow(vBranch, u);
  float deep = p.z / (THICK * .95);
  vLight = clamp(.5 + .5 * deep, 0., 1.);
  vec2 at = p.xy + vec2(-d.y, d.x) * vSide * 2.4;
  gl_Position = vec4(at / STAGE * vec2(2, -2) + vec2(-1, 1), clamp(-deep * .4, -.99, .99), 1);
}`;

/** A bright core inside a dark edge: where threads cross, the edge hides the one behind, so the weave reads as over and under. */
export const STRAND_FRAGMENT = `
in float vSide, vLight, vBranch, vGlow, vAt; out vec4 o;
uniform float SHOWN, FINE; uniform vec3 GROUND, FAR, TINT, PAPER;
void main() {
  if (vAt > SHOWN) discard;
  float edge = abs(vSide) * 2.4, wide = mix(.38, .62, vLight) + .3 * min(vGlow, 1.);
  float core = 1. - smoothstep(wide, wide + FINE, edge);
  vec3 near = mix(TINT, PAPER, max(vBranch, min(1., vGlow)));
  vec3 ink = mix(FAR, near, smoothstep(.12, .85, vLight + .35 * vGlow));
  o = vec4(mix(GROUND, ink, core), 1);
}`;
