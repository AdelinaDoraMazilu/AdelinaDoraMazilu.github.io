// ── THE WATER OF THE NAVBAR ──
// A long body of clear water that lies over the scene. It has a real surface: every pixel knows its height and slope,
// and from these follow the bent view of the river behind it, the mirrored sky, the glints of the sun and the shadow.
// Two things move the surface:
//   swell     long, low waves that the breeze sends through the bar, always from the right
//   rings     run out from a leaf that touches the water (leaves.js), are partly thrown back by the edge, and fade
// All lengths are CSS pixels, y runs down. bar(gl) only needs a texture of the scene, still or moving.

const GRAIN = 1.5;                                                       // the surface is worked out for every square of this size
const WAVES = 16, STEEP = .095, PACE = 27;                               // the swell: how many waves, how steep they are together, how fast they run
const SWELL = (() => { let n = 42; const dice = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: WAVES }, (_, i) => { const k = 6.2832 / (19 * 8.5 ** (i / (WAVES - 1))), to = Math.PI + (dice() - .5) * 2.6; return { x: Math.cos(to) * k, y: Math.sin(to) * k, high: STEEP * Math.sqrt(2 / WAVES) / k, turn: Math.sqrt(PACE * k), at: dice() * 6.2832 }; }); })();

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uSize; uniform vec4 uBar; uniform vec4 uOpen; uniform vec3 uBead[9]; uniform vec4 uLeaf[3]; uniform vec3 uFloat[3], uLean[3]; uniform vec3 uPool; uniform float uTime, uNight;           // uNight: 0 in the light of the sun, 1 in the light of the moon
float pill(vec2 p, vec4 b, float r) { vec2 q = abs(p - (b.xy + b.zw) * .5) - (b.zw - b.xy) * .5 + r; return r - length(max(q, 0.)) - min(max(q.x, q.y), 0.); }
// how far inside the water (minus: outside). The outline is a little uneven, as water lies on glass
float inside(vec2 p) {
  float t = sin(p.x * .0121 + 1.3) * 1.5 + sin(p.x * .0293 + .4) * .8 + sin(p.x * .0049 + 2.) * 1.7, u = sin(p.x * .0103 + 4.) * 1.6 + sin(p.x * .0247 + 2.2) * .9 + sin(p.x * .0057) * 1.6, m = smoothstep(uBar.y, uBar.w, p.y);
  float e = min(p.x - uBar.x, uBar.z - p.x); e = (1. - smoothstep(20., 120., e)) * 2.2;
  return pill(p, uBar, (uBar.w - uBar.y) * .5 - .5) - mix(2.2 + t - e, 2.2 + u - e, m); }
`;
const QUAD = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a * 2. - 1., 0., 1.); }`;

/** the same as inside() above, for the scripts */
export function inside({ bar: [x0, y0, x1, y1] }, x, y) {
  const step = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, s = Math.sin, r = (y1 - y0) / 2 - .5;
  const t = s(x * .0121 + 1.3) * 1.5 + s(x * .0293 + .4) * .8 + s(x * .0049 + 2) * 1.7, u = s(x * .0103 + 4) * 1.6 + s(x * .0247 + 2.2) * .9 + s(x * .0057) * 1.6, m = step(y0, y1, y), e = (1 - step(20, 120, Math.min(x - x0, x1 - x))) * 2.2;
  const a = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, b = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
  return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0) - 2.2 - t * (1 - m) - u * m + e; }

