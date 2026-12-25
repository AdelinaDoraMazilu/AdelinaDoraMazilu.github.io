// ── THE RIVER ──
import { WET } from './water.js?v=1';

// Draws the scene behind the CV: the land and the trees are pictures, the water is alive.
//   eddies   small whirls that drift along with the current and fade
//   waves    a height for every bit of the surface; they run, spread and calm down
//   foam     is born where the water loses energy, is carried off, stretched and torn, and fades
//   picture  puts land, water, light and trees together
// The current itself was calculated beforehand (see river_source/README.md).

const WIDE = 60, TALL = 33.75;                       // the picture shows this many metres
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
const vec2 SIZE = vec2(${WIDE.toFixed(1)}, ${TALL.toFixed(2)});
`;
const QUAD = `#version 300 es
in vec2 a; out vec2 p; void main() { p = a; gl_Position = vec4(a * 2. - 1., 0., 1.); }`;

// how strongly the water is stirred: at the drops, and in the water below them
const STIR = `
uniform sampler2D uFlow, uSlope, uEddy, uLight, uSwirl, uSwirl2;
float height(vec2 p) { float e = texture(uLight, p).b * 2. - 1.; return sign(e) * e * e * 2.; }          // metres above the water line
float stir(vec4 flow, vec4 slope) { return clamp(.10 + .055 * length(flow.xy) + .11 * slope.w + .045 * flow.z, 0., 1.); }
`;

const EDDY = HEAD + `
in vec2 p; out vec4 o; uniform sampler2D uFlow, uOld, uNoise; uniform float dt; uniform vec4 uAt;
void main() {
  vec4 e = texture(uOld, p - texture(uFlow, p).xy * dt / SIZE), f = vec4(texture(uNoise, p * SIZE / 16. + uAt.xy).xy, texture(uNoise, p * SIZE / 7.3 + uAt.zw).zw) - .5;
  float a = dt / .75; o = e * (1. - a) + f * a * sqrt(2. / a) / .16;
}`;

// what the whirls do to the water: how they turn it, how they tilt its surface, how much they spread it. Worked out once, needed several times
const SWIRL = HEAD + `
in vec2 p; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2; uniform sampler2D uEddy;
void main() {
  vec2 h = 1. / vec2(textureSize(uEddy, 0)); vec4 c = texture(uEddy, p), l = texture(uEddy, p - vec2(h.x, 0.)), r = texture(uEddy, p + vec2(h.x, 0.)), d = texture(uEddy, p - vec2(0., h.y)), u = texture(uEddy, p + vec2(0., h.y));
  o = vec4(vec2(u.x - d.x, l.x - r.x) * 1.9 + vec2(r.y - l.y, u.y - d.y) * 1.9 + vec2(u.z - d.z, l.z - r.z) * .75, r.w - l.w, u.w - d.w);
  o2 = vec4((l.y + r.y + d.y + u.y - 4. * c.y) * 14., c.zw, 1.);
}`;

const WAVE = HEAD + STIR + `
in vec2 p; out vec4 o; uniform sampler2D uOld; uniform float dt;
void main() {
  vec4 fl = texture(uFlow, p), sl = texture(uSlope, p); vec2 q = p - fl.xy * .82 * dt / SIZE, h = 1. / vec2(textureSize(uOld, 0));
  vec2 c = texture(uOld, q).xy; float m = height(p);
  #define N(d) mix(texture(uOld, q + d).x, c.x, step(.06, height(p + d)))
  float lap = N(vec2(h.x, 0.)) + N(vec2(-h.x, 0.)) + N(vec2(0., h.y)) + N(vec2(0., -h.y)) - 4. * c.x;
  float s = stir(fl, sl), dep = clamp(-m, .03, .5), push = texture(uEddy, p).w * s * s * 5.5;
  float v = c.y + dt * (dep * 6.5 / (.0625 * .0625) * .55 * lap + push); v *= exp(-dt * 1.5); float z = (c.x + dt * v) * exp(-dt * .9);
  o = vec4(m > .12 ? vec2(0.) : clamp(vec2(z, v), -4., 4.), 0., 1.);
}`;

const FOAM = HEAD + STIR + `
in vec2 p; out vec4 o; uniform sampler2D uOld, uNoise; uniform float dt, uTime; uniform vec4 uAt;
vec4 sharp(sampler2D t, vec2 q) {                     // reads between the pixels without blurring them (Catmull-Rom)
  vec2 n = vec2(textureSize(t, 0)), x = q * n - .5, i = floor(x), f = x - i;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2;
  vec2 a = (i - .5) / n, b = (i + .5 + w2 / w) / n, c = (i + 2.5) / n;
  vec4 r = texture(t, b) * w.x * w.y + texture(t, vec2(b.x, a.y)) * w.x * w0.y + texture(t, vec2(b.x, c.y)) * w.x * w3.y + texture(t, vec2(a.x, b.y)) * w0.x * w.y + texture(t, vec2(c.x, b.y)) * w3.x * w.y;
  return r / (w.x * w.y + w.x * w0.y + w.x * w3.y + w0.x * w.y + w3.x * w.y); }
