// ── THE WATER OF THE NAVBAR ──
// A large pool of clear water that lies over the scene. It has a real surface: every pixel knows its height and slope,
// and from these follow the bent view of the river behind it, the mirrored sky, the glints of the sun and the shadow.
// Two things move the surface:
//   swell     long, low waves that the breeze sends through the pool, always from the right
//   rings     run out from a leaf that touches the water (leaves.js), are partly thrown back by the edge, and fade
// On it lies the drawing of the navbar, as lines of foam that rise and fall with the waves. The loop of the open page is
// a drop of blue water. All lengths are CSS pixels, y runs down. bar(gl) only needs a texture of the scene, still or moving.

const GRAIN = 1.5;                                                       // the surface is worked out for every square of this size
const WAVES = 16, STEEP = .095, PACE = 27;                               // the swell: how many waves, how steep they are together, how fast they run
const SWELL = (() => { let n = 42; const dice = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: WAVES }, (_, i) => { const k = 6.2832 / (19 * 8.5 ** (i / (WAVES - 1))), to = Math.PI + (dice() - .5) * 2.6; return { x: Math.cos(to) * k, y: Math.sin(to) * k, high: STEEP * Math.sqrt(2 / WAVES) / k, turn: Math.sqrt(PACE * k), at: dice() * 6.2832 }; }); })();

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uSize; uniform vec4 uBar, uDip; uniform float uRound; uniform vec3 uBead[9]; uniform vec4 uLeaf[3]; uniform vec3 uFloat[3], uLean[3]; uniform vec3 uPool; uniform float uTime, uNight;           // uNight: 0 in the light of the sun, 1 in the light of the moon
// where the water begins and ends above and below x. Both edges are a little uneven, as water lies on glass; in the middle it reaches further down than at the sides
vec2 edges(float x) { float u = x - uSize.x * .5, t = min(abs(x - uDip.x) / uDip.y, 1.);
  return vec2(uBar.y + 4. - sin(u * .0121 + 1.3) * 1.5 - sin(u * .0293 + .4) * .8 - sin(u * .0049 + 2.) * 1.7, uBar.w - 4. + sin(u * .0103 + 4.) * 1.6 + sin(u * .0247 + 2.2) * .9 + sin(u * .0057) * 1.6 - uDip.z * (.5 - .5 * cos(3.1416 * t))); }
// how far inside the water (minus: outside). The ends of a low pool are round; a high one (the menu on phones) has round corners (uRound), and its long sides are a little uneven, too
float inside(vec2 p) { vec2 e = edges(p.x), mid = vec2(uBar.x + uBar.z, e.x + e.y) * .5; float hh = (e.y - e.x) * .5, r = min(hh, uRound), w = p.x < mid.x ? 1.3 : 4.1;
  w = smoothstep(0., 80., hh - uRound) * (sin(p.y * .0127 + w) * 1.5 + sin(p.y * .0271 + w * 2.) * .9); vec2 q = abs(p - mid) - vec2((uBar.z - uBar.x) * .5 + w, hh) + r; return r - length(max(q, 0.)) - min(max(q.x, q.y), 0.); }
`;
const QUAD = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a * 2. - 1., 0., 1.); }`;

/** the same as edges() and inside() above, for the scripts */
export function edges({ size, bar: [, y0, , y1], dip: [mid, wide, lift] }, x) { const u = x - size[0] / 2, s = Math.sin, t = Math.min(Math.abs(x - mid) / wide, 1);
  return [y0 + 4 - s(u * .0121 + 1.3) * 1.5 - s(u * .0293 + .4) * .8 - s(u * .0049 + 2) * 1.7, y1 - 4 + s(u * .0103 + 4) * 1.6 + s(u * .0247 + 2.2) * .9 + s(u * .0057) * 1.6 - lift * (.5 - .5 * Math.cos(Math.PI * t))]; }
