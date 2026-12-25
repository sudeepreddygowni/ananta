import { DEGREE, MIDDLE } from "./tiling";

/** Order matters: 1 to 10 get darker, then the four strokes. */
export const NETWORK_GLYPHS = " .:-=+*#%0@-/|\\";

const CENTRE = (1 + MIDDLE * MIDDLE) / (2 * MIDDLE); // the circle that mirrors a hub onto its neighbour
const f = (n: number) => n.toFixed(8);

/** Every character asks where it stands in the tiling: how far from the nearest link, and from the nearest hub. */
export const NETWORK_FIELD = `
uniform vec3 DISC;           // centre and radius, in pixels
uniform vec4 BACK;           // from the picture to the tiling
uniform vec4 WAVE_A, WAVE_B; // where it began, how far it has got, how strong it is
uniform vec3 TOUCH;          // pointer in the disc, and how strong
uniform float GROWN, TIME;
const float SLICE = ${f((2 * Math.PI) / DEGREE)}, MIRROR = ${f(CENTRE)}, POWER = ${f(CENTRE * CENTRE - 1)};

vec2 times(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 over(vec2 a, vec2 b) { return vec2(dot(a, b), a.y * b.x - a.x * b.y) / dot(b, b); }
float apart(vec2 a, vec2 b) { return 2. * atanh(min(length(over(a - b, vec2(1, 0) - times(vec2(b.x, -b.y), a))), .99999)); }
vec2 tiling(vec2 z) { return over(times(BACK.xy, z) + BACK.zw, times(vec2(BACK.z, -BACK.w), z) + vec2(BACK.x, -BACK.y)); }
float noise(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }

vec2 near(vec2 z) { // distance to the nearest link, distance to the nearest hub
  for (int i = 0; i < 28; i++) {
    float a = atan(z.y, z.x);
    a = abs(a - SLICE * floor(a / SLICE + .5));
    z = length(z) * vec2(cos(a), sin(a));
    vec2 q = z - vec2(MIRROR, 0);
    float m = dot(q, q);
    if (m > POWER * .99999) break;
    z = vec2(MIRROR, 0) + q * (POWER / m);
  }
  float s = dot(z, z);
  return vec2(asinh(2. * z.y / max(1. - s, 1e-6)), 2. * atanh(min(sqrt(s), .9999)));
}
vec2 at(vec2 p) { return near(tiling((p - DISC.xy) / DISC.z)); }
float ring(vec2 z, vec4 w) { float d = (apart(z, w.xy) - w.z) / (.2 + .09 * w.z); return w.w * exp(-d * d); }

vec4 character(vec2 p, vec2 id) {
  vec2 z = (p - DISC.xy) / DISC.z;
  float r = length(z);
  if (r > .9985) return vec4(0);
  float unit = 2. / (DISC.z * (1. - r * r)); // one pixel, measured in the tiling
  vec2 here = tiling(z);
  float reach = 2. * atanh(r);
  if (reach > GROWN) return vec4(0);

  float touch = TOUCH.z * exp(-pow(apart(z, TOUCH.xy), 2.) * 2.6);
  float wave = min(1.2, ring(here, WAVE_A) + ring(here, WAVE_B));
  float wide = .047 * (1. + .85 * wave + .55 * touch), round = .165 * (1. + .22 * wave + .3 * touch);

  float link = 0., hub = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 d = at(p + (vec2(i % 3, i / 3) - 1.) * CELL / 3.);
    link += (1. - smoothstep(wide * .5, wide + unit * 1.5, d.x)) * (1. - .5 * min(1., d.x * d.x / (wide * wide)));
    hub += (1. - smoothstep(round * .75, round + unit * 1.5, d.y)) * (1. - .45 * min(1., pow(d.y / round, 3.)));
  }
  link /= 9.; hub /= 9.;

  vec2 mid = near(here);
  float fine = unit * CELL.y;                       // how much of the tiling one character covers
  float air = (.035 + .15 * exp(-mid.x * 7.) + .10 * exp(-mid.y * 2.6)) * smoothstep(1.3, .2, fine);
  air += wave * .3 * exp(-mid.x * 4.) + touch * .16;
  float tone = max(max(link, hub), air), strength, glyph;

  if (hub > .3) glyph = hub > .78 ? 10. : hub > .52 ? 7. : 9.;
  else if (link > .15 && wide / unit < CELL.y * .6) {  // too thin for shading: draw the direction instead
    float dx = at(p + vec2(1.5, 0)).x - at(p - vec2(1.5, 0)).x, dy = at(p + vec2(0, 1.5)).x - at(p - vec2(0, 1.5)).x;
    float turn = mod(atan(dx, dy) / 3.14159265 * 4. + 4.5, 4.); // the way the link runs, in eighths of a turn
    glyph = wave > .45 ? 7. : 11. + floor(turn);
  } else glyph = tone < .02 ? 0. : clamp(1. + floor(tone * 9.6), 1., 10.);

  strength = link > .15 || hub > .3 ? .62 + .5 * max(link, hub) : .5 + 1.1 * tone;
  float born = smoothstep(0., 1.1, GROWN - reach);
  if (born < 1. && tone > .1 && noise(id + floor(TIME * 18.)) > born) glyph = 1. + floor(noise(id.yx + floor(TIME * 18.)) * 13.);
  float ink = clamp(.5 + (.16 + .34 * smoothstep(.3, .7, fine)) * smoothstep(.45, .95, hub) + .5 * wave * step(.12, max(link, hub)), 0., 1.);
  if (link < .15 && hub < .3) ink = .38;
  return vec4(glyph / 255., min(1., strength), ink, 1);
}
`;