// ── the surface ──
// Every set of rings is a formula: they start at the rim of the leaf and run outwards, the first ones are the finest,
// behind them the water calms down. The upper and lower edge throw a part of them back.
const RUN = 80, FADE = .40, BACK = .34, SETS = 8;                         // pixels a second; how fast rings fade; how much the edge throws back; how many sets at the same time
const RING = `
uniform vec4 uSwell[${WAVES}], uRing[${SETS}], uKind[${SETS}];                                    // uRing: x, y, age, strength; uKind: radius at the start, width of one ring, direction and strength of its long side
void ring(vec2 p, vec2 from, vec4 e, vec4 f, float share, inout vec4 o) {
  vec2 n = p - from; float far = max(length(n), .01); n /= far; float c = dot(n, vec2(cos(f.z), sin(f.z))), r = f.x * (1. + f.w * (c * c - .5)), u = ${RUN.toFixed(1)} * e.z - far + r; if (u <= 0.) return;
  float soft = f.y * 1.5, fine = exp(-u / soft), k = 6.2832 / f.y, a = e.w * share * smoothstep(0., f.y, u) * exp(-u / (f.y * 3.2) - e.z * ${FADE.toFixed(2)}) * sqrt(r / max(far, r)) * smoothstep(0., r * .8, far), at = k * (u + .7 * soft * (1. - fine)); k *= 1. + .7 * fine;
  o += vec4(n * a * k * sin(at), a * cos(at), -a * k * k * cos(at)); }
`;
// the surface: slope x, slope y, height, how much it is curved. First all of it, then the rings alone
const SURFACE = HEAD + RING + `
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2;
void main() {
  vec2 p = gl_FragCoord.xy * ${GRAIN.toFixed(2)} + vec2(0., uPool.x); o = o2 = vec4(0.);
  for (int j = 0; j < ${WAVES}; j++) { vec4 s = uSwell[j]; float a = dot(s.xy, p) + s.w; o += vec4(s.z * cos(a) * s.xy, s.z * sin(a), -s.z * sin(a) * dot(s.xy, s.xy)); }
  vec2 q = p + o.xy * 14.;                                               // the swell bends the rings a little
  for (int j = 0; j < ${SETS}; j++) { vec4 e = uRing[j]; if (e.w <= 0.) continue; ring(q, e.xy, e, uKind[j], 1., o2); ring(q, vec2(e.x, 2. * uBar.y - e.y), e, uKind[j], ${BACK.toFixed(2)}, o2); ring(q, vec2(e.x, 2. * uBar.w - e.y), e, uKind[j], ${BACK.toFixed(2)}, o2); }
  o += o2;
}`;

/** the surface of the water for the scripts: it knows the time and the rings. s: see bar() */
export function surface(s) {
  const swell = SWELL.map(w => [w.x, w.y, w.high, w.at]), none = () => [0, 0, 0, 0], ring = Array.from({ length: SETS }, none), kind = Array.from({ length: SETS }, none), ends = [2 * s.bar[1], 2 * s.bar[3]], ease = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
  return { top: s.bar[1] - 6, wide: s.size[0], tall: s.bar[3] - s.bar[1] + 12, swell, ring, kind, get calm() { return ring.every(e => e[3] === 0); },
    /** rings start at (x, y). strong: height in pixels, radius: of what touched the water, width: of one ring, turned and longer: if it is longer in one direction */
    start(x, y, strong, radius, width, turned = 0, longer = 0) { let i = 0; for (let j = 1; j < SETS; j++) if (ring[i][3] > 0 && (ring[j][3] === 0 || ring[j][3] * Math.exp(-ring[j][2]) < ring[i][3] * Math.exp(-ring[i][2]))) i = j; ring[i] = [x, y, 0, strong]; kind[i] = [radius, width, turned, longer]; },
    step(dt, time) { for (let i = 0; i < WAVES; i++) swell[i][3] = (SWELL[i].at - SWELL[i].turn * time) % 6.283185307; for (const e of ring) if (e[3] > 0 && (e[2] += dt) > 6) e[3] = 0; },
    /** slope to the right, slope down and height of the water at one spot (the same formula as in the shader above) */
    at(x, y, out) { let gx = 0, gy = 0, z = 0; for (const [kx, ky, high, at] of swell) { const p = kx * x + ky * y + at, d = Math.cos(p) * high; gx += kx * d; gy += ky * d; z += Math.sin(p) * high; }
      for (let j = 0; j < SETS; j++) { const [ex, ey, age, strong] = ring[j]; if (!strong) continue; const [r0, wide, turned, longer] = kind[j]; for (let m = 0; m < 3; m++) { let nx = x - ex, ny = y - (m ? ends[m - 1] - ey : ey); const far = Math.max(Math.hypot(nx, ny), .01); nx /= far; ny /= far; const c = nx * Math.cos(turned) + ny * Math.sin(turned), r = r0 * (1 + longer * (c * c - .5)), u = RUN * age - far + r; if (u <= 0) continue;
        const soft = wide * 1.5, fine = Math.exp(-u / soft), k = 6.2832 / wide, a = strong * (m ? BACK : 1) * ease(u / wide) * Math.exp(-u / (wide * 3.2) - age * FADE) * Math.sqrt(r / Math.max(far, r)) * ease(far / r / .8), at = k * (u + .7 * soft * (1 - fine)), d = a * k * (1 + .7 * fine) * Math.sin(at); gx += nx * d; gy += ny * d; z += a * Math.cos(at); } }
      out[0] = gx; out[1] = gy; out[2] = z; return out; },
  };
}