export function inside(s, x, y) { const [up, low] = edges(s, x), hh = (low - up) / 2, r = Math.min(hh, s.round), [x0, , x1] = s.bar, mid = (x0 + x1) / 2, t = Math.min(1, Math.max(0, (hh - s.round) / 80)), c = x < mid ? 1.3 : 4.1, w = t * t * (3 - 2 * t) * (Math.sin(y * .0127 + c) * 1.5 + Math.sin(y * .0271 + c * 2) * .9);
  const a = Math.abs(x - mid) - (x1 - x0) / 2 - w + r, b = Math.abs(y - (up + low) / 2) - hh + r; return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0); }

// ── the surface ──
// Every set of rings is a formula: they start at the rim of the leaf and run outwards, the first ones are the finest,
// behind them the water calms down. The upper and lower edge throw a part of them back.
const RUN = 80, FADE = .40, BACK = .34, SETS = 8;                         // pixels a second; how fast rings fade; how much the edge throws back; how many sets at the same time
const RING = `
uniform vec4 uSwell[${WAVES}], uRing[${SETS}], uKind[${SETS}]; uniform vec2 uEnds[${SETS}];              // uRing: x, y, age, strength; uKind: radius at the start, width of one ring, direction and strength of its long side; uEnds: twice the height of the upper and of the lower edge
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
  for (int j = 0; j < ${SETS}; j++) { vec4 e = uRing[j]; if (e.w <= 0.) continue; ring(q, e.xy, e, uKind[j], 1., o2); ring(q, vec2(e.x, uEnds[j].x - e.y), e, uKind[j], ${BACK.toFixed(2)}, o2); ring(q, vec2(e.x, uEnds[j].y - e.y), e, uKind[j], ${BACK.toFixed(2)}, o2); }
  o += o2;
}`;

/** the surface of the water for the scripts: it knows the time and the rings. s: see bar() */
export function surface(s) {
  const swell = SWELL.map(w => [w.x, w.y, w.high, w.at]), none = () => [0, 0, 0, 0], ring = Array.from({ length: SETS }, none), kind = Array.from({ length: SETS }, none), ends = Array.from({ length: SETS }, () => [0, 0]), ease = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
  return { top: s.bar[1] - 6, wide: s.size[0], tall: s.bar[3] - s.bar[1] + 12, swell, ring, kind, ends, get calm() { return ring.every(e => e[3] === 0); },
    /** rings start at (x, y). strong: height in pixels, radius: of what touched the water, width: of one ring, turned and longer: if it is longer in one direction */
    start(x, y, strong, radius, width, turned = 0, longer = 0) { let i = 0; for (let j = 1; j < SETS; j++) if (ring[i][3] > 0 && (ring[j][3] === 0 || ring[j][3] * Math.exp(-ring[j][2]) < ring[i][3] * Math.exp(-ring[i][2]))) i = j; ring[i] = [x, y, 0, strong]; kind[i] = [radius, width, turned, longer]; ends[i] = edges(s, x).map(v => 2 * v); },
    step(dt, time) { for (let i = 0; i < WAVES; i++) swell[i][3] = (SWELL[i].at - SWELL[i].turn * time) % 6.283185307; for (const e of ring) if (e[3] > 0 && (e[2] += dt) > 6) e[3] = 0; },
    /** slope to the right, slope down and height of the water at one spot (the same formula as in the shader above) */
    at(x, y, out) { let gx = 0, gy = 0, z = 0; for (const [kx, ky, high, at] of swell) { const p = kx * x + ky * y + at, d = Math.cos(p) * high; gx += kx * d; gy += ky * d; z += Math.sin(p) * high; }
      for (let j = 0; j < SETS; j++) { const [ex, ey, age, strong] = ring[j]; if (!strong) continue; const [r0, wide, turned, longer] = kind[j]; for (let m = 0; m < 3; m++) { let nx = x - ex, ny = y - (m ? ends[j][m - 1] - ey : ey); const far = Math.max(Math.hypot(nx, ny), .01); nx /= far; ny /= far; const c = nx * Math.cos(turned) + ny * Math.sin(turned), r = r0 * (1 + longer * (c * c - .5)), u = RUN * age - far + r; if (u <= 0) continue;
        const soft = wide * 1.5, fine = Math.exp(-u / soft), k = 6.2832 / wide, a = strong * (m ? BACK : 1) * ease(u / wide) * Math.exp(-u / (wide * 3.2) - age * FADE) * Math.sqrt(r / Math.max(far, r)) * ease(far / r / .8), at = k * (u + .7 * soft * (1 - fine)), d = a * k * (1 + .7 * fine) * Math.sin(at); gx += nx * d; gy += ny * d; z += a * Math.cos(at); } }
      out[0] = gx; out[1] = gy; out[2] = z; return out; },
  };
}

