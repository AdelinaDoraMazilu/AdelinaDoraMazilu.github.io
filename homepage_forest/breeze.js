// ── THE WIND IN THE NAVBAR ──
// Threads of wind circle around and through the drawing, clockwise, and three ginkgo leaves fly in it. The large circuit has the place and the outline of the pool on the CV page: it runs through the name, through the
// drawing and through the switch, around the end and back below them (stream.js). Name and switch float in it.
// It is the same wind as in the forest (wind.js): when a gust runs through the trees, it runs through the navbar too.
// A leaf can be picked up and put down anywhere. In the wind it flies on from there; from anywhere else on the page the wind carries it back.
// Inside the drawing the wind was worked out beforehand (homepage_forest_source/breeze.py). It never blows over the words.
// There are three kinds of it: 'wide', the drawing as on computers; 'bar', the closed bar on phones, where it blows through menu button, name and switch, without leaves; and 'tall', the open menu on phones, where the
// drawing stands upright (on phones that lie on their side the menu shows the wide one).
// x, y: px of the drawing at its full size (wide: 805 x 104, tall: 348 x 510), from its upper left corner; X, Y: px of the window. Times are seconds.
import { gust } from './wind.js?v=1';
import { circuit, gently, stand, bar } from './stream.js?v=1';

// phones, upright or on their side; and those that show the upright drawing. The same conditions are in homepage_navbar.css
export const PHONE = matchMedia('(max-width: 680px), (max-height: 480px) and (max-width: 1024px)'), UPRIGHT = matchMedia('(max-width: 680px) and (orientation: portrait)');

export const BREEZE = {
  threads: { wide: 70, tall: 64, bar: 24 },          // so many bundles of threads
  bright: [2.1, 1.35],           // how clearly they are seen, by day and by night
  speed: 78,            // how fast they are when it blows at half strength, px a second
  leaf: { wide: 21, tall: 21, bar: 21 },             // half the size of a leaf, with its stem
  carry: 1.1,           // how fast the leaves go along (1: as fast as the wind itself)
  float: [6, 4, 1.3],   // how far name and switch float sideways, up and down, and how much they turn (degrees)
};

const HERE = '/homepage_forest/', V = '?v=3', UP = 348, TAU = Math.PI * 2, POINTS = 30, FINE = 64, EACH = 12, MOTES = { wide: 46, tall: 36, bar: 10 }, BELOW = 30, ROOM = 190;          // POINTS: that are worked out for a thread, FINE: that are drawn; EACH: threads in a bundle (the first is a soft veil); BELOW: how far the wind reaches below the navbar; ROOM: the little canvas of a leaf that is carried over the page; UP: how wide the upright drawing is
const get = async n => { const r = await fetch(HERE + n + V); if (!r.ok) throw Error(n); return r; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ramp = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const SHARE = { wide: [.58, .19, .14, .045, .045], tall: [.48, .24, .18, .05, .05], bar: [1] };          // how many of the threads blow in each family of lines of flow (see below)
const NEST = { wide: [[168, 24, 3300], [300, 48, 4700], [600, 90, 3300]], tall: [[78, 122, 3300], [165, 205, 6900], [292, 332, 4700]] };          // where the leaves begin: x, y, and in which part of the wind
const chance = n => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n = Math.imul(n ^ n >>> 13, 0xc2b2ae35); return ((n ^ n >>> 16) >>> 0) / 4294967296; };       // a number from 0 to 1 for every whole number
const wander = (t, k) => { const i = Math.floor(t), f = t - i, a = chance(i + k * 7919), b = chance(i + 1 + k * 7919); return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1; };       // wavers slowly between -1 and 1

// ── threads and motes ──
const NUMBER = 'float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }';
const THREAD = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D way; uniform vec4 map; uniform float px, veils; uniform int first; out vec3 v; flat out float veil; ${NUMBER}
void main() {
  int b = gl_InstanceID / ${EACH}, k = gl_InstanceID - b * ${EACH}; float side = float(gl_VertexID & 1) * 2. - 1., u = float(gl_VertexID >> 1) / ${(FINE - 1).toFixed(1)}, t = u * ${(POINTS - 1).toFixed(1)}; b += first; int j = min(int(t), ${POINTS - 2}); t -= float(j);
  // a smooth curve through the points. The points: where, how clear, how wide the bundle is. After each: how far along, its number, how much it is curved
  vec4 B = texelFetch(way, ivec2(j * 2, b), 0), C = texelFetch(way, ivec2(j * 2 + 2, b), 0); vec2 A = texelFetch(way, ivec2(max(j - 1, 0) * 2, b), 0).xy, D = texelFetch(way, ivec2(min(j + 2, ${POINTS - 1}) * 2, b), 0).xy; vec3 q = texelFetch(way, ivec2(j * 2 + 1, b), 0).xyz, r = texelFetch(way, ivec2(j * 2 + 3, b), 0).xyz;
  vec2 a1 = (C.xy - A) * .5, a2 = A - 2.5 * B.xy + 2. * C.xy - .5 * D, a3 = 1.5 * (B.xy - C.xy) + .5 * (D - A), p = B.xy + t * (a1 + t * (a2 + t * a3)), d = a1 + t * (2. * a2 + 3. * t * a3), across = normalize(vec2(-d.y, d.x) + 1e-5); float bend = mix(q.z, r.z, t), clear = mix(B.z, C.z, t), wide = mix(B.w, C.w, t), m = mix(q.x, r.x, t);
  // the threads of a bundle run side by side, a little closer here and wider apart there. Each begins and ends somewhere else
  float n = q.y * 3.7 + float(k) * 7.31, c = (float(k) - .5) / ${(EACH - 1).toFixed(1)} * 2. - 1. + (chance(n + 8.) - .5) * .2; veil = k == 0 ? 1. : 0.;
  float from = .22 * chance(n + 5.), end = 1. - .45 * chance(n + 6.), o = k == 0 ? 0. : wide * (c + .26 * sin(m * (1.3 + 1.5 * chance(n)) + 6.28 * chance(n + 1.)));
  float h = k == 0 ? wide * 1.5 + 7. : .20 + .34 * pow(chance(n + 4.), 3.), shine = .5 + .5 * sin(m * (2.2 + 2.6 * chance(n + 2.)) + 6.28 * chance(n + 7.)), a = clear * (k == 0 ? veils * smoothstep(0., .35, u) * (1. - smoothstep(.45, 1., u)) : (.25 + .75 * chance(n + 3.)) * (.22 + .78 * shine * shine) * smoothstep(from, from + .22, u) * (1. - smoothstep(end - .45, end, u)));
  v = vec3(side * (h + px), h, a); float inner = max(0., o * bend); o /= 1. + 1.4 * inner; float e = v.x / (1. + 1.4 * max(0., v.x * bend)); if (k == 0) o = e; else o += v.x;          // on the inside of a curve they move closer together
  gl_Position = vec4((p + across * o) * map.xy + map.zw, 0, 1);
}`;
const MIST = `#version 300 es
precision highp float; in vec3 v; flat in float veil; uniform vec3 tint; uniform float px; out vec4 o;
void main() { float d = abs(v.x) / v.y, s = veil > .5 ? (d < 1. ? (1. - d * d) * (1. - d * d) : 0.) : clamp((v.y - abs(v.x)) / px + .5, 0., 1.); o = vec4(tint, 1) * (v.z * s); }`;
const MOTE = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D way; uniform vec4 map; uniform int first; out vec3 v;
void main() {
  vec4 p = texelFetch(way, ivec2(gl_InstanceID * 2, first), 0), q = texelFetch(way, ivec2(gl_InstanceID * 2 + 1, first), 0); vec2 e = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;          // p: where, how clear, its size; q: which way it flies, how long its trace is
  v = vec3(e, p.z); gl_Position = vec4((p.xy + q.xy * (e.x * (p.w + q.z) - q.z) + vec2(-q.y, q.x) * e.y * p.w) * map.xy + map.zw, 0, 1);
}`;
const SPECK = `#version 300 es
precision highp float; in vec3 v; uniform vec3 tint; out vec4 o; void main() { float r = dot(v.xy, v.xy); o = r > 1. ? vec4(0) : vec4(tint, 1) * (v.z * (1. - r) * (1. - r)); }`;