// the shape of the water, worked out once for every size of the window: slope, height and distance from the edge; and how light gathers in the drops
const SHAPE = HEAD + `
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2; uniform float uDpr; uniform vec3 uSun;
float rise(float d, float r) { float t = 1. - clamp(d / r, 0., 1.); return sqrt(max(1. - t * t * sqrt(t), 0.)); }
float height(vec2 p) {
  float d = inside(p), h = d > 0. ? 17. * rise(d, 21.) : 0.;
  if (d > 0.) { float e = pill(p, uOpen, (uOpen.w - uOpen.y) * .5); if (e > 0.) h += 7. * rise(e, 17.); }
  for (int i = 0; i < 9; i++) { vec3 b = uBead[i]; float r = length((p - b.xy) * vec2(1., 1.06)); if (r < b.z) h = max(h, .92 * sqrt(b.z * b.z - r * r)); }
  return h; }
float wet(vec2 p) { float d = inside(p); for (int i = 0; i < 9; i++) d = max(d, uBead[i].z - length((p - uBead[i].xy) * vec2(1., 1.06))); return d; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr, e = vec2(.75, 0.); float d = wet(p), glow = 0.;
  vec2 g = d > -2. ? vec2(height(p + e.xy) - height(p - e.xy), height(p + e.yx) - height(p - e.yx)) / 1.5 : vec2(0.); g *= min(1., 5. / max(length(g), 1e-4));
  for (int i = 0; i < 9; i++) { vec3 z = uBead[i]; vec2 v = (p - z.xy) / z.z; if (dot(v, v) < 1.1) glow = max(glow, 1.5 * smoothstep(-.1, .85, -dot(v, uSun.xy) / .62) * (1. - smoothstep(.7, 1., length(v)))); }
  o = vec4(g, d > 0. ? height(p) : 0., d); o2 = vec4(inside(p), glow, smoothstep(-13., 9., wet(p + vec2(7., -8.))), 1.);
}`;

/** how the light of the sun or the moon falls on a leaf, for leaves on the water and in the air. c: its colour, form: its picture of slopes, lean: how it is tilted, wet: 1 on the water, rim: 1 at its edge */
export const LEAFLIGHT = `
vec3 leafLight(vec3 c, vec3 form, float turned, vec2 lean, float wet, float rim, vec3 sun) {
  vec2 v = (form.xy - .5) * 2.4 * vec2(1., -1.); float s = sin(turned), k = cos(turned); v = vec2(k * v.x - s * v.y, s * v.x + k * v.y);
  vec3 n = normalize(vec3(-v * 1.25 - lean, 1.)); float li = max(dot(n, sun), 0.) / sun.z; vec3 r = reflect(vec3(0., 0., -1.), n);
  vec3 pale = mix(c, dot(c, vec3(.3, .6, .1)) * vec3(.90, 1., 1.02), .30) * (vec3(.09, .16, .25) + vec3(.57, .62, .54) * li);          // by moonlight: pale gold, with blue shade
  c = mix(c * (.30 + .74 * li), pale, uNight) * mix(1., .93, wet) + pow(max(dot(r, sun), 0.), 26.) * mix(vec3(.16), vec3(.07, .09, .11), uNight); return mix(c, c * vec3(.80, .86, .82), wet * rim); }
`;