// what stays the same while the water moves, worked out once for every size of the window: 1. slope, height and distance from the edge;
// 2. how light gathers in the drops, the shadow of the pool, and how far inside the loop of the open page a point is; 3. the drawing: its lines, the
// shadow they throw, and the inside of its loops
const LOOP = 48;                                                         // the loop of the open page has so many corners
const DROP = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uLoop[${LOOP}]; uniform vec4 uOpen;
void main() { vec2 p = gl_FragCoord.xy * .5 + uOpen.xy - 70.; float d = 1e9, s = -1.;
  for (int i = 0; i < ${LOOP}; i++) { vec2 a = uLoop[i], b = uLoop[i == ${LOOP - 1} ? 0 : i + 1], e = b - a, w = p - a, v = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.); d = min(d, dot(v, v)); bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; }
  o = vec4(max(s * sqrt(d), -70.)); }`;
const SHAPE = HEAD + `
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2; layout(location = 2) out vec4 o3; uniform float uDpr, uFine; uniform vec3 uSun; uniform vec4 uOpen, uPlace; uniform sampler2D uDraw, uDrop;
float rise(float d, float r) { float t = 1. - clamp(d / r, 0., 1.); return sqrt(max(1. - t * t * sqrt(t), 0.)); }
// how far inside the loop of the open page (minus: outside)
float drop(vec2 p) { vec2 v = (p - uOpen.xy + 70.) / (uOpen.zw - uOpen.xy + 140.); return v == clamp(v, 0., 1.) ? textureLod(uDrop, v, 0.).x : -70.; }
float height(vec2 p) {
  float d = inside(p), h = d > 0. ? 17. * rise(d, 21.) : 0.;
  if (d > 0.) { float e = drop(p); if (e > 0.) h += 7. * rise(e, 17.); }
  for (int i = 0; i < 9; i++) { vec3 b = uBead[i]; float r = length((p - b.xy) * vec2(1., 1.06)); if (r < b.z) h = max(h, .92 * sqrt(b.z * b.z - r * r)); }
  return h; }
