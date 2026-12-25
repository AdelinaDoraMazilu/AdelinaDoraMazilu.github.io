/* ── THE SAP IN THE VEINS (only the overview, /resources/) ──
   The resource pages do not link this file: there the leaf stands still, because movement behind a text distracts from reading.
   The leaf itself is a picture. This draws only what moves in it: grains carried along by the sap,
   on a see-through canvas exactly on top of the picture. The ways of the sap are in veins.bin
   (made by resources/leaf_source/sap.py): one record of 24 bytes for every short piece of vein.
   Without WebGL 2, or when the visitor's computer asks for less motion, the picture simply stays still.
── */
(() => {
'use strict';

/* ── WHAT CAN BE TUNED ── */
const PACE = 1;             // 1: as fast as in veins.bin (11 to 40 pixels a second), .5: half as fast
const CLEAR = { day: 1, night: 1 };   // how clearly the grains are seen
let FPS = 30;               // on a slow computer both become less by themselves
let SHARP = 1.5;            // at most this many points for one pixel of the page

const here = document.currentScript.src, still = matchMedia('(prefers-reduced-motion: reduce)');

const VERTEX = `#version 300 es
in vec2 corner; in vec4 ends; in vec2 across, when; in vec2 half_, seen; in vec4 more;
uniform vec2 page; uniform float scale;
out float v, tau, R, see; flat out float r0, seed, speed;
void main(){
  float e = corner.x; vec2 p = mix(ends.xy, ends.zw, e)/16.; float a = mix(across.x, across.y, step(.5, e))/65536.*6.2831853;
  R = mix(half_.x, half_.y, e)/6.; r0 = max(half_.x, half_.y)/6.; v = corner.y*(R+.8); tau = mix(when.x, when.y, e)/250.; see = mix(seen.x, seen.y, e)/255.; seed = more.x; speed = more.y;
  vec2 q = (p+vec2(cos(a), sin(a))*v-vec2(800., 500.))*scale/page*2.; gl_Position = vec4(q.x, -q.y, 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float; in float v, tau, R, see; flat in float r0, seed, speed; out vec4 color;
uniform float t, day, clear_;
float hash(vec2 p){ p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float hills(float x, float k){ float i = floor(x), f = x-i; f = f*f*(3.-2.*f); return mix(hash(vec2(i, k)), hash(vec2(i+1., k)), f); }
vec2 grains(float shift, float every, float big, vec2 low){                      // x: the drop, y: the bright spot on its side turned to the light
  float n = max(1., floor(r0/2.5+.5)), w = 2.*r0/n, l = (v+r0)/w+shift, lane = floor(l), y = (l-lane-.5)*w, long_ = every*speed;
  float m = .82+.36*hash(vec2(lane, seed)), u = (tau-t*m)/every+hash(vec2(lane+31., seed))*19., i = floor(u);
  float h = hash(vec2(i, lane*7.+seed)), h2 = hash(vec2(i+77., lane+seed)); if(h < .36) return vec2(0.);
  float x = (u-i-.5-(h2-.5)*.3)*long_, g = min(big*(.70+.80*h2), w*.40); y -= (h-.68)*max(0., w-2.4*g);
  float rim = smoothstep(.5, .36, abs(l-lane-.5))*smoothstep(.5, .36, abs(u-i-.5)); vec2 o = vec2(x, y), k = vec2(.58, 1.); float d = length(o*k)/g, d2 = length((o+low*g*.38)*k)/g;
  return vec2(exp(-d*d*1.6), exp(-d2*d2*5.))*(.45+.55*h2)*rim; }
void main(){
  float inside = 1.-smoothstep(R-.9, R+.6, abs(v)); vec2 up = normalize(vec2(dFdx(v), dFdy(v))+1e-6), on = normalize(vec2(dFdx(tau), dFdy(tau))+1e-6), low = vec2(dot(on, vec2(.62, -.785)), dot(up, vec2(.62, -.785)));
  vec2 g = grains(0., .74, 2.1, low); if(r0 > 2.4) g += grains(.5, 1.06, 1.7, low)*.8; g = min(g, 1.);
  float thick = smoothstep(9., 22., r0), wave = (hills((tau-t)*.95+seed, seed)-.5)*(1.-.45*thick)+(hills((tau-t*.9)*2.3+seed, seed+floor((v+r0)/5.))-.5)*.5;
  float a = inside*see*clear_;
  if(day > .5){                                                                   // light from below: a grain is a drop that gathers light on one side and takes a little on the other
    float lit = a*(g.y*.90+max(wave, 0.)*.26), dark = a*(g.x*.80+max(-wave, 0.)*.42)*(1.-lit);
    color = vec4(vec3(1., 1., .90)*lit+vec3(.22, .50, .05)*dark, lit+dark);
  } else {                                                                        // light from the side: the grains shine
    float lit = a*(g.x*.66+max(wave, 0.)*.18), dark = a*max(-wave, 0.)*.40; vec3 c = mix(vec3(.34, 1., .46), vec3(.93, 1., .80), g.x);
    color = vec4(c*lit, lit*.55+dark*(1.-lit)); }
}`;

async function start() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;
  const file = await fetch(here.replace(/sap\.js/, 'veins.bin')); if (!file.ok) return; const data = await file.arrayBuffer(), count = data.byteLength / 24;
  const p = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
  const u = Object.fromEntries(['page', 'scale', 't', 'day', 'clear_'].map(n => [n, gl.getUniformLocation(p, n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
  let a = gl.getAttribLocation(p, 'corner'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (const [name, n, type, at] of [['ends', 4, gl.SHORT, 0], ['across', 2, gl.UNSIGNED_SHORT, 8], ['when', 2, gl.UNSIGNED_SHORT, 12], ['half_', 2, gl.UNSIGNED_BYTE, 16], ['seen', 2, gl.UNSIGNED_BYTE, 18], ['more', 4, gl.UNSIGNED_BYTE, 20]]) { a = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, type, false, 24, at); gl.vertexAttribDivisor(a, 1); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  canvas.className = 'sap'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
  let wide = 0, high = 0, last = -1e9, run = 0, t = 300 + Math.random() * 500;
  const size = () => {                                   // the picture covers the window (background-size: cover), so the veins do the same
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(SHARP, devicePixelRatio || 1); wide = Math.round(w * k); high = Math.round(h * k);
    canvas.width = wide; canvas.height = high; gl.viewport(0, 0, wide, high); gl.uniform2f(u.page, w, h); gl.uniform1f(u.scale, Math.max(w / 1600, h / 1000)); last = -1e9;
  };
  const colors = () => { const day = document.documentElement.dataset.theme === 'light'; gl.uniform1f(u.day, day ? 1 : 0); gl.uniform1f(u.clear_, day ? CLEAR.day : CLEAR.night); last = -1e9; };
  let seen = -20, sum = 0, before = 0;
  const ease = now => { const past = now - before; before = now; if (past > 400 || ++seen <= 0) return; sum += past; if (seen < 30) return; if (sum / seen > 45 && FPS > 15) { FPS = 15; SHARP = 1; size(); } seen = sum = 0; };
  const draw = now => {
    run = requestAnimationFrame(draw); ease(now); const past = now - last; if (past < 1000 / FPS - 4) return;
    t += Math.min(past, 100) / 1000 * PACE; last = now; gl.uniform1f(u.t, t); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };
  const go = () => { cancelAnimationFrame(run); canvas.classList.toggle('flows', !still.matches); if (!still.matches) run = requestAnimationFrame(draw); };
  new ResizeObserver(size).observe(canvas); new MutationObserver(colors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(run); canvas.remove(); });
  still.addEventListener('change', go); size(); colors(); go();
}
const begin = () => (window.requestIdleCallback || setTimeout)(() => start().catch(e => console.error('sap:', e)));
if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
})();