void main() {
  vec4 fl = texture(uFlow, p), sl = texture(uSlope, p); float z = height(p), s = stir(fl, sl); if (z > .25) { o = vec4(0.); return; }
  vec4 e = texture(uSwirl2, p); float spread = e.x; vec2 v = fl.xy * .92 + texture(uSwirl, p).xy * s * .85, m = p - v * .5 * dt / SIZE; v = texture(uFlow, m).xy * .92 + texture(uSwirl, m).xy * s * .85;
  vec4 r1 = texture(uNoise, p * SIZE / 5.1 + uAt.zw) - .5, r2 = texture(uNoise, p * SIZE / 2.6 + uAt.yx) - .5;        // the smallest whirls: a jitter that is new every time
  vec2 q = p - (v * dt + (r1.zw * .26 + r2.zw * .17) * sqrt(dt) * (.2 + 1.8 * s)) / SIZE; vec4 f = max(sharp(uOld, q), vec4(0., 0., -9., 0.)), g = texture(uOld, q);
  float pulse = clamp(.75 + .55 * e.y + .35 * e.z, 0., 2.2);
  float speck = clamp(.424 + 4.56 * dt + (r2.x + r1.y) * .58 / sqrt(dt), 0., 2.6), born = (smoothstep(1.2, 11., fl.z) * 9. + smoothstep(.42, .95, s) * 1.1) * pulse * speck;
  f.r = f.r * exp(-dt * (.50 + s * spread * .32 + .30 * (1. - smoothstep(0., .5, f.r)))) + born * dt;
  f.g = mix(g.g, f.g, exp(-dt * 41.6)) * exp(-dt * .42) + (born * .55 + f.r * .30) * dt;
  float a = dt / .4; f.b = f.b * (1. - a) + (texture(uNoise, gl_FragCoord.xy / 256. + uAt.xy).w - .5) * a * sqrt(2. / a) / .16;
  o = vec4(min(f.rg, vec2(2.2, 2.)), f.b, 1.);
}`;

// the wind always blows from the right: a gust passes over the trees, each one leans away from it as a whole and comes back slowly.
// Nothing inside a tree is bent, so it never looks like something seen through water
const WIND = HEAD + `
in vec2 p; out vec4 o; uniform sampler2D uTree, uNoise; uniform float uTime;
void main() {
  const vec2 D = vec2(-.94, -.34); vec4 s = texelFetch(uTree, ivec2(gl_FragCoord.xy), 0); vec2 c = s.gb * 80. - 40.; float own = fract(dot(c, vec2(.371, .637)));
  float gust = smoothstep(.32, .74, textureLod(uNoise, (c - D * uTime * 5.) / 520., 0.).y);
  o = vec4(D * s.r * (.03 + .115 * gust + .024 * (.3 + gust) * sin((1.05 + .35 * own) * uTime + own * 6.28)), 0., 1.);
}`;

// the light: the sun, or the full moon. SUNL and SKYL: what falls on the water; DEEP and AIRY: water without and with bubbles; MIRROR: the sky in it
const LIGHT = {
  day: `const vec3 SUN = vec3(.587, .261, .766), SUNL = vec3(.475, .435, .385), SKYL = vec3(.475, .535, .575), DEEP = vec3(.018, .190, .215), AIRY = vec3(.300, .700, .700), MIRROR = vec3(.70, .85, 1.), SPARK = 2.2 * vec3(1., .97, .90);