float wet(vec2 p) { float d = inside(p); for (int i = 0; i < 9; i++) d = max(d, uBead[i].z - length((p - uBead[i].xy) * vec2(1., 1.06))); return d; }
// the picture of the drawing around p, blurred over s pixels: red its lines, green the inside of its loops
vec2 drawn(vec2 p, float s) { vec2 a = vec2(0.); float n = 0., lod = max(log2(s * .5 * uFine), 0.);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 v = vec2(x, y) * .5; float g = exp(-dot(v, v) * 2.); a += g * textureLod(uDraw, (p + v * s * 2. - uPlace.xy) / uPlace.zw, lod).rg; n += g; } return a / n; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr, e = vec2(.75, 0.); float d = wet(p), glow = 0.;
  vec2 g = d > -2. ? vec2(height(p + e.xy) - height(p - e.xy), height(p + e.yx) - height(p - e.yx)) / 1.5 : vec2(0.); g *= min(1., 5. / max(length(g), 1e-4));
  for (int i = 0; i < 9; i++) { vec3 z = uBead[i]; vec2 v = (p - z.xy) / z.z; if (dot(v, v) < 1.1) glow = max(glow, 1.5 * smoothstep(-.1, .85, -dot(v, uSun.xy) / .62) * (1. - smoothstep(.7, 1., length(v)))); }
  o = vec4(g, d > 0. ? height(p) : 0., d); o2 = vec4(inside(p), glow, smoothstep(-13., 9., wet(p + vec2(7., -8.))), drop(p));
  vec2 m = abs((p - uPlace.xy) / uPlace.zw - .5); o3 = max(m.x, m.y) < .5 ? vec4(drawn(p, .45).r, drawn(p, 2.6).r, drawn(p, 2.).g, 1.) : vec4(0.);
}`;

/** how the light of the sun or the moon falls on a leaf, for leaves on the water and in the air. c: its colour, form: its picture of slopes, lean: how it is tilted, wet: 1 on the water, rim: 1 at its edge */
export const LEAFLIGHT = `
vec3 leafLight(vec3 c, vec3 form, float turned, vec2 lean, float wet, float rim, vec3 sun) {
  vec2 v = (form.xy - .5) * 2.4 * vec2(1., -1.); float s = sin(turned), k = cos(turned); v = vec2(k * v.x - s * v.y, s * v.x + k * v.y);
  vec3 n = normalize(vec3(-v * 1.25 - lean, 1.)); float li = max(dot(n, sun), 0.) / sun.z; vec3 r = reflect(vec3(0., 0., -1.), n);
  vec3 pale = mix(c, dot(c, vec3(.3, .6, .1)) * vec3(.90, 1., 1.02), .30) * (vec3(.09, .16, .25) + vec3(.57, .62, .54) * li);          // by moonlight: pale gold, with blue shade
  c = mix(c * (.30 + .74 * li), pale, uNight) * mix(1., .93, wet) + pow(max(dot(r, sun), 0.), 26.) * mix(vec3(.16), vec3(.07, .09, .11), uNight); return mix(c, c * vec3(.80, .86, .82), wet * rim); }
`;

const NOISE = `
float hash(vec2 p) { p = mod(p, 32.); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
// bubbles in every square: how far away the middle of the next one is
float bubbles(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(x, y), q = c + .15 + .7 * vec2(hash(i + c), hash(i + c + 37.)) - f; d = min(d, dot(q, q)); } return sqrt(d); }
`;
// what the surface mirrors, for every direction it can face: a picture that is drawn once for the day and once for the night. Its last number: how strongly it mirrors there
const SKY = HEAD + NOISE + `
out vec4 o;
// a bright sky with clouds, at night a dark blue one, and dark tree tops all around the horizon
vec3 sky(vec3 r) { float c = soft(r.xy * 4.6 + 4.3) * .7 + soft(r.xy * 10.) * .3; vec3 s = mix(vec3(.50, 1.10, 1.9), vec3(2.5, 3.1, 3.5), smoothstep(.30, .85, c)); s = mix(s, vec3(3.2, 3.3, 3.3), (1. - smoothstep(.35, .80, r.z)) * .7);
  vec3 dark = mix(mix(vec3(.018, .050, .14), vec3(.12, .20, .34), smoothstep(.40, .90, c)), vec3(.09, .21, .42), (1. - smoothstep(.35, .80, r.z)) * .7); s = mix(s, dark, uNight);
  return mix(mix(vec3(.030, .055, .030), vec3(.002, .005, .011), uNight), s, smoothstep(.10, .30, r.z + (soft(vec2(atan(r.y, r.x) * 9., 2.)) - .5) * .22)); }
