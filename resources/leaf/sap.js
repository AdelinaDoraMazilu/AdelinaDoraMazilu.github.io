/* ── THE SAP IN THE VEINS (only the overview, /resources/) ──
   The resource pages do not link this file: there the leaf stands still, because movement behind a text distracts from reading.
   The leaf itself is a picture (ginkgo-day, ginkgo-night). This draws only the drops that flow through its veins,
   on a see-through canvas exactly on top of the picture.
   Every drop starts in the stalk and follows one way to the edge of the leaf. Where a vein forks, the drops on its left side
   take the left branch and the ones on its right side the right branch.
   The ways are in ways.bin (made by resources/leaf_source/fan/ways.py and to_site.py).
   Without WebGL 2, or when the visitor's computer asks for less motion, the picture simply stays still.
── */
(() => {
'use strict';

/* ── WHAT CAN BE TUNED ── (the picture is 1600 units wide and 1000 high) */
const PACE = 28;            // how fast the sap flows: units a second
const EVERY = 50;           // how many drops: one on every 50 units of a way. A smaller number: more drops
const FPS = 30;             // drawings a second
const SHARP = 1.5;          // at most this many points for one pixel of the page

const STEP = 16;            // units between two points of a way, as in ways.py
const here = document.currentScript.src, still = matchMedia('(prefers-reduced-motion: reduce)');

const VERTEX = `#version 300 es
precision highp float; precision highp isampler2D; precision highp sampler2D;
in vec2 corner;             // of the small square in which a drop is drawn
in vec4 drop;               // which way; how many points this way has; where the drop is on it at the beginning; its side in the vein (-1 to 1)
in vec4 kind;               // 1: not a drop but a stretch of the stream that shines; a number by chance; its size; its speed (points a second)
uniform isampler2D ways; uniform sampler2D lanes; uniform vec2 page, start; uniform float scale, t, bar;
out vec2 at; flat out vec2 look, light;
vec2 spot(int k, int p){ return vec2(texelFetch(ways, ivec2(k, p), 0).xy)/16.; }
void main(){
  // where the drop is now: s points from the beginning, between a and b. d: where the vein goes, m: across it
  int p = int(drop.x); float n = drop.y, s = mod(drop.z+t*kind.w, n-3.)+1.; int k = int(s); float f = s-float(k);
  vec2 a = spot(k, p), b = spot(k+1, p), d = normalize(spot(min(k+2, int(n)-1), p)-spot(k-1, p)+1e-4), m = vec2(-d.y, d.x);
  // the part of the vein that belongs to this way: its middle, its width, and how many ways share the vein here
  vec3 l = mix(texelFetch(lanes, ivec2(k, p), 0).xyz, texelFetch(lanes, ivec2(k+1, p), 0).xyz, f);
  // R: half the width of the vein, as in the picture: first a strand of the stalk, then (from 270 units on) a vein of the leaf
  float far = s*${STEP}., R = mix(2.3, 1.1+.50*exp(-max(far-270., 0.)/110.), smoothstep(220., 314., far)), lane = l.x+l.y*drop.w, z = min(kind.z, R*.95);
  // where many ways share a vein only a part of their drops is seen, otherwise the stalk would be full of them
  float part = 1.22*pow(l.z, -.28-.087*log(l.z)), see = smoothstep(0., .25*min(part, 1.), part-kind.y)*smoothstep(0., 1.5, s-1.)*smoothstep(n-1.5, n-4.5, s);
  // far from the stalk the picture is a little out of focus, so the drops are softer there too
  float soft = smoothstep(420., 1500., far-270.), grow = 1.+.15*soft; see *= (.55+.45*kind.z/1.34)*(1.-.18*soft);
  bool stream = kind.x > .5; vec2 half_ = stream ? vec2(13.+20.*fract(kind.y*7.), R*1.05) : vec2(z*1.75, z)*grow;
  vec2 q = mix(a, b, f)+m*(stream ? 0. : lane*(R-z*.75))+d*corner.x*half_.x*1.5+m*corner.y*half_.y*1.5, e = (start+q*scale)/page*2.-1.;
  see *= mix(.30, 1., smoothstep(bar*.75, bar*1.35, (start+q*scale).y));                                  // weaker behind the navbar
  at = corner; look = vec2(kind.x, see); light = vec2(dot(d, vec2(.62, -.785)), dot(m, vec2(.62, -.785)));
  gl_Position = see < .01 ? vec4(9.) : vec4(e.x, -e.y, 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float; in vec2 at; flat in vec2 look, light; uniform float day; out vec4 color;
// no color may be larger than the last number (how much it covers): where a glass card lies above it, browsers turn that into grey dots
void main(){
  vec2 o = at*1.5; float r = dot(o, o);
  if(look.x > .5){                                                                  // a stretch of the stream that shines
    float a = exp(-o.x*o.x*2.2)*smoothstep(1.2, .45, abs(o.y))*look.y; color = day > .5 ? vec4(vec3(1., 1., .74)*a*.42, a*.42) : vec4(vec3(.60, 1., .72)*a*.34, a*.34); return;
  }
  vec2 h = o+light*.34; float body = exp(-r*1.5)*look.y, shine = exp(-dot(h, h)*3.4)*look.y, rim = exp(-pow(sqrt(r)-.98, 2.)*16.)*look.y;
  if(day > .5){                                                                     // by day a clear drop: bright inside, with a thin darker edge
    float lit = min(shine+body*.42, 1.), dark = rim*.26*(1.-lit); color = vec4(vec3(1., 1., .84)*lit+vec3(.22, .40, .03)*dark, lit+dark);
  } else {                                                                          // at night it shines
    float k = min(body*.76+shine*.48+exp(-r*.85)*look.y*.16, 1.); color = vec4(mix(vec3(.42, 1., .58), vec3(.95, 1., .88), min(body+shine, 1.))*k, k);
  }
}`;

async function start() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;
  const answer = await fetch(here.replace(/sap\.js/, 'ways.bin')); if (!answer.ok) return;

  // ── THE WAYS ── neighbours run in the same vein until it forks. So for every way the file has: how many points it has, how many of them
  // are the same as those of the way before, and then only its own points: how much they turn away from the straight line on
  const file = await answer.arrayBuffer(), [rows, points] = new Uint16Array(file, 0, 2), begin = new Int16Array(file, 4, 8);
  const used = new Uint8Array(file, 20, rows), same = new Uint8Array(file, 20 + rows, rows), turn = new Int8Array(file, 20 + rows * 2), xy = new Int16Array(rows * points * 2);
  for (let p = 0, i = 0, b = 0, j = 0; p < rows; p++) for (let k = 0; k < points * 2; k++, i++)
    xy[i] = k < same[p] * 2 ? xy[i - points * 2] : k < 4 ? begin[b++] : k < used[p] * 2 ? 2 * xy[i - 2] - xy[i - 4] + turn[j++] : 0;

  // the vein is divided between the ways that share it, so that at a fork no drops cross each other: middle and width of each part, and how many there are
  const parts = [0, 1, 2].map(() => new Float32Array(rows * points)), lanes = new Float32Array(rows * points * 4);
  for (let k = 0; k < points; k++) for (let p = 0, q; p < rows; p = q) {
    for (q = p + 1; q < rows && k < same[q];) q++;                                  // here the ways p to q-1 share one vein
    for (let i = p; i < q; i++) { parts[0][i * points + k] = ((i - p + .5) / (q - p) - .5) * 2; parts[1][i * points + k] = 1 / (q - p); parts[2][i * points + k] = q - p; }
  }
  const G = [-3, -2, -1, 0, 1, 2, 3].map(j => Math.exp(-j * j / 2.8)), whole = G.reduce((a, b) => a + b);
  parts.forEach((a, c) => { for (let p = 0; p < rows; p++) for (let k = 0; k < points; k++) { let s = 0; for (let j = -3; j <= 3; j++) s += a[p * points + Math.min(points - 1, Math.max(0, k + j))] * G[j + 3]; lanes[(p * points + k) * 4 + c] = s / whole; } });

  // ── THE DROPS ── by chance, but the same ones every time
  let seed = 7; const chance = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const drops = [];
  for (let p = 0; p < rows; p++) for (let i = 0, n = Math.round(used[p] * STEP / EVERY); i < n; i++) {
    const side = (chance() - .5) * 1.7;                                             // in the middle of the vein the sap is a little faster than at its sides
    drops.push(p, used[p], (i + chance() * .8) / n * (used[p] - 3), side, i % 4 === 3 ? 1 : 0, chance(), .62 + .72 * Math.pow(chance(), 1.8), PACE / STEP * (1.12 - .30 * side * side) * (.88 + .24 * chance()));
  }

  // ── DRAWING ──
  const prog = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
  const u = Object.fromEntries(['ways', 'lanes', 'page', 'start', 'scale', 't', 'day', 'bar'].map(n => [n, gl.getUniformLocation(prog, n)]));
  const table = (unit, inner, format, type, data) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, inner, points, rows, 0, format, type, data); for (const w of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, w, gl.NEAREST); };
  table(0, gl.RG16I, gl.RG_INTEGER, gl.SHORT, xy); table(1, gl.RGBA32F, gl.RGBA, gl.FLOAT, lanes); gl.uniform1i(u.ways, 0); gl.uniform1i(u.lanes, 1);
  const list = (data, names, each) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    names.forEach(([name, n], i) => { const a = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, names.length * n * 4, i * n * 4); gl.vertexAttribDivisor(a, each); });
  };
  list([-1, -1, 1, -1, -1, 1, 1, 1], [['corner', 2]], 0); list(drops, [['drop', 4], ['kind', 4]], 1);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  canvas.className = 'sap'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
  let last = -1e9, run = 0, t = Math.random() * 600, saving = false;               // saving: the computer is too slow, so half as many drawings and less sharp ones
  const size = () => {                                   // the picture covers the window from its lower right corner (background: right bottom / cover), so the veins do the same
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(saving ? 1 : SHARP, devicePixelRatio || 1), s = Math.max(w / 1600, h / 1000);
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.page, w, h); gl.uniform1f(u.scale, s); gl.uniform2f(u.start, w - 1600 * s, h - 1000 * s); gl.uniform1f(u.bar, document.querySelector('.site-nav')?.offsetHeight || 0); last = -1e9;
  };
  const colors = () => { gl.uniform1f(u.day, document.documentElement.dataset.theme === 'light' ? 1 : 0); last = -1e9; };
  // too slow: for four seconds more than half of the frames came late. A computer that was only busy for a while gets everything back after ten calm seconds, at most twice
  let before = 0, time = 0, frames = 0, late = 0, was = false, row = 0, tries = 2;
  const ease = now => {
    const past = now - before; before = now; if (past > 400) return;                // the page was not in sight, or there was one long pause
    time += past; frames++; if (past > 45) late++; if (time < 2000) return;         // every two seconds it is checked
    const slow = late > frames / 2; row = slow === was ? row + 1 : 1; was = slow; time = frames = late = 0;
    if (slow !== saving && row >= (slow ? 2 : 5) && (slow || tries-- > 0)) { saving = slow; size(); }
  };
  const draw = now => {
    run = requestAnimationFrame(draw); ease(now); const past = now - last; if (past < 1000 / (saving ? FPS / 2 : FPS) - 4) return;
    t += Math.min(past, 100) / 1000; last = now; gl.uniform1f(u.t, t); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drops.length / 8);
  };
  const go = () => { cancelAnimationFrame(run); canvas.classList.toggle('flows', !still.matches); if (!still.matches) run = requestAnimationFrame(draw); };
  new ResizeObserver(size).observe(canvas); new MutationObserver(colors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(run); canvas.remove(); });
  still.addEventListener('change', go); size(); colors(); go();
}
const begin = () => (window.requestIdleCallback || setTimeout)(() => start().catch(e => console.error('sap:', e)));
if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
})();