// name and switch, as a stencil: what lies behind them is taken away
const SIGN = `#version 300 es
precision highp float; uniform vec4 at, map, part; uniform vec2 turn; out vec2 uv; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = (q * 2. - 1.) * at.zw; uv = part.xy + q * part.zw; gl_Position = vec4((at.xy + vec2(turn.x * p.x - turn.y * p.y, turn.y * p.x + turn.x * p.y)) * map.xy + map.zw, 0, 1); }`;
const TAKE = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D signs; out vec4 o; void main() { o = vec4(0, 0, 0, texture(signs, uv).a); }`;

// ── the leaves ── a thin sheet that is bent by the wind. Seen from the ground, the light comes from behind and shines through it
const SHEET = `#version 300 es
precision highp float; layout(location=0) in vec2 l; uniform mat3 turn; uniform vec4 at, bend, map; uniform vec2 middle; out vec2 uv; out vec3 N, T, B; out vec2 where; out float z;          // l: -1 to 1, y up. at: where, how near, half its size. bend: like a bowl, folded, twisted, how the rim trembles
float high(vec2 l) { float y = l.y + .16, r = l.x * l.x + y * y; return y > 0. ? bend.x * r + bend.y * (sqrt(l.x * l.x + .02) - .1414) * min(1., y * 2.) + bend.z * l.x * y + .075 * r * sin(l.x * 4.6 + bend.w) + .035 * r * r * sin(l.x * 9.1 - bend.w * 1.7) : .32 * y * y; }
void main() {
  float a = high(l), dx = (high(l + vec2(.02, 0)) - a) / .02, dy = (high(l + vec2(0, .02)) - a) / .02; vec3 p = turn * vec3(l - middle, a - bend.x * .25) * at.w; float near = 1. / (1. - (p.z + at.z) / 620.);
  T = turn * vec3(1, 0, dx); B = turn * vec3(0, 1, dy); N = turn * normalize(vec3(-dx, -dy, 1)); uv = l * vec2(.5, -.5) + .5; z = p.z + at.z; where = at.xy + vec2(p.x, -p.y) * near; gl_Position = vec4(where * map.xy + map.zw, 0, 1);
}`;
const LEAF = `#version 300 es
precision highp float; in vec2 uv, where; in vec3 N, T, B; in float z; uniform sampler2D leaves, form, lines; uniform vec3 sun, light, sky, ground; uniform vec4 who, box; uniform vec2 patches; out vec4 o;          // who: which leaf, in the hand (1), how visible, night. box: where the drawing lies on the canvas
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(0, 1, 57, 58) + dot(i, vec2(1, 57))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main() {
  vec2 q = vec2((clamp(uv.x, .004, .996) + who.x) / 3., uv.y); vec4 c = texture(leaves, q, -.4); vec3 m = texture(form, q, -.4).rgb; if (c.a < .01) discard;
  vec2 s = (m.xy - .5) * 2.4; vec3 n = normalize(N - s.x * T - s.y * B); if (N.z < 0.) n = -n;          // the side that we see
  float falls = dot(n, sun), glade = mix(.55, 1., smoothstep(.30, .62, grain(where * .02 + patches)));          // the sun comes through the trees in patches
  vec3 through = pow(c.rgb, vec3(1.18)), on = c.rgb * .82 + .025; float thin = 1. - .55 * (m.b - .3);
  vec3 r = light * glade * (max(-falls, 0.) * through * thin * 1.12 + max(falls, 0.) * on + .10 * pow(max(dot(reflect(-sun, n), vec3(0, 0, 1)), 0.), 18.) * step(0., falls)) + sky * (.55 + .45 * n.z) * through * thin + ground * on;
  // the drawing: the leaf flies through between its lines, in front of some and behind others. Words always stay on top
  vec2 w = (gl_FragCoord.xy - box.xy) / box.zw; w.y = 1. - w.y; vec2 line = texture(lines, w).rg; float front = max(who.y, smoothstep(-2., 2., z)), word = max(line.g, smoothstep(.02, .40, textureLod(lines, w, 2.).g) * .8) * (1. - who.y);
  r *= 1. - .42 * (1. - front) * smoothstep(.0, .5, textureLod(lines, w + vec2(-.0016, .006), 2.2).r); float a = c.a * who.z * (1. - line.r * (1. - front)) * (1. - word);
  r = mix(r, dot(r, vec3(.3, .6, .1)) * vec3(.96, 1., .90), .30 * who.w); r = 1. - exp(-r * 1.30); r = mix(r * 12.92, 1.055 * pow(max(r, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, r)); o = vec4(r * a, a);
}`;
// its shadow: on the lines of the drawing, and on the cards of the page when somebody carries it there
const SHADE = `#version 300 es
precision highp float; layout(location=0) in vec2 l; uniform mat3 turn; uniform vec4 at, map; uniform vec2 middle, shift; out vec2 uv, p; void main() { vec2 q = l * 1.25; vec3 d = turn * vec3(q - middle, 0) * at.w; p = at.xy + vec2(d.x, -d.y) + shift; uv = q * vec2(.5, -.5) + .5; gl_Position = vec4(p * map.xy + map.zw, 0, 1); }`;
const DARK = `#version 300 es
precision highp float; in vec2 uv, p; uniform sampler2D leaves, lines; uniform vec4 who, box, cards[6]; uniform vec2 soft; out vec4 o;
void main() {
  vec2 e = step(vec2(0), uv) * step(uv, vec2(1)); float a = textureLod(leaves, vec2((clamp(uv.x, .03, .97) + who.x) / 3., uv.y), soft.x).a * e.x * e.y; vec2 w = (gl_FragCoord.xy - box.xy) / box.zw; w.y = 1. - w.y;
  float on = texture(lines, w).r * .16 * who.z; for (int i = 0; i < 6; i++) { vec2 d = abs(p - cards[i].xy) - cards[i].zw + 12.; on = max(on, soft.y * clamp(.5 - (length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 12.), 0., 1.) * step(1., cards[i].z)); }
  o = vec4(0, .01, .03, 1) * (a * on);
}`;

/** the file with everything that is the same in every window (homepage_forest_source/breeze.py). S: the stream function (the same all along a line of flow, the wind blows at right angles to its slope), D: how far it is to the nearest word,
 *  E: how far it is to what the large circuit flows around (8 to a px), WX, WY: closed lines of flow inside the drawing. The file of the upright drawing is turned by a quarter (see stand in stream.js): words, WX and WY are turned back here */
export async function load(kind = 'wide') {
  const r = await get(kind === 'tall' ? 'breeze-tall.bin.gz' : 'breeze.bin.gz'), raw = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), HEAD = 18, [GW, GH, LEFT, TOP, GX, GY, UNIT, FAMILIES, ROWS, cols, L1, L2, L3, between, beyond, begin, long, high] = new Int16Array(raw, 0, HEAD), n = GW * GH, q = FAMILIES * ROWS * cols;
  let at = HEAD * 2; const take = (Kind, many) => { const a = new Kind(raw, at, many); at += a.byteLength; return a; }, S = Float32Array.from(take(Int16Array, n), v => v * UNIT), Q = take(Int16Array, 2 * q), D = take(Int8Array, n), E = take(Int8Array, n);
  let [WX, WY] = [0, 1].map(k => { const a = new Float32Array(q); for (let r = 0; r < q; r += cols) for (let i = 0, v = 0; i < cols; i++) a[r + i] = (v += Q[k * q + r + i]) / 16; return a; }), words = { D, w: GW, h: GH, left: LEFT, top: TOP, gx: GX, gy: GY };
  if (kind === 'tall') { const d = new Int8Array(n); for (let j = 0; j < GW; j++) for (let i = 0; i < GH; i++) d[j * GH + i] = D[(GH - 1 - i) * GW + j]; words = { D: d, w: GH, h: GW, left: high - TOP - GH * GY, top: LEFT, gx: GY, gy: GX }; [WX, WY] = [WY.map(v => high - v), WX]; }
  const far = f => { const b = (f * ROWS + (ROWS >> 1)) * cols; let d = 0; for (let i = 0; i < cols; i++) d += Math.hypot(WX[b + (i + 1) % cols] - WX[b + i], WY[b + (i + 1) % cols] - WY[b + i]); return d; };
  return { GW, GH, LEFT, TOP, GX, GY, ROWS, cols, S, D, E, WX, WY, words, A: L1 * UNIT, B: L2 * UNIT, C: L3 * UNIT, between, beyond, begin, size: [long, high], round: [far(0), far(1), far(2)], share: kind === 'tall' ? undefined : .58 };          // round: how long the lines are, once around; share: how much of the large circuit has threads, counted from the edge (WIDE in stream.js)
}
/** how far the wind reaches: the same place and outline as the pool on the CV page (.nav-pool in cv_navbar.css, edges() in river/bar.js). W: width of the window; ox, oy, s, high: where the drawing begins, how large it is shown, how high it is. The answer in px of the drawing */
export function range({ W, ox, oy, s, high }) {
  const side = W > 960 ? 12 : 4, top = 6, low = high + (W > 960 ? 37 : 45), wide = 805 * s, mid = ox + wide / 2, sin = Math.sin, at = x => ox + s * x - W / 2;
  return { x0: (side - ox) / s, x1: (W - side - ox) / s, up: x => { const u = at(x); return (top - sin(u * .0121 + 1.3) * 1.5 - sin(u * .0293 + .4) * .8 - sin(u * .0049 + 2) * 1.7 - oy) / s; },
    low: x => { const u = at(x), t = Math.min(Math.abs(u + W / 2 - mid) / (wide * .69), 1); return (low + sin(u * .0103 + 4) * 1.6 + sin(u * .0247 + 2.2) * .9 + sin(u * .0057) * 1.6 - wide * .047 * (.5 - .5 * Math.cos(Math.PI * t)) - oy) / s; } };
}

/** the same on phones. The wind fills the bar, with the outline of the pool on phones, or the whole window when the menu is open. x0, y0, x1, y1: its box in the window, round: how round its corners are. The second answer is for the
 *  upright drawing, turned by a quarter: x runs down there, y from the right side to the left (wide: how wide this drawing is) */
export function reach({ W, ox, oy, s, x0, y0, x1, y1, round, wide }) {
  const sin = Math.sin, up = u => sin(u * .0121 + 1.3) * 1.5 + sin(u * .0293 + .4) * .8 + sin(u * .0049 + 2) * 1.7, low = u => sin(u * .0103 + 4) * 1.6 + sin(u * .0247 + 2.2) * .9 + sin(u * .0057) * 1.6, at = x => ox + s * x - W / 2, r = round && round / s;
  return [{ x0: (x0 - ox) / s, x1: (x1 - ox) / s, up: x => (y0 - up(at(x)) - oy) / s, low: x => (y1 + low(at(x)) - oy) / s, round: r }, { x0: (y0 - oy) / s, x1: (y1 - oy) / s, up: y => wide - (x1 + low(oy + s * y) * .6 - ox) / s, low: y => wide - (x0 - up(oy + s * y) * .6 - ox) / s, round: r }];
}

export async function breeze(nav, { dark = false, seed = Date.now() & 0xffffff } = {}) {
  // (antialias: the threads and the leaves have soft edges of their own. With the smoothing of the browser it would take twice as long)
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) return null; canvas.className = 'nav-air'; canvas.setAttribute('aria-hidden', 'true');
  let dice = seed; const any = (a = 0, b = 1) => a + (b - a) * chance(dice++);
  const picture = async n => { const b = await (await get(n)).blob(), how = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; try { return await createImageBitmap(b, how); } catch { const i = new Image(), u = URL.createObjectURL(b); i.src = u; await i.decode(); URL.revokeObjectURL(u); return createImageBitmap(i, how); } };
  // which kind of wind it is just now, and its file
  const burger = nav.querySelector('.nav-hamburger'), which = () => !PHONE.matches ? 'wide' : !burger.classList.contains('open') ? 'bar' : UPRIGHT.matches ? 'tall' : 'wide', files = {}, asked = {}, ready = k => k === 'bar' || files[k] ? null : asked[k] ||= load(k).then(f => { files[k] = f; });
  const [colours, forms] = await Promise.all([picture('leaves.webp'), picture('leaves-form.webp'), ready(which())]); let kind = '', file = null, arrived = () => {};

  // ── where the wind blows ── lines of flow in five families: 0 the large circuit, past the outside of Resources and Blog, 1 also around the drawing, but between its words, 2 the middle channel, 3 and 4 the two cells inside
  const ROWS = 16, A = 2400, B = 4100, C = 5550; let LONG = [], flow = null;          // A, B, C: the stream function on the loops of Resources and Blog, on the second line of the drawing, and on the ring inside. flow: families 0 and 1, for this window. LONG: how long the lines of each family are
  // the point t (0 to 1: once around) on the line of flow v (0: the outermost, 1: the innermost) of the family f. o: x, y, how wide the channel is there
  function way(f, v, t, o) {
    const { WX, WY, cols } = f < 2 ? flow : file; if (f > 1) f -= 2; t -= Math.floor(t); const a = t * cols, i = a | 0, u = a - i, r = clamp(v, 0, 1) * (ROWS - 1), j = Math.min(ROWS - 2, r | 0), w = r - j, b = (f * ROWS + j) * cols, c = b + cols, i0 = (i + cols - 1) % cols, i1 = i % cols, i2 = (i + 1) % cols, i3 = (i + 2) % cols, u2 = u * u, u3 = u2 * u;
    const k0 = -.5 * u + u2 - .5 * u3, k1 = 1 - 2.5 * u2 + 1.5 * u3, k2 = .5 * u + 2 * u2 - 1.5 * u3, k3 = -.5 * u2 + .5 * u3, x = k0 * WX[b + i0] + k1 * WX[b + i1] + k2 * WX[b + i2] + k3 * WX[b + i3], y = k0 * WY[b + i0] + k1 * WY[b + i1] + k2 * WY[b + i2] + k3 * WY[b + i3];
    const dx = k0 * WX[c + i0] + k1 * WX[c + i1] + k2 * WX[c + i2] + k3 * WX[c + i3] - x, dy = k0 * WY[c + i0] + k1 * WY[c + i1] + k2 * WY[c + i2] + k3 * WY[c + i3] - y, tx = WX[b + i2] - WX[b + i1], ty = WY[b + i2] - WY[b + i1]; o[0] = x + dx * w; o[1] = y + dy * w; o[2] = Math.abs(dx * ty - dy * tx) / (Math.hypot(tx, ty) || 1) * (ROWS - 1);
  }
  const apart = (x, y) => { if (!file) return 99; const { D, w, h, left, top, gx, gy } = file.words, a = clamp((x - left) / gx - .5, 0, w - 1.001), b = clamp((y - top) / gy - .5, 0, h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w + i; return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + w] * (1 - u) + D[k + w + 1] * u) * v; };
  // the air at a place. here: the stream function, its slope, the distance to the nearest word and its slope
  const here = { s: 0, x: 0, y: 0, d: 0, dx: 0, dy: 0 }, cu = [0, 0, 0, 0], cv = [0, 0, 0, 0], du = [0, 0, 0, 0], dv = [0, 0, 0, 0];
  const curve = (u, c, d) => { const w = 1 - u; c[0] = w * w * w / 6; c[1] = (3 * u * u * u - 6 * u * u + 4) / 6; c[2] = (3 * w * w * w - 6 * w * w + 4) / 6; c[3] = u * u * u / 6; d[0] = -w * w / 2; d[1] = (3 * u * u - 4 * u) / 2; d[2] = -(3 * w * w - 4 * w) / 2; d[3] = u * u / 2; };
  function ask(x, y) {
    const { F, nx, ny, left, top, gx: wide, gy: high } = flow, a = clamp((x - left) / wide - .5, 1, nx - 2.001), b = clamp((y - top) / high - .5, 1, ny - 2.001), i = a | 0, j = b | 0; curve(a - i, cu, du); curve(b - j, cv, dv); let s = 0, gx = 0, gy = 0;
    for (let q = 0; q < 4; q++) { let r = 0, e = 0; for (let p = 0, k = (i + q - 1) * ny + j - 1; p < 4; p++, k++) { r += cv[p] * F[k]; e += dv[p] * F[k]; } s += cu[q] * r; gx += du[q] * r; gy += cu[q] * e; }
    here.s = s; here.x = gx / wide; here.y = gy / high; here.d = apart(x, y); here.dx = (apart(x + 3, y) - apart(x - 3, y)) / 6; here.dy = (apart(x, y + 3) - apart(x, y - 3)) / 6; return here;
  }

  // ── where everything lies in the window ──
  const wind = nav.querySelector('.nav-wind'), brand = nav.querySelector('.nav-brand'), knob = nav.querySelector('.theme-toggle'), paths = {}, drawing = k => paths[k] ||= (svg => ({ path: new Path2D(svg.querySelector('path').getAttribute('d')), view: svg.viewBox.baseVal }))(wind.querySelector('.nav-lines.' + k));
  let W = 1, strip = 1, k = 1, ox = 0, oy = 0, s = 1, box = [0, 0, 1, 1], edge = null, T = 0, night = dark ? 1 : 0, to = night, still = false, shown = false, menu = false, dawn = 1;          // menu: the open menu on phones: the wind fills the window. dawn: after a change of the kind the new wind fades in
  const sides = [[brand, 1, 1], [knob, .8, 4], [burger, 0, 0]].map(([el, far, turn], i) => ({ el, far, turn, i, X: 0, Y: 0, w: 1, h: 1, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, calm: 0, over: false })); for (const f of sides) { f.el.addEventListener('pointerenter', () => { f.over = true; }); f.el.addEventListener('pointerleave', () => { f.over = false; }); }
  const lines = document.createElement('canvas'), pen = lines.getContext('2d', { alpha: false }), signs = document.createElement('canvas'), quill = signs.getContext('2d'), HALO = 14;
  // where one kind of wind lies: r: the box of the drawing in the window, high: how high the canvas is, edge: how far the wind reaches
  function place(now) {
    const phone = PHONE.matches, r = wind.getBoundingClientRect(), W = document.documentElement.clientWidth, open = phone && now !== 'bar', p = { now, r, W, open, ox: 0, oy: 0, s: 1 }; if (now !== 'bar') { p.ox = r.left; p.oy = r.top - nav.getBoundingClientRect().top; p.s = r.width / (now === 'tall' ? UP : 805) || 1; }
    if (!phone) { p.high = nav.offsetHeight + BELOW + (W > 960 ? 0 : 10); p.edge = range({ ...p, W: W - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scroll-bar')) || 0), high: r.height }); p.key = [W, p.ox, p.oy, p.s, r.height]; }
    else {          // it begins 24 px beside the menu button and ends 20 px beside the switch, as the pool on phones
      const c = getComputedStyle(nav), px = n => parseFloat(c.getPropertyValue(n)) || 0, up = px('--side-top'), box = [sides[2].X - 36, up + px('--wind-top') + 4, sides[1].X + sides[1].w / 2 + 20, open ? innerHeight - 10 : up + px('--wind-low') - 4], [x0, y0, x1, y1] = box; p.high = open ? innerHeight : y1 + 16; [p.edge, p.frame] = reach({ ...p, x0, y0, x1, y1, round: open && 36, wide: UP }); p.line = y1 - (y1 - y0) * .25; p.key = [W, p.ox, p.oy, p.s, ...box]; }
    p.key = p.key.map(v => v.toFixed(2)).join(); return p;
  }
  // its lines of flow there. They are kept, so that the menu opens at once
  const flows = {}, stream = p => { const { now, key, edge, frame, line } = p, old = flows[now]; if (old && old.key === key) return old.flow; const file = files[now], flow = now === 'bar' ? circuit(bar(edge, line, A), edge, ROWS) : now === 'tall' ? stand(circuit(file, frame, ROWS), UP) : circuit(file, edge, ROWS); flows[now] = { key, flow }; return flow; };
  /** the answer: is it another kind of wind than before? */
  function lay() {
    const now = which(), wait = ready(now); if (wait) { wait.then(() => arrived()).catch(e => console.warn('No wind in the menu:', e.message)); return false; }          // (its file is still on the way: until then the old wind goes on)
    const t = nav.getBoundingClientRect().top; for (const f of sides) { f.el.style.translate = f.el.style.rotate = ''; const b = f.el.getBoundingClientRect(); f.X = b.left + b.width / 2; f.Y = b.top - t + b.height / 2; f.w = b.width; f.h = b.height; } { const f = sides[2]; if (f.w) { f.w = 32; f.h = 24; } }          // (the menu button is larger than its three lines)
    const p = place(now), other = now !== kind; try { flow = stream(p); } catch (e) { if (!flow || other) throw e; } ({ W, ox, oy, s, edge, open: menu, high: strip } = p); k = Math.min(devicePixelRatio || 1, menu ? 2.5 : 3); LONG = [...flow.long, ...(files[now] ? files[now].round : [])];
    const w = Math.round(W * k), h = Math.round(strip * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } canvas.style.height = strip + 'px';
    if (other) { for (const l of leaves) if (l.held) { l.held = null; document.documentElement.classList.remove('leaf-held'); } dawn = kind ? 0 : 1; kind = now; file = files[kind] || null; settle(); }
    stencils(p.r); return other;
  }
  /** on phones: works out the wind in the menu while it is still closed */
  async function prepare() {
    if (!PHONE.matches || kind !== 'bar') return; const now = UPRIGHT.matches ? 'tall' : 'wide'; await ready(now); const { key, edge, frame } = place(now); if (kind !== 'bar' || !PHONE.matches || flows[now]?.key === key) return;
    const flow = await gently(files[now], now === 'tall' ? frame : edge, ROWS); flows[now] = { key, flow: now === 'tall' ? stand(flow, UP) : flow };
  }
  function stencils(r) {
    // the drawing and its words once more, as a stencil: red where a line is, green where a word is
    const none = kind === 'bar', pad = 8, w = none ? 1 : r.width + pad * 2, h = none ? 1 : r.height + pad * 2; lines.width = Math.ceil(w * k); lines.height = Math.ceil(h * k); pen.setTransform(1, 0, 0, 1, 0, 0); pen.fillStyle = '#000'; pen.fillRect(0, 0, lines.width, lines.height); pen.globalCompositeOperation = 'lighter';
    if (!none) { const { path, view } = drawing(kind); pen.setTransform(k * r.width / view.width, 0, 0, k * r.height / view.height, pad * k, pad * k); pen.translate(-view.x, -view.y); pen.fillStyle = '#f00'; pen.fill(path, 'evenodd'); if (kind === 'wide') { pen.strokeStyle = '#f00'; pen.lineWidth = 1; pen.stroke(path); } pen.setTransform(k, 0, 0, k, (pad - r.left) * k, (pad - r.top) * k); pen.fillStyle = '#0f0'; pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
    for (const a of wind.querySelectorAll('li a span')) { const c = getComputedStyle(a), b = a.getBoundingClientRect(); pen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const m = pen.measureText(a.textContent), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent; pen.fillText(a.textContent, b.left + b.width / 2, b.top + (b.height - up - down) / 2 + up); } }
    pen.globalCompositeOperation = 'source-over'; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, stencil); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, lines); gl.generateMipmap(gl.TEXTURE_2D); box = none ? [-9, -9, 1, 1] : [(ox - pad) * k, (oy - pad) * k, w * k, h * k];
    // name, switch and menu button as a stencil too, one above the other, with a soft halo: the wind blows through between the letters, and they stay easy to read
    signs.width = Math.ceil((Math.max(...sides.map(f => f.w)) + 2 * HALO) * k); signs.height = Math.ceil(sides.reduce((a, f) => a + f.h + 2 * HALO, 0) * k); quill.shadowColor = '#0007'; quill.shadowBlur = 4 * k; quill.fillStyle = '#000'; let top = 0;
    for (const f of sides) {
      const h = f.h + 2 * HALO, y = top + HALO; f.part = [0, top * k / signs.height, (f.w + 2 * HALO) * k / signs.width, h * k / signs.height]; top += h;
      if (f.i) { quill.setTransform(k, 0, 0, k, 0, 0); quill.shadowColor = f.i > 1 ? '#000' : '#0000'; quill.globalAlpha = .6; quill.beginPath(); quill.roundRect(HALO, y, f.w, f.h, f.h / 2); quill.fill(); quill.globalAlpha = 1; }          // (the switch is of glass)
      else { const c = getComputedStyle(f.el); quill.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const m = quill.measureText(f.el.textContent); quill.setTransform(k * f.w / m.width, 0, 0, k, HALO * k, 0); quill.fillText(f.el.textContent, 0, y + (f.h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); }
    }
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, letters); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, signs); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  // ── the graphics card ──
  const parallel = gl.getExtension('KHR_parallel_shader_compile'), program = (v, f) => { const p = gl.createProgram(), q = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, c]) => { const x = gl.createShader(t); gl.shaderSource(x, c); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p);
    return async () => { while (parallel && !gl.isContextLost() && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await new Promise(requestAnimationFrame); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(q.map(x => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; }; };
  const [thread, mote, leafy, shade, sign] = await Promise.all([program(THREAD, MIST), program(MOTE, SPECK), program(SHEET, LEAF), program(SHADE, DARK), program(SIGN, TAKE)].map(f => f()));
  const texture = (min, mag) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v); return t; };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); const skins = [colours, forms].map((im, i) => { const t = texture(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, i ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); im.close(); return t; }), stencil = texture(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), letters = texture(gl.LINEAR, gl.LINEAR), ways = texture(gl.NEAREST, gl.NEAREST);
  const N = BREEZE.threads.wide, data = new Float32Array(POINTS * 2 * 4 * (N + 1)); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, POINTS * 2, N + 1); [skins[0], skins[1], stencil, ways, letters].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  const none = gl.createVertexArray(), sheet = gl.createVertexArray(), M = 16, grid = [], index = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { grid.push(i / M * 2 - 1, j / M * 2 - 1); if (i < M && j < M) { const a = j * (M + 1) + i; index.push(a, a + 1, a + M + 1, a + M + 1, a + 1, a + M + 2); } }
  gl.bindVertexArray(sheet); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); gl.bindVertexArray(null);
  for (const [p, n] of [[thread, ['way']], [mote, ['way']], [leafy, ['leaves', 'form', 'lines']], [shade, ['leaves', 'lines']], [sign, ['signs']]]) { gl.useProgram(p.p); for (const u of n) gl.uniform1i(p.u[u], ['leaves', 'form', 'lines', 'way', 'signs'].indexOf(u)); }

  // ── how hard it blows ── the same gusts as in the forest. They come from the left and reach the right edge of the window 5 seconds later
  const G = new Float32Array(28).fill(.13); const blows = X => { const a = clamp(X / W * 25.5, 0, 26.9), i = a | 0; return G[i] + (G[i + 1] - G[i]) * (a - i); };
  function weather(time, dt) { const f = 1 - Math.exp(-dt / .25); for (let i = 0; i < 28; i++) G[i] += (gust(time - i * .2) - G[i]) * f; }

  // ── the threads ── every bundle is a piece of a line of flow that runs along it, wavers a little and fades away after some seconds
  let bundles = [], motes = [], back = 0; const o = [0, 0, 0];          // back: so many bundles pass behind leaves, name and switch, the rest in front
  function settle() {          // another kind of wind: its threads, its pollen, and the leaves where they begin
    const n = Math.round(BREEZE.threads[kind] * (menu && kind === 'wide' ? .7 : 1)), share = SHARE[kind]; bundles = Array.from({ length: n }, (_, i) => { let f = 0, a = ((i * 17 + 5) % n + .5) / n; while (f < share.length - 1 && (a -= share[f]) > 0) f++; return { f, n: i }; }); back = Math.round(n * .85); motes = Array.from({ length: MOTES[kind] }, () => ({})); bundles.forEach(b => born(b, true)); motes.forEach(m => fresh(m, true));
    if (NEST[kind]) for (const l of leaves) { [l.x, l.y, l.band] = NEST[kind][l.kind]; l.goal = l.band; l.vx = l.vy = l.vz = l.z = l.hold = l.dull = 0; }
  }
  function born(b, first) {
    const large = b.f === 0, small = b.f > 2, round = LONG[b.f], e = any(); b.t = any(); b.v = large ? (e < .24 ? any(0, .14) : e < .44 ? any(.10, .42) : any(.40, .95)) : small ? any(.05, .90) : e < .42 ? any(0, .16) : e < .72 ? any(.84, 1) : any(.1, .9);          // many of them keep close to the edge and to the lines of the drawing; half of the large circuit blows at the height of name and switch. In the two cells there is little room: a few fine threads on round lines, which hardly waver (they lay in knots there)
    b.round = round; b.long = (large ? kind === 'bar' ? any(110, 300) : kind === 'tall' ? any(240, 620) : any(360, 900) : small ? any(.30, .58) * round : any(130, 330)) / round; b.quick = large ? any(1.1, 1.8) : any(.75, 1.3); b.life = any(4, 9) * (small ? .8 : large ? 1.15 : 1); b.age = first ? any(0, b.life) : 0; b.wide = small ? any(.05, .14) : large ? any(.06, .24) : any(.05, .20); b.clear = any(.45, 1); b.sway = large ? any(.015, .05) : small ? any(.01, .05) : any(.02, .09); b.q = any(0, 100); b.way = 0;
  }
  const curved = new Float32Array(POINTS);
  function spin(dt) {
    let i = 0;
    for (const b of bundles) {
      b.age += dt; if (b.age > b.life) born(b); way(b.f, b.v, b.t, o); const run = BREEZE.speed * b.quick * (.42 + 1.25 * blows(ox + s * o[0])) * dt / b.round; b.t += run; b.way += run;
      const power = dawn * (BREEZE.bright[0] + (BREEZE.bright[1] - BREEZE.bright[0]) * night) * b.clear * ramp(0, 1.1, b.age) * ramp(0, 1.5, b.life - b.age);
      for (let j = 0; j < POINTS; j++, i += 8) {
        const u = j / (POINTS - 1), t = b.t - u * b.long, m = (t - .75 * b.way) * b.round / 100 + b.q;          // m: where on the thread, in 100 px. The waves in it move on a little slower than the thread itself
        const v = b.v + b.sway * (Math.sin(m * 1.7) + .4 * Math.sin(m * 3.1 + b.q)); way(b.f, v, t, o); const x = o[0], y = o[1], c = ramp(-1, 5, apart(x, y)), X = ox + s * x, Y = oy + s * y, g = blows(X), e = (1.5 + 2.5 * g) * (b.f > 2 ? .35 : 1);
        data[i] = X + e * Math.sin(m * 2.3 + b.q * 1.7); data[i + 1] = Y + e * Math.sin(m * 2. + b.q * 2.9); data[i + 2] = power * c * (b.f ? .34 + .90 * Math.min(1.1, g) : (.44 + .82 * Math.min(1.1, g)) * Math.min(1, (o[2] / (kind === 'wide' ? 42 : 64)) ** .55)); data[i + 3] = b.wide * Math.min(b.f ? 60 : 90, o[2]) * s * (.35 + .65 * Math.sin(Math.PI * Math.min(1, u * 1.05 + .02) ** .75)); data[i + 4] = m; data[i + 5] = b.n;
      }
      for (let j = 1, p = i - POINTS * 8 + 8; j < POINTS - 1; j++, p += 8) { const x = data[p + 8] - data[p - 8], y = data[p + 9] - data[p - 7], l = x * x + y * y; curved[j] = l > .01 ? clamp(4 * ((data[p + 9] + data[p - 7] - 2 * data[p + 1]) * x - (data[p + 8] + data[p - 8] - 2 * data[p]) * y) / (l * Math.sqrt(l)), -.2, .2) : 0; } curved[0] = curved[1]; curved[POINTS - 1] = curved[POINTS - 2];
      for (let n = 0; n < 2; n++) for (let j = 1, c = curved[0]; j < POINTS - 1; j++) { const v = curved[j]; curved[j] = (c + 2 * v + curved[j + 1]) / 4; c = v; } for (let j = 0, p = i - POINTS * 8; j < POINTS; j++, p += 8) data[p + 6] = curved[j];
    }
    i = N * POINTS * 8; for (const m of motes) {          // dust and pollen, tiny and bright where the light falls on it
      m.age += dt; if (m.age > m.life) fresh(m); way(m.f, m.v, m.t, o); const g = blows(ox + s * o[0]), run = BREEZE.speed * m.quick * (.30 + 1.1 * g), x = o[0], y = o[1], w = o[2]; m.t += run * dt / LONG[m.f]; way(m.f, m.v, m.t + 4 / LONG[m.f], o); const dx = o[0] - x, dy = o[1] - y, l = Math.hypot(dx, dy) || 1, q = T * 1.3 + m.q, sway = Math.min(9, w * .14);
      data[i] = ox + s * (x + sway * wander(q, 61)); data[i + 1] = oy + s * (y + sway * wander(q, 62)); data[i + 2] = dawn * ramp(0, .8, m.age) * ramp(0, .9, m.life - m.age) * m.clear * ramp(-.35, .55, wander(T * .9 + m.q * 3, 63)) * ramp(0, 5, apart(x, y)); data[i + 3] = m.size; data[i + 4] = dx / l; data[i + 5] = dy / l; data[i + 6] = Math.min(5, run * l / 4 * .016); i += 8;
    }
  }
  const fresh = (m, first) => { const e = kind === 'bar' ? 0 : any(); m.f = e < .5 ? 0 : e < .74 ? 1 : e < .90 ? 2 : e < .95 ? 3 : 4; m.v = any(.04, .96); m.t = any(); m.quick = any(.6, 1.1); m.life = any(4, 10); m.age = first ? any(0, m.life) : 0; m.q = any(0, 99); m.size = any(.7, 1.5); m.clear = any(.35, .95); };

  // ── the leaves ── x, y: the middle of the leaf, z: how near it is (0: between the lines of the drawing). m: how it is turned: its three axes (x to the right, y up, z towards us), made from q
  const MIDDLE = [0, .22], leaves = NEST.wide.map(([x, y, band], i) => ({ kind: i, i, x, y, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, q: [any(-.3, .3), any(-.3, .3), [-.35, .5, .9][i], 1], m: new Float32Array(9), bowl: .2, fold: .1, vb: 0, rim: 0, band, goal: band, next: any(12, 26), flip: any(4, 12), held: null, hold: 0, calm: 0, big: 1, dull: 0, grip: [0, 0], el: null }));
  const axes = l => { const q = l.q, n = 1 / Math.hypot(...q), x = q[0] *= n, y = q[1] *= n, z = q[2] *= n, w = q[3] *= n, m = l.m; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + z * w); m[2] = 2 * (x * z - y * w); m[3] = 2 * (x * y - z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + x * w); m[6] = 2 * (x * z + y * w); m[7] = 2 * (y * z - x * w); m[8] = 1 - 2 * (x * x + y * y); }; leaves.forEach(axes);
  // how the air turns it. wx, wy: the air that it feels (y up)
  function swing(l, wx, wy, g, h) {
    const m = l.m, c = l.i * 31 + 7, nx = m[6], ny = m[7], nz = m[8], gx = l.held ? l.grip[0] - MIDDLE[0] : 0, gy = l.held ? l.grip[1] - MIDDLE[1] : -.8, sx = m[0] * gx + m[3] * gy, sy = m[1] * gx + m[4] * gy, sz = m[2] * gx + m[5] * gy, w = Math.hypot(wx, wy) || 1, side = nz < 0 ? -1 : 1, lean = .30 + .55 * g;
    const most = l.held ? .40 : .7; let tx = clamp(wx * .006, -most, most) + lean * wander(T * .47, c), ty = clamp(wy * .006, -most, most) + lean * wander(T * .43, c + 1), tz = side; { const n = 1 / Math.hypot(tx, ty, tz); tx *= n; ty *= n; tz *= n; }          // it likes to show us one of its two sides, leaning with the wind
    const a = 15; let x = a * (ny * tz - nz * ty), y = a * (nz * tx - nx * tz), z = a * (nx * ty - ny * tx); const e = (l.held ? 13 : 4) * Math.min(1, w / 32), turn = (l.held ? .35 : 1.1) * wander(T * .21, c + 2), co = Math.cos(turn), si = Math.sin(turn), dx = -(wx * co - wy * si) / w, dy = -(wx * si + wy * co) / w; x += e * -sz * dy; y += e * sz * dx; z += e * (sx * dy - sy * dx);          // the stem trails behind; in the hand, everything trails behind the finger
    const f = 2.5 + 9 * g; x += f * wander(T * 1.7, c + 3); y += f * wander(T * 1.9, c + 4); z += f * .6 * wander(T * 1.1, c + 5); const k = l.held ? 3.4 : 1.8; l.ax += (x - k * l.ax) * h; l.ay += (y - k * l.ay) * h; l.az += (z - k * l.az) * h; const v = Math.hypot(l.ax, l.ay, l.az), top = 9; if (v > top) { l.ax *= top / v; l.ay *= top / v; l.az *= top / v; }
    const q = l.q, [X, Y, Z, W] = q, i = l.ax * h / 2, j = l.ay * h / 2, n = l.az * h / 2; q[0] = X + i * W + j * Z - n * Y; q[1] = Y + j * W + n * X - i * Z; q[2] = Z + n * W + i * Y - j * X; q[3] = W - i * X - j * Y - n * Z; axes(l);
    const press = clamp((wx * m[6] + wy * m[7]) * .004, -.12, .20); l.vb += ((.24 + press + .07 * wander(T * 2.3, c + 6) - l.bowl) * 170 - l.vb * 7) * h; l.bowl += l.vb * h; l.fold = .16 + .14 * wander(T * .6, c + 7) + .10 * g * wander(T * 3.1, c + 8); l.rim += h * (2.5 + 13 * g);
  }
  function fly(l, h) {
    const a = ask(l.x, l.y), g = blows(ox + s * l.x), v = Math.hypot(a.x, a.y), m = l.m, c = l.i * 31; let ux = 0, uy = 0;
    const far = 1 - ramp(-.05, .08, a.s / A), pace = BREEZE.carry * (.42 + 1.25 * g) * (1 - .6 * l.calm) * (112 - 46 * ramp(.75, 1.05, a.s / A)) * (Math.max(v, 1) / (kind === 'wide' ? 105 : 60)) ** .55; if (v > .5) { ux = a.y / v * pace * (1 - far); uy = -a.x / v * pace * (1 - far); const e = clamp((l.band - a.s) / Math.max(v, 14), -26, 26) * 1.3 * (1 - far); ux += a.x / v * e; uy += a.y / v * e; }
    if (far > 0) { const x = clamp(l.x, edge.x0 + 70, edge.x1 - 70), gx = x - l.x, gy = (edge.up(x) + edge.low(x)) / 2 - l.y, d = Math.hypot(gx, gy) || 1, b = 150 + 130 * g, curl = .9 * Math.sin(T * 2.1 + c); ux += far * b * (gx / d - gy / d * curl); uy += far * b * (gy / d + gx / d * curl); }          // carried away from the wind: it is blown back in curls
    const n = 10 + 26 * g; ux += n * wander(T * .8, c + 11); uy += n * .7 * wander(T * .9, c + 12);
    const free = 16; if (a.d < free) { const e = (free - a.d) * 9; ux += a.dx * e; uy += a.dy * e; } const roof = (18 - oy) / s; if (l.y < roof) uy += (roof - l.y) * 9;          // never over a word, never out of the window
    for (const o of leaves) if (o !== l && !o.held) { const dx = l.x - o.x, dy = l.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < 66) { ux += dx / d * (66 - d) * 1.2; uy += dy / d * (66 - d) * 1.2; } }
    // the air pushes hardest where it meets the flat side: so a leaf that leans glides off to one side
    const wx = ux - l.vx, wy = uy - l.vy, wz = -l.vz, p = (wx * m[6] - wy * m[7] + wz * m[8]) * 3.4, r = 2.1; l.vx += (p * m[6] + r * wx) * h; l.vy += (-p * m[7] + r * wy) * h; l.vz += (p * m[8] * .5 + r * wz + (13 * wander(T * .33, c + 13) - l.z) * 5) * h; l.x += l.vx * h; l.y += l.vy * h; l.z += l.vz * h; swing(l, wx + ux * .25, -(wy + uy * .25), g, h);
    // now and then it turns over, mostly in a gust; and now and then it changes over into another part of the wind
    l.flip -= h * (.25 + 1.6 * g); if (l.flip < 0) { l.flip = any(5, 13); const b = any(0, TAU), k = any(6, 8.5); l.ax += k * Math.cos(b); l.ay += k * Math.sin(b); }
    l.dull = v < 20 && a.s > A ? l.dull + h : Math.max(0, l.dull - 3 * h); if (l.dull > 1.6) { l.dull = 0; l.next = any(14, 32); l.band = l.goal = l.goal > C ? A + 900 : l.goal > B ? any(A + 500, B - 500) : any(B + 800, C - 250); if (kind === 'wide' && a.s > C - 150) l.vx += l.x < 388 ? -95 : 95; }          // it has come into a corner where the air stands still: out of it. From the narrow gap between Curriculum Vitae and Home a breath of wind pushes it out sideways
    l.next -= h; if (l.next < 0) { l.next = any(14, 32); const e = any(); l.goal = e < .12 ? A * .93 : e < .52 ? any(A + 350, B - 350) : e < .84 ? any(B + 700, C - 250) : 6500; } l.band += clamp(l.goal - l.band, -420 * h, 420 * h);
  }

  // ── in the hand ── the finger holds one spot of the leaf, the rest flutters
  const mouse = { X: -999, Y: -999, type: '', over: null };
  function carried(l, h) {
    const e = 1 - Math.exp(-h * 40), p = l.held, X = p.x, Y = p.y; p.x += (p.X - p.x) * e; p.y += (p.Y - p.y) * e; const f = 1 - Math.exp(-h * 16); p.vx += ((p.x - X) / h - p.vx) * f; p.vy += ((p.y - Y) / h - p.vy) * f; const g = blows(p.x); swing(l, (-p.vx * .55 + 50 * g) / s, p.vy * .55 / s, g, h); lift(l, h); l.vx = p.vx / s; l.vy = p.vy / s;
  }
  const lift = (l, h) => { const p = l.held, m = l.m, half = BREEZE.leaf[kind] * l.big * s, x = l.grip[0] - MIDDLE[0], y = l.grip[1] - MIDDLE[1]; l.z += (26 - l.z) * (1 - Math.exp(-h * 9)); l.x = (p.x - (m[0] * x + m[3] * y) * half - ox) / s; l.y = (p.y + (m[1] * x + m[4] * y) * half - oy) / s; };
  const hit = (X, Y, reach) => { let best = null, near = reach * Math.max(.8, s); for (const l of leaves) { const d = Math.hypot(ox + s * l.x - X, oy + s * l.y - Y); if (d < near) { near = d; best = l; } } return best; };
  function take(l, e) {
    const touch = e.pointerType === 'touch', X = e.clientX, Y = e.clientY - (touch ? 30 : 0), half = BREEZE.leaf[kind] * l.big * s, dx = (X - ox - s * l.x) / half, dy = -(Y - oy - s * l.y) / half, m = l.m, q = m[0] * m[4] - m[3] * m[1]; l.held = { id: e.pointerId, X, Y, x: X, y: Y, vx: 0, vy: 0, up: touch ? 30 : 0, fromX: e.clientX, fromY: e.clientY, moved: false };
    l.grip = Math.abs(q) > .25 && !touch ? [clamp((m[4] * dx - m[3] * dy) / q + MIDDLE[0], -.8, .8), clamp((m[0] * dy - m[1] * dx) / q + MIDDLE[1], -.85, .85)] : [0, -.1]; { const x = l.grip[0] - MIDDLE[0], y = l.grip[1] - MIDDLE[1]; l.held.x = ox + s * l.x + (m[0] * x + m[3] * y) * half; l.held.y = oy + s * l.y - (m[1] * x + m[4] * y) * half; } document.documentElement.classList.add('leaf-held'); leaves.splice(leaves.indexOf(l), 1); leaves.push(l); wake();
  }
  const let_ = l => { const a = ask(l.x, l.y); l.band = l.goal = a.s > A ? Math.min(a.s, 6900) : a.s > 0 ? clamp(a.s, A * .34, A * .60) : A + 700; l.next = any(45, 80); l.flip = Math.max(l.flip, 1.2); };          // it goes on from where it is let go: along the line of flow there, in the large circuit all the way around, past name and switch
  function drop(e) {
    const l = leaves.find(l => l.held && l.held.id === e.pointerId); if (!l) return; const p = l.held; if (still && e.type === 'pointerup') { p.x = p.X = e.clientX; p.y = p.Y = e.clientY - p.up; lift(l, 1); } l.held = null; if (still) rest(l); l.vx = clamp(p.vx * .6, -520, 520) / s; l.vy = clamp(p.vy * .6, -520, 520) / s; document.documentElement.classList.remove('leaf-held'); let_(l); wake();
    if (p.moved) { const no = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, { capture: true }), 60); } else if (p.touched) document.elementFromPoint(e.clientX, e.clientY)?.closest('a, label, button')?.click();          // it was only a click on the link behind the leaf
  }
  // while everything stands still, a leaf stays where it is put down: in the wind, and not on a word
  function rest(l) {
    if (ask(l.x, l.y).s < A * .30) { let near = 1e9, x = l.x, y = l.y; for (let i = 0; i < 256; i++) { way(0, .5, i / 256, o); const d = Math.hypot(o[0] - x, o[1] - y); if (d < near) { near = d; l.x = o[0]; l.y = o[1]; } } }
    for (let i = 0; i < 80; i++) { const a = ask(l.x, l.y); if (a.d > 17) break; const d = Math.hypot(a.dx, a.dy) || 1; l.x += a.dx / d * 2; l.y += a.dy / d * 2; }
  }
  const mine = () => shown && kind !== 'bar';
  addEventListener('pointerdown', e => { if (leaves.some(l => l.held && l.held.id === e.pointerId)) drop(e); if (e.button || !e.isPrimary || !mine()) return; const l = hit(e.clientX, e.clientY, e.pointerType === 'touch' ? 32 : 21); if (l) { e.preventDefault(); take(l, e); } }, { capture: true });
  addEventListener('pointermove', e => { mouse.X = e.clientX; mouse.Y = e.clientY; mouse.type = e.pointerType; const l = leaves.find(l => l.held && l.held.id === e.pointerId); if (!l) { if (still && shown) hover(); return; } if (e.pointerType === 'mouse' && !e.buttons) return drop(e); const p = l.held; p.X = e.clientX; p.Y = e.clientY - p.up; if (!p.moved && Math.hypot(e.clientX - p.fromX, e.clientY - p.fromY) > 4) { p.moved = true; try { nav.setPointerCapture(e.pointerId); } catch {} } wake(); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, drop); addEventListener('dragstart', e => { if (leaves.some(l => l.held)) e.preventDefault(); }); document.addEventListener('pointerleave', () => { mouse.X = mouse.Y = -999; });
  const finger = e => { if (e.touches.length === 1 && mine() && leaves.some(l => l.held)) { e.preventDefault(); for (const l of leaves) if (l.held) l.held.touched = true; } }; for (const e of [nav, document.getElementById('navMobileMenu')]) e?.addEventListener('touchstart', finger, { passive: false });          // (a finger that carries a leaf does not scroll the page)

  // ── name and switch ── float at the sides
  function drift(dt) {
    for (const f of sides) { if (!f.far) continue; const g = blows(f.X), c = f.i * 17 + 80, [ax, ay, turn] = BREEZE.float.map(v => PHONE.matches ? v * .6 : v); f.calm += ((f.over ? .85 : 0) - f.calm) * (1 - Math.exp(-dt * 5)); const q = 1 - f.calm, tx = q * f.far * ax * (.75 * wander(T * .31, c) + 1.1 * (g - .25)), ty = q * f.far * ay * (.95 * wander(T * .37, c + 1) - .5 * (g - .25)), ta = q * turn * f.turn / 2.2 * (.8 * wander(T * .29, c + 2) + .9 * (g - .2) * wander(T * .8, c + 3));
      f.vx += ((tx - f.x) * 9 - f.vx * 2.6) * dt; f.vy += ((ty - f.y) * 9 - f.vy * 2.6) * dt; f.va += ((ta - f.a) * 10 - f.va * 2.4) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; f.el.style.translate = `${f.x.toFixed(2)}px ${f.y.toFixed(2)}px`; f.el.style.rotate = f.a.toFixed(3) + 'deg'; }
  }

  // the hand shows over a leaf, and the leaf waits a little for it
  function hover() { const l = mouse.type === 'mouse' && mine() && !leaves.some(l => l.held) ? hit(mouse.X, mouse.Y, 21) : null; if (l !== mouse.over) { mouse.over = l; document.documentElement.classList.toggle('leaf-near', !!l); } return l; }

  // ── one picture ──
  let wake = () => {};
  const cards = new Float32Array(24), SUN = [[.629, .457, -.629], [.177, .211, -.961]], LIGHT = [[2.35, 2.14, 1.86], [.95, 1.20, 1.14]], SKY = [[.23, .30, .39], [.08, .10, .14]], GROUND = [[.095, .11, .07], [.022, .028, .036]], TINT = [[1, 1, .985], [.80, .89, 1]], mix = (a, t) => a[0].map((v, i) => v + (a[1][i] - v) * t);
  function draw() {
    const w = canvas.width, h = canvas.height, map = [2 / W, -2 / strip, -1, 1], px = 1 / k, here = kind === 'bar' ? [] : leaves, away = menu ? [] : here.filter(l => l.held || oy + s * l.y > strip - 34); gl.clearColor(0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (away.length) { let c = 0; cards.fill(0); for (const e of document.querySelectorAll('.home-wrap')) { const r = e.getBoundingClientRect(); if (c < 24 && r.bottom > 0 && r.top < innerHeight) { cards.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], c); c += 4; } } }
    // a leaf over the page is drawn first and copied into a little canvas of its own, which moves along with it
    for (const l of leaves) {
      const out = away.includes(l); if (l.el) l.el.style.display = out ? '' : 'none'; if (!out) continue; if (!l.el) { l.el = document.createElement('canvas'); l.el.className = 'nav-leaf'; l.el.setAttribute('aria-hidden', 'true'); nav.append(l.el); l.pen = l.el.getContext('2d'); }
      const n = Math.min(Math.round(ROOM * k), h), room = n / k, x = Math.round((ox + s * l.x - room / 2) * k) / k, y = Math.round((oy + s * l.y - room / 2) * k) / k; if (l.el.width !== n) { l.el.width = l.el.height = n; l.el.style.width = l.el.style.height = room + 'px'; }
      gl.viewport(0, 0, n, n); gl.clear(gl.COLOR_BUFFER_BIT); sheets([l], [2 / room, -2 / room, -1 - x * 2 / room, 1 + y * 2 / room], true); l.pen.globalCompositeOperation = 'copy'; l.pen.drawImage(canvas, 0, h - n, n, n, 0, 0, n, n); l.el.style.transform = `translate(${x}px, ${y}px)`;
    }
    gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT); gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, POINTS * 2, N + 1, gl.RGBA, gl.FLOAT, data);
    const tint = mix(TINT, night), threads = (first, n) => { gl.useProgram(thread.p); gl.bindVertexArray(none); gl.uniform4f(thread.u.map, ...map); gl.uniform1f(thread.u.px, px); gl.uniform3f(thread.u.tint, ...tint); gl.uniform1f(thread.u.veils, .15 - .02 * night); gl.uniform1i(thread.u.first, first); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, FINE * 2, n * EACH); };
    threads(0, back); gl.useProgram(mote.p); gl.uniform4f(mote.u.map, ...map); gl.uniform1i(mote.u.first, N); gl.uniform3f(mote.u.tint, ...mix([[1, .97, .84], [.55, .62, .72]], night)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, motes.length);
    sheets(here.filter(l => !away.includes(l)).sort((a, b) => a.z - b.z), map, false);
    gl.bindVertexArray(none); gl.useProgram(sign.p); gl.uniform4f(sign.u.map, ...map); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); for (const f of sides) { if (!f.w) continue; const a = f.a * Math.PI / 180; gl.uniform4f(sign.u.at, f.X + f.x, f.Y + f.y, f.w / 2 + HALO, f.h / 2 + HALO); gl.uniform2f(sign.u.turn, Math.cos(a), Math.sin(a)); gl.uniform4f(sign.u.part, ...f.part); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);          // the letters of the name stay in front
    threads(back, bundles.length - back);          // (a few threads pass in front of leaves, name and switch)
  }
  function sheets(some, map, out) {
    const place = [box[0], canvas.height - box[1] - box[3], box[2], box[3]], at = l => [ox + s * l.x, oy + s * l.y], half = l => BREEZE.leaf[kind] * l.big * s; gl.bindVertexArray(sheet); gl.useProgram(shade.p); gl.uniform4f(shade.u.map, ...map); gl.uniform4f(shade.u.box, ...place); gl.uniform4fv(shade.u.cards, cards); gl.uniform2f(shade.u.middle, ...MIDDLE);
    for (const l of some) { const z = Math.max(0, l.z), e = out ? .7 + .3 * l.hold : 0; gl.uniformMatrix3fv(shade.u.turn, false, l.m); gl.uniform4f(shade.u.at, ...at(l), 0, half(l)); gl.uniform2f(shade.u.shift, -z * .35 - e * 4, z * .45 + e * 9); gl.uniform2f(shade.u.soft, 2.4 + e * 1.3, .30 * e); gl.uniform4f(shade.u.who, l.kind, 0, out ? 0 : dawn, 0); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); }
    gl.useProgram(leafy.p); gl.uniform4f(leafy.u.map, ...map); gl.uniform4f(leafy.u.box, ...place); gl.uniform2f(leafy.u.middle, ...MIDDLE); for (const [n, v] of [['sun', SUN], ['light', LIGHT], ['sky', SKY], ['ground', GROUND]]) gl.uniform3f(leafy.u[n], ...mix(v, night)); gl.uniform2f(leafy.u.patches, T * .05, T * .021); gl.enable(gl.CULL_FACE);
    for (const l of some) { gl.uniformMatrix3fv(leafy.u.turn, false, l.m); gl.uniform4f(leafy.u.at, ...at(l), l.z, half(l)); gl.uniform4f(leafy.u.bend, l.bowl, l.fold, .10 * Math.sin(l.rim * .13 + l.i), l.rim); gl.uniform4f(leafy.u.who, l.kind, out ? 1 : l.hold, dawn, night); for (const face of [gl.BACK, gl.FRONT]) { gl.cullFace(face); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); } }
    gl.disable(gl.CULL_FACE);
  }
  function step(dt, time) {
    T += dt; dawn = Math.min(1, dawn + dt / .5); weather(time, dt); night += clamp(to - night, -dt / .8, dt / .8); if (still) { for (const l of leaves) if (l.held) { const p = l.held; p.x = p.X; p.y = p.Y; lift(l, 1); } } else {
      const n = Math.max(1, Math.ceil(dt * 110)), h = dt / n, over = hover(); if (kind !== 'bar') for (const l of leaves) { l.calm += ((l === over ? 1 : 0) - l.calm) * (1 - Math.exp(-dt * 6)); for (let i = 0; i < n; i++) l.held ? carried(l, h) : fly(l, h); }
      spin(dt); drift(dt); }
    for (const l of leaves) { l.hold += ((l.held ? 1 : 0) - l.hold) * (1 - Math.exp(-dt * 10)); l.big = 1 + .12 * l.hold; }
  }
  const air = { canvas, leaves, step, draw, lay, prepare, let: let_, /** called when the file for another kind of wind is there */ set arrived(f) { arrived = f; }, get kind() { return kind; }, get flow() { return flow; }, get edge() { return edge; }, get T() { return T; }, get gust() { return G; }, get night() { return night; }, seed(v) { dice = v; bundles.forEach(b => born(b, true)); motes.forEach(m => fresh(m, true)); },
    /** by day (0) or by night (1) */ light(v) { to = v ? 1 : 0; if (still) night = to; wake(); }, get busy() { return leaves.some(l => l.held); }, /** where the leaves are in the window: kind, X, Y */ get places() { return leaves.map(l => [l.kind, ox + s * l.x, oy + s * l.y]); }, show(v) { shown = v; canvas.classList.toggle('runs', v); if (!v) for (const f of sides) f.el.style.translate = f.el.style.rotate = ''; }, get wake() { return wake; }, set wake(f) { wake = f; }, /** nothing moves: name and switch lie straight, and every leaf shows its broad side */ set still(v) { still = v; if (!v) return; for (const f of sides) { f.x = f.y = f.a = f.vx = f.vy = f.va = 0; f.el.style.translate = f.el.style.rotate = ''; } for (const l of leaves) { l.q = [[.14, -.2, -.35, 1], [-.16, .12, .5, 1], [.1, .2, 1.4, 1]][l.kind]; l.bowl = .24; axes(l); } }, get still() { return still; } };
  nav.append(canvas); lay(); return air;
}