const WATER = HEAD + LEAFLIGHT + `
const float SHEEN = 0.42, DARK = 1.8, LENS = 0.90;
out vec4 o; uniform sampler2D uScene, uSurface, uRings, uLeaves, uForm, uShape, uShape2; uniform vec4 uMap; uniform vec3 uSun; uniform float uDpr, uCalm, uLive;
// a leaf: where the point p lies on it
vec3 onLeaf(int i, vec2 p) { vec2 q = p - uLeaf[i].xy; float s = sin(uLeaf[i].z), c = cos(uLeaf[i].z); q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y) / uLeaf[i].w + .5; float in1 = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); return vec3((q.x + uLean[i].z) / 3., q.y, in1); }
float leafAt(int i, vec2 p, float lod) { vec3 q = onLeaf(i, p); return q.z * textureLod(uLeaves, q.xy, lod).a; }
vec2 pool(vec2 p) { return vec2(p.x, p.y - uPool.x) / uPool.yz; }
vec4 surface(vec2 p) { return texture(uSurface, pool(p)); }
// the leaves press the water down a little: the bent rim around them
float press(vec2 p) { float a = 0.; for (int i = 0; i < 3; i++) a += leafAt(i, p, 3.4) * uFloat[i].x; return a; }
vec3 scene(vec2 p) { vec3 c = texture(uScene, (p - uMap.xy) / uMap.zw).rgb; return uLive > .5 ? mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)) : c; }          // the living river comes in screen colours
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
// what the surface mirrors: a bright sky with clouds, at night a dark blue one, and dark tree tops all around the horizon
vec3 sky(vec3 r) { float c = soft(r.xy * 4.6 + 4.3) * .7 + soft(r.xy * 10.) * .3; vec3 s = mix(vec3(.50, 1.10, 1.9), vec3(2.5, 3.1, 3.5), smoothstep(.30, .85, c)); s = mix(s, vec3(3.2, 3.3, 3.3), (1. - smoothstep(.35, .80, r.z)) * .7);
  vec3 dark = mix(mix(vec3(.018, .050, .14), vec3(.12, .20, .34), smoothstep(.40, .90, c)), vec3(.09, .21, .42), (1. - smoothstep(.35, .80, r.z)) * .7); s = mix(s, dark, uNight);
  return mix(mix(vec3(.030, .055, .030), vec3(.002, .005, .011), uNight), s, smoothstep(.10, .30, r.z + (soft(vec2(atan(r.y, r.x) * 9., 2.)) - .5) * .22)); }
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  // the outline moves with the water: it swells where a wave arrives and sinks back behind it
  vec2 mid = vec2(clamp(p.x, uBar.x + 38., uBar.z - 38.), (uBar.y + uBar.w) * .5), to = p - mid; float far = length(to); to /= max(far, 1e-3);
  vec2 q0 = p - to * clamp(surface(mid + to * 27.).z * .34, -2.2, 2.2) * smoothstep(8., 30., far) * (1. - smoothstep(44., 58., far)), uv = vec2(q0.x, uSize.y - q0.y) / uSize;
  vec4 s1 = texture(uShape, uv), s2 = texture(uShape2, uv); float d = s1.w, b = s2.x, bay = smoothstep(0., 10., b), aa = clamp(d * uDpr + .5, 0., 1.); vec3 c = scene(p);
  // the shadow of the water beside it, with some light gathered in it
  float sh = s2.z; vec3 dry = c * (1. - .50 * sh); dry *= 1. - .35 * smoothstep(-3.5, 0., d);
  if (aa > 0.) {
    bool leaf = false; for (int i = 0; i < 3; i++) leaf = leaf || length(p - uLeaf[i].xy) < 66. + .7 * uFloat[i].y;
    float h = s1.z; vec2 g = s1.xy + bay * surface(p).xy, ring = bay * texture(uRings, pool(p)).xy; vec2 lg = vec2(0.); if (leaf) lg = vec2(press(p + vec2(1.5, 0.)) - press(p - vec2(1.5, 0.)), press(p + vec2(0., 1.5)) - press(p - vec2(0., 1.5))) / 3.;
    vec3 n = normalize(vec3(-g + lg * 2.2, 1.)); float deep = h + 24.;
    // the bent view: each colour a little differently, as in every real drop
    vec3 w; vec3 t0 = refract(vec3(0., 0., -1.), n, 1. / 1.325), t1 = refract(vec3(0., 0., -1.), n, 1. / 1.335), t2 = refract(vec3(0., 0., -1.), n, 1. / 1.350); vec2 k = t1.xy / -t1.z * deep;
    w.r = scene(p + t0.xy / -t0.z * deep).r; w.g = scene(p + k).g; w.b = scene(p + t2.xy / -t2.z * deep).b;
    // light that the waves and the rounded edge gather on the ground: bright lines, brightest away from the sun
    float lens = surface(p + k + uSun.xy * 15.).w * 9., rim = dot(normalize(s1.xy + 1e-5), uSun.xy);
    float gather = min(1. / max(1. + lens * LENS, .27) - 1., 1.5) * bay, glow = max(s2.y, smoothstep(1., 7., b) * (1. - smoothstep(8., 30., b)) * smoothstep(-.1, .9, rim));
    float l = dot(w, vec3(.25, .65, .10)); w = w / (1. + uCalm * l) * (1. + gather * .55); w = mix(w, w * vec3(.62, 1.02, 1.08) + mix(vec3(.002, .040, .054), vec3(.0006, .0075, .024), uNight) * (1. + gather * .8), .72); w += glow * mix(vec3(.30, .56, .58), vec3(.045, .20, .44), uNight) * (.42 + w * 1.6);
    // the drop under the open page: a clear, bright blue. At night it glows, and lights the water around it
    float q = pill(p, uOpen, (uOpen.w - uOpen.y) * .5), on = smoothstep(-1., 2., q) * step(0., b); w += uNight * vec3(.004, .070, .23) * exp(min(q, 0.) / 13.) * (1. - on) * smoothstep(0., 8., b); if (on > 0.) { float low = smoothstep(uOpen.y, uOpen.w, p.y); vec3 blue = mix(mix(vec3(.012, .175, .52), vec3(.020, .42, .80), low * low), mix(vec3(.004, .085, .40), vec3(.010, .32, .92), low * low), uNight); blue += mix(vec3(.12, .46, .50), vec3(.05, .40, .75), uNight) * smoothstep(1., 7., q) * (1. - smoothstep(5., 21., q)) * smoothstep(-.1, .8, rim); w = mix(w, blue + w * .45 + max(gather, 0.) * vec3(.03, .10, .12), on * .84); }
    // shadows of the leaves on the ground, seen through the water. Under a leaf in the air the shadow is further away and softer
    if (leaf) for (int i = 0; i < 3; i++) w *= 1. - mix(.62, .56, clamp(uFloat[i].y / 40., 0., 1.)) * smoothstep(3., 17., b) * leafAt(i, p + k * .6 + uSun.xy * (13. + uFloat[i].y * 1.2), 2.6 + .035 * uFloat[i].y);
    w *= 1. - .35 * smoothstep(.02, .3, length(lg)); w += mix(vec3(.75, .95, 1.), vec3(.18, .31, .46), uNight) * pow(clamp(dot(lg, -uSun.xy) * 6., 0., 1.), 1.6) * .75;            // dark and bright side of the rim around a leaf
    // the mirror
    n = normalize(vec3(-g, 1.)); vec3 r = reflect(vec3(0., 0., -1.), n); float fr = .036 + .964 * pow(1. - n.z, 4.6); w = mix(w, sky(r), clamp(fr, 0., .92));
    float s = max(dot(r, uSun), 0.), edge = smoothstep(.12, .5, length(s1.xy)); w += pow(s, mix(2400., 420., edge)) * 9. * edge * mix(vec3(1., .97, .90), vec3(.62, .70, .76), uNight) + pow(s, 38.) * .16 * edge * mix(vec3(1., .97, .9), vec3(.30, .45, .60), uNight);
    // rings: the bright sky around the sun lies on the side of every ripple that faces it, the other side is darker
    float sheen = pow(max(dot(reflect(vec3(0., 0., -1.), normalize(vec3(-ring, 1.))), uSun), 0.), 11.) - .069, away = dot(ring, uSun.xy); w *= 1. - clamp(away * DARK, 0., .5) * (1. - edge); w += max(sheen, 0.) * SHEEN * (1. - edge) * mix(vec3(.93, 1., 1.02), vec3(.29, .46, .68), uNight);
    // a long bright line on the upper edge, a softer one on the lower edge, as on every clear body of water
    float up = -r.y / max(length(r.yz), 1e-3), wob = (soft(vec2(p.x * .021, 1. + uTime * .17)) - .5) * .14; w += exp(-pow((up - .66 - wob) / .055, 2.)) * smoothstep(.2, .8, soft(vec2(p.x * .013 + uTime * .05, 5.)) + .25) * mix(vec3(.85), vec3(.24, .40, .62), uNight) * step(.4, r.z) * smoothstep(3., 6., b) + exp(-pow((up + .80 + wob) / .07, 2.)) * .30 * smoothstep(3., 6., b) * mix(vec3(.75, .97, 1.), vec3(.12, .42, .85), uNight);
    // the leaves
    if (leaf) for (int i = 0; i < 3; i++) { vec3 u = onLeaf(i, p); if (u.z * uFloat[i].z < .5) continue; float lod = max(0., log2(320. / (uLeaf[i].w * uDpr)) - .15); vec4 a = textureLod(uLeaves, u.xy, lod); if (a.a < .004) continue;
      w = mix(w, leafLight(a.rgb, textureLod(uForm, u.xy, lod).xyz, uLeaf[i].z, g * .35 * uFloat[i].x + uLean[i].xy + (p - uLeaf[i].xy) * .0022, uFloat[i].x, 1. - smoothstep(.80, .98, leafAt(i, p, 2.4)), uSun), a.a); }
    dry = mix(dry, w, aa); }
  o = vec4(mix(dry * 12.92, 1.055 * pow(max(dry, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, dry)), 1.);
}`;