`,
  night: `#define NIGHT
const vec3 SUN = vec3(.470, .171, .866), SUNL = vec3(.255, .330, .425), SKYL = vec3(.030, .055, .100), DEEP = vec3(.003, .019, .050), AIRY = vec3(.065, .185, .285), MIRROR = vec3(.020, .045, .10), SPARK = vec3(0.);
const vec2 MOON = vec2(24.9, 6.1);           // where the river mirrors the moon, in metres from the middle: a calm pool behind boulders. The camera hangs 90 metres high
// the slope of the small ripples in the pool
vec2 ripples(vec2 m, float t) { return .0021 * vec2(.94, .34) * cos(dot(m, vec2(4.55, 1.65)) - 4.2 * t) + .0017 * vec2(-.42, .91) * cos(dot(m, vec2(-3.6, 7.8)) - 5.6 * t + 1.7) + .0013 * vec2(.71, -.70) * cos(dot(m, vec2(10.9, -10.8)) - 7.5 * t + .6) + .0009 * vec2(.17, .98) * cos(dot(m, vec2(4.2, 24.)) - 9.4 * t + 4.); }
` };
const PICTURE = theme => HEAD + STIR + LIGHT[theme] + `
in vec2 p; out vec4 o; uniform sampler2D uGround, uTrees, uFoam, uWave, uNoise, uSway; uniform float uTime, uLate; uniform vec4 uFit;
vec3 light(vec2 l) { return l.g * SKYL + l.r * SUNL; }
// the small waves: a square of choppy water that the current carries along, in two sizes; two copies take turns, so it never tears.
// And standing waves, that stay in their place while the water runs through them
uniform sampler2D uChop;
vec4 chop(vec2 q, vec2 v, float s, float fast, out vec2 big) {        // slope x, slope y, height, threads of foam
  vec4 a = vec4(0.); vec2 m = q * SIZE; float n = 0.; big = vec2(0.);
  for (int k = 0; k < 2; k++) { float t = uTime / 1.1 + .5 * float(k), f = fract(t), w = 1. - abs(2. * f - 1.); vec2 x = m - v * (f - .5) * 1.1, j = vec2(.37, .61) * floor(t) + .5 * float(k); n += w * w;
    vec4 c = texture(uChop, x / 6.3 + j) - .5; big += w * c.xy; a += w * (c * vec4(1., 1., 1.2, .8) + (texture(uChop, x / 2.7 + j.yx) - .5) * vec4(.85, .85, .4, 1.)); }
  a /= sqrt(n); big *= (.42 + s) / sqrt(n); vec3 st = texture(uChop, m / 15. + vec2(sin(uTime * .9), cos(uTime * .7)) * .006).xyz - .5;
  return vec4(a.xyz * (.42 + 1. * s) + st * vec3(1.15, 1.15, 1.4) * fast, a.w * 3.6); }