void main() { vec2 v = gl_FragCoord.xy / 128. - 1.; vec3 n = vec3(v, sqrt(max(1. - dot(v, v), 0.))); o = vec4(sky(reflect(vec3(0., 0., -1.), normalize(n))), clamp(.036 + .964 * pow(1. - n.z, 4.6), 0., .92)); }`;

// the same noise as a small picture that repeats: red is soft(), green is bubbles()
const GRAINS = `#version 300 es
precision highp float; out vec4 o;
${NOISE}
void main() { vec2 p = gl_FragCoord.xy / 8.; o = vec4(soft(p), min(bubbles(p), 1.), 0., 1.); }`;

const WATER = HEAD + LEAFLIGHT + `
const float SHEEN = 0.42, DARK = 1.8, LENS = 0.90;
out vec4 o; uniform sampler2D uScene, uSurface, uRings, uLeaves, uForm, uShape, uShape2, uShape3, uSky, uGrains; uniform vec4 uOpen;
#define read(picture, at) textureLod(picture, at, 0.)          // texture() would make Windows work out both sides of every "if"
float soft(vec2 p) { return read(uGrains, p / 32.).r; }
float bubbles(vec2 p) { return read(uGrains, p / 32.).g; } uniform vec4 uMap; uniform vec3 uSun; uniform float uDpr, uCalm, uLive;
// a leaf: where the point p lies on it
vec3 onLeaf(int i, vec2 p) { vec2 q = p - uLeaf[i].xy; float s = sin(uLeaf[i].z), c = cos(uLeaf[i].z); q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y) / uLeaf[i].w + .5; float in1 = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); return vec3((q.x + uLean[i].z) / 3., q.y, in1); }
float leafAt(int i, vec2 p, float lod) { vec3 q = onLeaf(i, p); return q.z * textureLod(uLeaves, q.xy, lod).a; }
vec2 pool(vec2 p) { return vec2(p.x, p.y - uPool.x) / uPool.yz; }
vec4 surface(vec2 p) { return read(uSurface, pool(p)); }
// the leaves press the water down a little: the bent rim around them
float press(vec2 p) { float a = 0.; for (int i = 0; i < 3; i++) a += leafAt(i, p, 3.4) * uFloat[i].x; return a; }
float small;          // how much smaller than its file the river behind the pool is shown
vec3 scene(vec2 p) { vec3 c = textureLod(uScene, (p - uMap.xy) / uMap.zw, small).rgb; return uLive > .5 ? mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)) : c; }          // the living river comes in screen colours
float bayOf(float b) { return smoothstep(0., 10., b); }
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr; small = max(log2(float(textureSize(uScene, 0).x) / (uMap.z * uDpr)), 0.);
  // the outline moves with the water: it swells where a wave arrives and sinks back behind it
  vec4 s2 = read(uShape2, vec2(p.x, uSize.y - p.y) / uSize), move = surface(p); float b0 = s2.x; vec2 q0 = p;
  if (b0 < 30. && b0 > -20.) { vec2 e = edges(p.x); float hh = min((e.y - e.x) * .5, uRound); vec2 to = p - clamp(p, vec2(uBar.x, e.x) + hh, vec2(uBar.z, e.y) - hh); to /= max(length(to), 1e-3);
    q0 -= to * clamp(surface(p + to * (b0 - 11.)).z * .34, -2.2, 2.2) * (1. - smoothstep(8., 30., b0)) * (1. - smoothstep(6., 20., -b0)); }
  vec2 uv = vec2(q0.x, uSize.y - q0.y) / uSize; if (b0 < 30.) s2 = read(uShape2, uv);
  vec4 s1 = b0 > 32. && s2.w < -2. ? vec4(0., 0., 17., b0) : read(uShape, uv);          // far from every edge the pool is flat
  vec4 s3 = b0 < 0. ? vec4(0.) : read(uShape3, uv + vec2(move.x, -move.y) * bayOf(s2.x) * 7. / uSize);          // the drawing rides on the waves
  float d = s1.w, b = s2.x, bay = bayOf(b), aa = clamp(d * uDpr + .5, 0., 1.); vec3 c = b0 < 5. ? scene(p) : vec3(0.);
  // the shadow of the water beside it, with some light gathered in it
  float sh = s2.z; vec3 dry = c * (1. - .50 * sh); dry *= 1. - .35 * smoothstep(-3.5, 0., d);
  if (aa > 0.) {
    bool leaf = false; for (int i = 0; i < 3; i++) leaf = leaf || length(p - uLeaf[i].xy) < 66. + .7 * uFloat[i].y;
    float h = s1.z; vec2 g = s1.xy + bay * move.xy, ring = bay * read(uRings, pool(p)).xy; vec2 lg = vec2(0.); if (leaf) lg = vec2(press(p + vec2(1.5, 0.)) - press(p - vec2(1.5, 0.)), press(p + vec2(0., 1.5)) - press(p - vec2(0., 1.5))) / 3.;
    vec3 n = normalize(vec3(-g + lg * 2.2, 1.)); float deep = h + 24.;
    // the bent view: each colour a little differently, as in every real drop
    vec3 w; vec3 t0 = refract(vec3(0., 0., -1.), n, 1. / 1.325), t1 = refract(vec3(0., 0., -1.), n, 1. / 1.335), t2 = refract(vec3(0., 0., -1.), n, 1. / 1.350); vec2 k = t1.xy / -t1.z * deep;
    w = scene(p + k); if (leaf || length(s1.xy) > .02) { w.r = scene(p + t0.xy / -t0.z * deep).r; w.b = scene(p + t2.xy / -t2.z * deep).b; }
    // light that the waves and the rounded edge gather on the ground: bright lines, brightest away from the sun
    float lens = surface(p + k + uSun.xy * 15.).w * 9., rim = dot(normalize(s1.xy + 1e-5), uSun.xy);
    float gather = min(1. / max(1. + lens * LENS, .27) - 1., 1.5) * bay, glow = max(s2.y, smoothstep(1., 7., b) * (1. - smoothstep(8., uRound < 999. ? 20. : 30., b)) * smoothstep(-.1, .9, rim));          // (on the long sides of a high pool it has to end before the water is flat)
    float l = dot(w, vec3(.25, .65, .10)); w = w / (1. + uCalm * l) * (1. + gather * .55); w = mix(w, w * vec3(.62, 1.02, 1.08) + mix(vec3(.002, .040, .054), vec3(.0006, .0075, .024), uNight) * (1. + gather * .8), .72); w += glow * mix(vec3(.30, .56, .58), vec3(.045, .20, .44), uNight) * (.42 + w * 1.6);
    float on; // the drop under the open page: a clear, bright blue. At night it glows, and lights the water around it
    float q = s2.w; on = smoothstep(-1., 2., q) * step(0., b); w += uNight * vec3(.004, .070, .23) * exp(min(q, 0.) / 13.) * (1. - on) * smoothstep(0., 8., b); if (on > 0.) { float low = smoothstep(uOpen.y, uOpen.w, p.y); vec3 blue = mix(mix(vec3(.012, .175, .52), vec3(.020, .42, .80), low * low), mix(vec3(.004, .085, .40), vec3(.010, .32, .92), low * low), uNight); blue += mix(vec3(.12, .46, .50), vec3(.05, .40, .75), uNight) * smoothstep(1., 7., q) * (1. - smoothstep(5., 21., q)) * smoothstep(-.1, .8, rim); w = mix(w, blue + w * .45 + max(gather, 0.) * vec3(.03, .10, .12), on * .84); }
    // the loops of the drawing: the water in them is deeper and darker, so that the words are easy to read. The foam throws a soft shadow on the ground
    w *= mix(vec3(1.), mix(vec3(.60, .72, .78), vec3(.55, .66, .74), uNight), s3.z * (1. - on)); w *= 1. - .42 * read(uShape3, (vec2(p.x, uSize.y - p.y) + vec2(1., -1.) * (k * .5 + uSun.xy * 8.)) / uSize).y;
    // shadows of the leaves on the ground, seen through the water. Under a leaf in the air the shadow is further away and softer
    if (leaf) for (int i = 0; i < 3; i++) w *= 1. - mix(.62, .56, clamp(uFloat[i].y / 40., 0., 1.)) * smoothstep(3., 17., b) * leafAt(i, p + k * .6 + uSun.xy * (13. + uFloat[i].y * 1.2), 2.6 + .035 * uFloat[i].y);
    w *= 1. - .35 * smoothstep(.02, .3, length(lg)); w += mix(vec3(.75, .95, 1.), vec3(.18, .31, .46), uNight) * pow(clamp(dot(lg, -uSun.xy) * 6., 0., 1.), 1.6) * .75;            // dark and bright side of the rim around a leaf
    // the mirror
    n = normalize(vec3(-g, 1.)); vec3 r = reflect(vec3(0., 0., -1.), n); vec4 m = read(uSky, n.xy * .5 + .5); w = mix(w, m.rgb, m.a);
    float edge = smoothstep(.12, .5, length(s1.xy)); if (edge > 0.) { float s = max(dot(r, uSun), 0.); w += pow(s, mix(2400., 420., edge)) * 9. * edge * mix(vec3(1., .97, .90), vec3(.62, .70, .76), uNight) + pow(s, 38.) * .16 * edge * mix(vec3(1., .97, .9), vec3(.30, .45, .60), uNight); }
    // rings: the bright sky around the sun lies on the side of every ripple that faces it, the other side is darker
    float sheen = pow(max(dot(reflect(vec3(0., 0., -1.), normalize(vec3(-ring, 1.))), uSun), 0.), 11.) - .069, away = dot(ring, uSun.xy); w *= 1. - clamp(away * DARK, 0., .5) * (1. - edge); w += max(sheen, 0.) * SHEEN * (1. - edge) * mix(vec3(.93, 1., 1.02), vec3(.29, .46, .68), uNight);
    // a long bright line on the upper edge, a softer one on the lower edge, as on every clear body of water
    if (b < 34.) { float up = -r.y / max(length(r.yz), 1e-3), wob = (soft(vec2(p.x * .021, 1. + uTime * .17)) - .5) * .14; w += exp(-pow((up - .66 - wob) / .055, 2.)) * smoothstep(.2, .8, soft(vec2(p.x * .013 + uTime * .05, 5.)) + .25) * mix(vec3(.85), vec3(.24, .40, .62), uNight) * step(.4, r.z) * smoothstep(3., 6., b) + exp(-pow((up + .80 + wob) / .07, 2.)) * .30 * smoothstep(3., 6., b) * mix(vec3(.75, .97, 1.), vec3(.12, .42, .85), uNight); }
    // the drawing: lines of foam, thicker here and thinner there. Where they are broad one sees the bubbles; the water beside them is a little milky
    if (s3.y > .008) { vec2 v = p + vec2(uTime * 1.5, 0.); float lumps = soft(v * .23), grain = soft(v * .60 + 9.), holes = 1. - smoothstep(.10, .46, bubbles(v * .21)), li = clamp(1. - dot(g, uSun.xy) * 1.1, .7, 1.2);
      float line = smoothstep(.10, .66, s3.x + (lumps - .5) * .34 + (grain - .5) * .16) * (1. - .30 * holes * smoothstep(.60, .90, s3.y));
      w = mix(w, mix(vec3(.36, .66, .68), vec3(.07, .14, .25), uNight), min(s3.y * 1.6, 1.) * .30); w = mix(w, mix(vec3(.95, .98, .99), vec3(.43, .54, .68), uNight) * li * (.84 + .20 * grain), line * .96); }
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
  const { program, texture, paint } = tools(gl), P = { surface: program(SURFACE), water: program(WATER), drop: program(DROP), shape: program(SHAPE), sky: program(SKY), grains: program(GRAINS) };
  const tl = texture(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, leaves, 0, 0, true), tf = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, form, 0, 0, true);
  const target = (w, h, n = 1) => { const f = gl.createFramebuffer(), t = Array.from({ length: n }, () => texture(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, w, h)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); if (n > 1) gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, t, w, h, free() { t.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(f); } }; };
  const empty = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, 1, 1), skies = []; let picture = empty;
  const grains = target(256, 256); gl.viewport(0, 0, 256, 256); paint(P.grains, {}, {}); for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) { gl.bindTexture(gl.TEXTURE_2D, grains.t[0]); gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT); }
  const sky = night => { if (skies[night]) return skies[night]; const k = target(256, 256); gl.viewport(0, 0, 256, 256); paint(P.sky, {}, { uNight: night }); return skies[night] = k.t[0]; };
  // state s: size [w,h] of the strip, bar [x0,y0,x1,y1] around the pool, dip [middle, how wide, how much less deep at its sides], round: the largest radius of its corners, open [x0,y0,x1,y1] and loop [[x,y]...] of the open page, place [x,y,w,h] and fine of the picture of the drawing, beads [[x,y,r]...], time, and for each leaf: leaf [x,y,turned,size], float [1 on the water..0 in the air, height, 1 if it is drawn here], lean [slope x, slope y, which leaf]; night: 0 or 1
  const num = (s, more) => ({ uSize: s.size, uBar: s.bar, uDip: s.dip, uRound: s.round, uOpen: s.open, uBead: s.beads, uLeaf: s.leaf, uFloat: s.float, uLean: s.lean, uTime: s.time, uSun: LAMP[s.night], uNight: s.night, ...more }); let shape = null, top = null;
  return {
    texture, LOOP,
    /** a new picture of the drawing (a canvas; see cv_script.js), or nothing */
    drawing(c) { if (picture !== empty) gl.deleteTexture(picture); picture = c ? texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c, 0, 0, true) : empty; },
    draw(s, pool, scene, map, dpr, to, live = 0) {
      const w = Math.round(s.size[0] * dpr), h = Math.round(s.size[1] * dpr), a = Math.ceil(pool.wide / GRAIN), c = Math.ceil(pool.tall / GRAIN), uPool = [pool.top, a * GRAIN, c * GRAIN];
      if (!shape || shape.of !== s || shape.dpr !== dpr || shape.night !== s.night) { if (shape) shape.free(); const [x0, y0, x1, y1] = s.open, q = target(2 * Math.round(x1 - x0 + 140), 2 * Math.round(y1 - y0 + 140)); gl.viewport(0, 0, q.w, q.h); paint(P.drop, {}, { uLoop: s.loop, uOpen: s.open });
        shape = Object.assign(target(w, h, 3), { of: s, dpr, night: s.night }); gl.viewport(0, 0, w, h); paint(P.shape, { uDraw: picture, uDrop: q.t[0] }, num(s, { uDpr: dpr, uPlace: s.place, uFine: s.fine })); q.free(); }
      if (!top || top.w !== a || top.h !== c) { if (top) top.free(); top = target(a, c, 2); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, top.f); gl.viewport(0, 0, a, c); paint(P.surface, {}, num(s, { uPool, uSwell: pool.swell, uRing: pool.ring, uKind: pool.kind, uEnds: pool.ends }));
      const mirror = sky(s.night); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); paint(P.water, { uScene: scene, uSurface: top.t[0], uRings: top.t[1], uLeaves: tl, uForm: tf, uShape: shape.t[0], uShape2: shape.t[1], uShape3: shape.t[2], uSky: mirror, uGrains: grains.t[0] }, num(s, { uPool, uMap: map, uDpr: dpr, uCalm: 3.2, uLive: live })); },
  };
}