/** small helpers around WebGL that bar.js and leaves.js share */
export function tools(gl) {
  const KIND = { [gl.FLOAT]: '1f', [gl.FLOAT_VEC2]: '2f', [gl.FLOAT_VEC3]: '3f', [gl.FLOAT_VEC4]: '4f' }, square = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, square); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  return {
    program(fs) { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p['s' + k] = s; } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p));
      const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = { at: gl.getUniformLocation(p, a.name), type: a.type }; } return { p, u }; },
    texture(inside, format, type, data, w, h, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); data ? gl.texImage2D(gl.TEXTURE_2D, 0, inside, format, type, data) : gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, null);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; },
    /** draws one picture with program q, its textures and its numbers */
    paint(q, tex, num) { gl.useProgram(q.p); gl.bindBuffer(gl.ARRAY_BUFFER, square); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); let i = 0; for (const k in tex) if (q.u[k]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.uniform1i(q.u[k].at, i++); } for (const k in num) if (q.u[k]) gl['uniform' + KIND[q.u[k].type] + 'v'](q.u[k].at, num[k].flat ? num[k].flat() : [num[k]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
  };
}

export const LAMP = [[.505, -.360, .784], [.430, -.270, .862]];          // where the sun stands: from the right, a little from above; and the moon, a little higher
export function bar(gl, leaves, form) {
  const { program, texture, paint } = tools(gl), P = { surface: program(SURFACE), water: program(WATER), shape: program(SHAPE) };
  const tl = texture(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, leaves, 0, 0, true), tf = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, form, 0, 0, true);
  const target = (w, h, n = 1) => { const f = gl.createFramebuffer(), t = Array.from({ length: n }, () => texture(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, w, h)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); if (n > 1) gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, t, w, h, free() { t.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(f); } }; };
  // state s: size [w,h] of the strip, bar and open [x0,y0,x1,y1], beads [[x,y,r]...], time, and for each leaf: leaf [x,y,turned,size], float [1 on the water..0 in the air, height, 1 if it is drawn here], lean [slope x, slope y, which leaf]; night: 0 or 1
  const num = (s, more) => ({ uSize: s.size, uBar: s.bar, uOpen: s.open, uBead: s.beads, uLeaf: s.leaf, uFloat: s.float, uLean: s.lean, uTime: s.time, uSun: LAMP[s.night], uNight: s.night, ...more }); let shape = null, top = null;
  return {
    texture,
    draw(s, pool, scene, map, dpr, to, live = 0) {
      const w = Math.round(s.size[0] * dpr), h = Math.round(s.size[1] * dpr), a = Math.ceil(pool.wide / GRAIN), c = Math.ceil(pool.tall / GRAIN), uPool = [pool.top, a * GRAIN, c * GRAIN];
      if (!shape || shape.of !== s || shape.dpr !== dpr || shape.night !== s.night) { if (shape) shape.free(); shape = Object.assign(target(w, h, 2), { of: s, dpr, night: s.night }); gl.viewport(0, 0, w, h); paint(P.shape, {}, num(s, { uDpr: dpr })); }
      if (!top || top.w !== a || top.h !== c) { if (top) top.free(); top = target(a, c, 2); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, top.f); gl.viewport(0, 0, a, c); paint(P.surface, {}, num(s, { uPool, uSwell: pool.swell, uRing: pool.ring, uKind: pool.kind }));
      gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); paint(P.water, { uScene: scene, uSurface: top.t[0], uRings: top.t[1], uLeaves: tl, uForm: tf, uShape: shape.t[0], uShape2: shape.t[1] }, num(s, { uPool, uMap: map, uDpr: dpr, uCalm: 3.2, uLive: live })); },
  };
}