void main() {
  vec2 q = (p - .5) * uFit.xy + uFit.zw; vec4 t = texture(uTrees, q - texture(uSway, q).xy / SIZE, -.4); vec3 c = vec3(0.); float z = 9.; if (t.a < .996) { c = texture(uGround, q, -.4).rgb; z = height(q); }
  float step1 = fwidth(z);
  if (z < .3) {
    vec4 fl = texture(uFlow, q), sl = texture(uSlope, q); float s = stir(fl, sl); vec2 h = 1. / vec2(textureSize(uWave, 0)), hx = vec2(h.x, 0.), hy = vec2(0., h.y);
    vec4 e = texture(uSwirl, q - fl.xy * uLate / SIZE); float w = texture(uWave, q).x;           // uLate: how long ago whirls and foam were worked out; until the next time the current simply carries them on
    vec2 g = vec2(texture(uWave, q + hx).x - texture(uWave, q - hx).x, texture(uWave, q + hy).x - texture(uWave, q - hy).x) / .125, g2 = e.zw, turn = e.xy;
    float fast = smoothstep(.8, 3.2, length(fl.xy)); vec2 cur = fl.xy * .92 + turn * s * .45; vec2 big; vec4 ch = chop(q, cur, s, fast, big);
    vec2 lie = clamp(sl.xy, -.7, .7), rough = ch.xy * .92, tilt = lie * .5 + g * 1.1 + g2 * (.04 + s * .16) + rough;
    float deep = w * (w > 0. ? .6 : .45) + .10 * ch.z * s - z, wet = clamp(deep / max(.045, min(step1, .6)) + .25 * step(.045, step1), 0., 1.); vec4 f = texture(uFoam, q - (fl.xy * .92 + turn * s * .85) * uLate / SIZE); vec2 li2 = texture(uLight, q).rg; vec3 li = light(li2); float sun = li2.r;
    // air in the water makes it bright: most in the foam, less and less around it
    float air = 1. - exp(-1.25 * f.g - .055 * sl.w - .10 * smoothstep(.0, .5, f.r)); vec3 n = normalize(vec3(-tilt, 1.)); float lit = dot(normalize(vec3(-tilt - rough * 1.3, 1.)), SUN) / SUN.z;
    vec3 murk = mix(DEEP, AIRY, air), body = murk * li * 1.10 * clamp(1. + (lit - 1.) * 1.05 + ch.z * .55, .42, 1.9);
    // the bed, seen through moving water; the waves gather light on it in bright lines
    vec3 bed = texture(uGround, q - clamp(tilt, -.8, .8) * min(max(deep, 0.), .7) * .30 / SIZE).rgb * 1.15 * (1. + sun * (max(ch.z, 0.) * 2.4 - .22) * smoothstep(.02, .3, deep));
    vec3 thru = exp(-max(deep, 0.) * mix(vec3(3.3, 1.45, 1.35), vec3(6.), air)); vec3 col = bed * thru * vec3(.88, .98, 1.) + body * (1. - thru);
    // the mirror: a little sky on every wave, sparks of the sun on the steep ones
    vec3 rf = reflect(vec3(0., 0., -1.), n); float fr = .02 + .98 * pow(1. - n.z, 5.); col += fr * MIRROR * (1.1 + 1.6 * (1. - smoothstep(.70, .95, rf.z))); col += pow(max(dot(rf, SUN), 0.), 220.) * sun * SPARK;
    // foam: fine threads along the current. Where it is thick it is white with soft shadows between the waves, where it is thin it dissolves
    float gr = ch.w + f.b * .22, thick = max(f.r + ch.z * .75 * smoothstep(.02, .5, f.r), 0.);
    float thread = .5 + .5 * clamp(gr * .85, -1., 1.), cover = smoothstep(0., 1., clamp((thick * 1.18 - (1. - thread) * .62) / .72, 0., 1.)); cover = mix(cover, 1., smoothstep(.95, 1.7, thick) * .9);
    float lf = dot(n, SUN) / SUN.z, relief = clamp(1. + (lf - 1.) * .62 + ch.z * .22 + f.b * .055 + gr * .03, .50, 1.13); vec3 white = vec3(1., 1.02, 1.02) * li * mix(vec3(.66, .87, .925), vec3(1.), smoothstep(.50, 1.06, relief)) * mix(.88, 1., smoothstep(.2, 1.1, thick)) * mix(1., relief, .35);
#ifdef NIGHT
    { float rel = 1. + (lf - 1.) * .95 + ch.z * .42 + f.b * .10 + gr * .13; rel = rel / (1. + abs(rel - 1.) * .9); white = mix(vec3(.62, .70, .80), vec3(1.92, 1.74, 1.56), smoothstep(.15, 1.55, rel)) * li * mix(vec3(.25, .34, .43), vec3(1.06), smoothstep(.10, 1.6, thick)); }          // silver towards the moon, soft blue shadows behind the waves
#endif
    col = mix(col, white, cover * .97);
#ifdef NIGHT
    // the moon: every bit of the surface that is tilted just right mirrors it. In the pool it is a dancing disc, elsewhere silver glints
    vec2 m = (q - .5) * SIZE, off = m - MOON; float far = length(off), rough1 = smoothstep(.9, 5., far); rough1 *= rough1 * rough1; float open = smoothstep(.15, .5, sun) * (1. - .8 * cover);
    vec2 miss = (lie * .5 + g * 1.1 + g2 * (.04 + s * .16) + big * 1.1) * mix(.006, 1., rough1) - off / 180.;
    if (rough1 < .9) { float d = length(miss + ripples(m, uTime) * (1. - rough1)) * 180.; col += open * (1. - rough1) * ((1. - smoothstep(.70, .84, d)) * vec3(1., .985, .93) + exp(-d * d / 3.4) * vec3(.10, .15, .22)); }
    float sp = exp(-dot(miss, miss) * 1300.) * rough1 * open; col += sp * mix(vec3(.50, .70, 1.), vec3(1., 1., .97), sp);
#endif
    c = mix(c, col, wet); }
  c = mix(c, t.rgb, t.a);
#ifdef NIGHT
  { vec2 off = (q - .5) * SIZE - MOON; float r = dot(off, off); c += vec3(.034, .050, .078) * exp(-r / 5.) + vec3(.010, .017, .030) * exp(-r / 60.); }          // the glow around it
#endif
  o = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.);
}`;

// ── unpacking: the maps of the current come as one grey picture, water.webp (see river_source/web.py) ──
const UNPACK = `#version 300 es
precision highp float; precision highp sampler2D;
out vec4 o; uniform sampler2D uPack, uShine; uniform float uKind; uniform vec2 uGrid;           // uGrid: cells of the map for one pixel of the foam
float at(ivec2 cell) { ivec2 i = ivec2(gl_FragCoord.xy); return texelFetch(uPack, ivec2(cell.x * 960 + i.x, cell.y * 540 + 539 - i.y), 0).r; }
float both(float v, float m) { v = (v * 255. - 128.) / 127.; return abs(v) < .012 ? 0. : sign(v) * v * v * m; }
float up(float v, float m) { return v * v * m; }
void main() {
  if (uKind < .5) o = vec4(both(at(ivec2(2, 0)), 6.), both(at(ivec2(3, 0)), 6.), up(at(ivec2(2, 1)), 40.), up(at(ivec2(3, 1)), .5));
  else if (uKind < 1.5) o = vec4(both(at(ivec2(0, 2)), 1.), both(at(ivec2(1, 2)), 1.), up(at(ivec2(2, 2)), 2.), up(at(ivec2(3, 2)), 12.));
  else if (uKind < 2.5) { vec2 p = gl_FragCoord.xy / vec2(1920., 1080.); ivec2 i = ivec2(gl_FragCoord.xy); vec2 s = vec2(clamp(p.x, .001, .999) * .5, 1. - p.y); o = vec4(texture(uShine, s).r, texture(uShine, s + vec2(.5, 0.)).r, texelFetch(uPack, ivec2(i.x, 1079 - i.y), 0).r, 1.); }
  else { vec2 q = gl_FragCoord.xy * uGrid; q.y = 540. - q.y; q = clamp(q, vec2(.5), vec2(959.5, 539.5)); vec2 n = vec2(textureSize(uPack, 0)); o = vec4(up(texture(uPack, (q + vec2(0., 1620.)) / n).r, 2.2), up(texture(uPack, (q + vec2(960., 1620.)) / n).r, 2.), 0., 1.); }
}`;

const image = (src, o) => fetch(src).then(r => { if (!r.ok) throw Error(src); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...o }));

/** the river, drawn with the WebGL2 context gl. from: folder of the files, theme: day or night, size: 1920 or 2880, fine: how fine the foam is worked out */
export async function river(gl, from, { theme = 'day', size = 1920, fine = 1, v = '' } = {}) {
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const up = { imageOrientation: 'flipY' }, inLight = t => [image(`${from}ground-${t}-${size}.webp${v}`, up), image(`${from}trees-${t}-${size}.webp${v}`, up), image(`${from}light-${t}.webp${v}`)], load = [...inLight(theme), image(`${from}water.webp${v}`), image(`${from}sway.webp${v}`, up), image(`${from}waves.webp${v}`)];
  const begin = fs => { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p['s' + k] = s; } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p; };
  const finish = p => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; }, program = fs => finish(begin(fs));
  const pass = { eddy: program(EDDY), swirl: program(SWIRL), wave: program(WAVE), foam: program(FOAM), picture: program(PICTURE(theme)), wind: program(WIND) };
  const texture = (w, h, inside, format, type, data, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    data && data.close ? gl.texImage2D(gl.TEXTURE_2D, 0, inside, format, type, data) : gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, data);
    const mip = filter === gl.LINEAR_MIPMAP_LINEAR; if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; };
  const pair = (w, h) => { const m = [0, 1].map(() => { const t = texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f }; }); return { w, h, m, swap() { m.reverse(); } }; };
  // soft random spots, four kinds, that fit together at the edges
  const noise = (() => { const N = 256, out = new Uint8Array(N * N * 4), tmp = new Float32Array(N * N); [3.2, 3.6, 2.4, 1.7].forEach((k, c) => { let a = Float32Array.from({ length: N * N }, () => Math.random() + Math.random() + Math.random() - 1.5); const blur = k => { const n = Math.ceil(k * 3), w = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-((i - n) ** 2) / (2 * k * k))), s = w.reduce((x, y) => x + y); let b = a;
      for (const [dx, dy] of [[1, 0], [0, 1]]) { const r = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (let i = -n; i <= n; i++) v += w[i + n] * b[((y + i * dy) & 255) * N + ((x + i * dx) & 255)]; r[y * N + x] = v / s; } b = r; } return b; };
      const f = blur(k), g = blur(k * 2.2); let v = 0; for (let i = 0; i < N * N; i++) { tmp[i] = f[i] - g[i]; v += tmp[i] ** 2; } v = Math.sqrt(v / N / N); for (let i = 0; i < N * N; i++) out[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + 255 * .16 * tmp[i] / v)); }); return texture(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, out, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); })();
  const [ground, trees, shine, pack, sway, chop] = await Promise.all(load);
  const square = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, square);
  // only the part of the picture with water in it is worked out
  const wet = []; WET.trim().split('\n').forEach((row, y) => { for (let x = 0; x < 48; x++) if (row[x] === '~') { const a = x / 48, b = y / 27, c = (x + 1) / 48, d = (y + 1) / 27; wet.push(a, b, c, b, a, d, c, b, c, d, a, d); } });
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, ...wet]), gl.STATIC_DRAW);
  const use = (P, tex, num) => { gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, square); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); let i = 0; for (const k in tex) if (P.u[k]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.uniform1i(P.u[k], i++); } for (const k in num) if (P.u[k]) { const v = num[k]; typeof v === 'number' ? gl.uniform1f(P.u[k], v) : gl['uniform' + v.length + 'f'](P.u[k], ...v); } };
  const picture = (img, inside, filter) => { const t = texture(0, 0, inside, gl.RGBA, gl.UNSIGNED_BYTE, img, filter); img.close(); return t; };
  const eddy = pair(960, 540), wave = pair(960, 540), swirl = [0, 1].map(() => texture(960, 540, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null)), swirls = { w: 960, h: 540, m: [0, { f: gl.createFramebuffer() }], swap() {} }; let foam = pair(Math.round(1920 * fine), Math.round(1080 * fine));
  const raw = { uPack: picture(pack, gl.RGBA8, gl.LINEAR), uShine: picture(shine, gl.RGBA8, gl.LINEAR) }, unpack = program(UNPACK), open = (w, h, inside, type, kind, into) => { const t = into ? into.t : texture(w, h, inside, gl.RGBA, type, null), f = into ? into.f : gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (!into) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); use(unpack, raw, { uKind: kind, uGrid: [960 / w, 540 / h] }); gl.drawArrays(gl.TRIANGLES, 0, 6); if (!into) gl.deleteFramebuffer(f); return t; };
  // the waves and the threads of foam lie side by side in the file; here they become one tile
  const join = img => { const src = { uSide: picture(img, gl.RGBA8, gl.LINEAR) }, P = program(HEAD + 'out vec4 o; uniform sampler2D uSide; void main() { ivec2 i = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(uSide, i, 0).rgb, texelFetch(uSide, i + ivec2(512, 0), 0).r); }'), t = texture(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, 512, 512); use(P, src, {}); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.deleteFramebuffer(f); gl.deleteTexture(src.uSide); gl.deleteProgram(P.p); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); return t; };
  const T = { uFlow: open(960, 540, gl.RGBA16F, gl.HALF_FLOAT, 0), uSlope: open(960, 540, gl.RGBA16F, gl.HALF_FLOAT, 1), uLight: open(1920, 1080, gl.RGBA8, gl.UNSIGNED_BYTE, 2), uNoise: noise };
  open(foam.w, foam.h, 0, 0, 3, foam.m[0]);                                       // the river starts in full flow
  T.uGround = picture(ground, gl.SRGB8_ALPHA8, gl.LINEAR_MIPMAP_LINEAR); T.uTrees = picture(trees, gl.SRGB8_ALPHA8, gl.LINEAR_MIPMAP_LINEAR); T.uChop = join(chop); T.uTree = picture(sway, gl.RGBA8, gl.LINEAR); const air = pair(480, 270);
  gl.deleteTexture(raw.uPack); gl.deleteTexture(raw.uShine); gl.deleteProgram(unpack.p);
  const sim = (P, to, tex, num) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.m[1].f); gl.viewport(0, 0, to.w, to.h); use(P, { ...T, uEddy: eddy.m[0].t, uOld: to.m[0].t, ...tex }, num); gl.drawArrays(gl.TRIANGLES, 6, wet.length / 2); to.swap(); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, swirls.m[1].f); swirl.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const lights = { [theme]: { picture: pass.picture, uGround: T.uGround, uTrees: T.uTrees, uLight: T.uLight } }, coming = {}, quick = gl.getExtension('KHR_parallel_shader_compile'), pause = ms => new Promise(f => ms ? setTimeout(f, ms) : requestAnimationFrame(f));
  let time = 0, late = 0, blown = -1; const four = () => [Math.random(), Math.random(), Math.random(), Math.random()];
  return {
    gl, get time() { return time; }, get late() { return late; },
    /** the waves move on with every picture, whirls and foam with every second one (at 60 pictures a second): that is half the work, and nobody can see it */
    step(dt) { time += dt; late += dt; const now = late > .022, uAt = four(), uSwirl = swirl[0], uSwirl2 = swirl[1];
      if (now) { sim(pass.eddy, eddy, {}, { dt: late, uAt }); sim(pass.swirl, swirls, {}, {}); }
      if (dt > .02) sim(pass.wave, wave, {}, { dt: dt / 2 }); sim(pass.wave, wave, {}, { dt: dt > .02 ? dt / 2 : dt });
      if (now) { sim(pass.foam, foam, { uSwirl, uSwirl2 }, { dt: late, uAt, uTime: time }); late = 0; } },
    /** view: [width, height] of the window in pixels, to: draw into this framebuffer instead (its height is tall, it shows the top of the view), parts: only these rectangles [x, y, w, h], y from the top */
    draw([w, h], { to = null, tall = h, parts = null } = {}) { const a = w / h, b = 16 / 9;
      if (blown !== time) { blown = time; gl.bindFramebuffer(gl.FRAMEBUFFER, air.m[0].f); gl.viewport(0, 0, 480, 270); use(pass.wind, T, { uTime: time }); gl.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, tall - h, w, h);
      use(pass.picture, { ...T, uSwirl: swirl[0], uFoam: foam.m[0].t, uWave: wave.m[0].t, uSway: air.m[0].t }, { uTime: time, uLate: late, uFit: [a > b ? 1 : a / b, a > b ? b / a : 1, .5, .5] });
      if (!parts) return gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.enable(gl.SCISSOR_TEST); for (const [x, y, c, d] of parts) if (c > 0 && d > 0) { gl.scissor(x, tall - y - d, c, d); gl.drawArrays(gl.TRIANGLES, 0, 6); } gl.disable(gl.SCISSOR_TEST); },
    /** fetches what the other light needs ('day' or 'night'), bit by bit, so that the river does not falter; then light = 'night' changes it at once */
    ready(t) { return lights[t] ? Promise.resolve() : coming[t] ||= (async () => {
      const p = begin(PICTURE(t)), [ground, trees, shine] = await Promise.all(inLight(t)); while (quick && !gl.getProgramParameter(p, quick.COMPLETION_STATUS_KHR)) await pause(30); const L = { picture: finish(p) };
      for (const [n, img] of [['uGround', ground], ['uTrees', trees]]) { await pause(); L[n] = picture(img, gl.SRGB8_ALPHA8, gl.LINEAR_MIPMAP_LINEAR); } await pause();
      // the light on the water is new, the height of the stones above it (.b) stays
      const R = program(HEAD + 'out vec4 o; uniform sampler2D uShine, uOther; void main() { ivec2 i = ivec2(gl_FragCoord.xy); vec2 s = vec2(clamp(gl_FragCoord.x / 1920., .001, .999) * .5, 1. - gl_FragCoord.y / 1080.); o = vec4(texture(uShine, s).r, texture(uShine, s + vec2(.5, 0.)).r, texelFetch(uOther, i, 0).b, 1.); }'), src = { uShine: picture(shine, gl.RGBA8, gl.LINEAR), uOther: T.uLight }, f = gl.createFramebuffer();
      L.uLight = texture(1920, 1080, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, L.uLight, 0); gl.viewport(0, 0, 1920, 1080); use(R, src, {}); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.deleteFramebuffer(f); gl.deleteTexture(src.uShine); gl.deleteProgram(R.p); lights[t] = L; })().catch(e => { delete coming[t]; throw e; }); },
    set light(t) { const { picture, ...tex } = lights[t]; pass.picture = picture; Object.assign(T, tex); },
    /** works out the foam finer or coarser from now on (1 = 1920 x 1080), without stopping the river */
    set fine(f) { const w = Math.round(1920 * f), h = Math.round(1080 * f); if (w === foam.w) return; const old = foam; foam = pair(w, h); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old.m[0].f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, foam.m[0].f); gl.blitFramebuffer(0, 0, old.w, old.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); old.m.forEach(m => { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.f); }); },
    /** the foam and bubbles of this moment, 960 x 540 each (for river_source/web.py) */
    keep() { const f = gl.createFramebuffer(), t = texture(960, 540, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), out = new Float32Array(960 * 540 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, foam.m[0].f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f); gl.blitFramebuffer(0, 0, foam.w, foam.h, 0, 0, 960, 540, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readPixels(0, 0, 960, 540, gl.RGBA, gl.FLOAT, out);
      const r = new Uint8Array(960 * 540 * 2); for (let i = 0; i < 960 * 540; i++) { r[i] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, out[i * 4] / 2.2)))); r[i + 960 * 540] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, out[i * 4 + 1] / 2)))); } return r; },
  };
}
