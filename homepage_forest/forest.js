// ── THE FOREST IN THE WIND ──
// The still picture of the homepage, cut into 38,000 small pieces: stretches of trunks, limbs and branches, twigs with needles, bunches of leaves.
// They all lie on one sheet (wind-1920-day-0.avif ...: their colours; wind-1920-form-0.avif ...: how solid they are). In every picture the wind (wind.js) says how far every
// trunk and limb is bent, move.js works out from this where every piece is just now, and they are drawn on top of each other, the farthest first.
// Nothing is bent like a picture on rubber: every twig stays as it is and goes along with its branch, the branch with its limb, the limb with its trunk.
// Without wind they lie exactly as in the still picture. How the files are made: homepage_forest_source/README.md
import { MOVE } from './move.js?v=1';
import { wind } from './wind.js?v=1';

const HERE = '/homepage_forest/', V = '?v=1', METRE = 1 / 1600, TILT = 1 / 400000, BRANCH = .07, OWN = [0, 0, 0, .055, .20], CLOUDS = 1880, SPEED = 4, CRISP = [1.2, 1.5];          // the same steps as in pack.py. OWN: how much a needle twig (3) and a bunch of leaves (4) turns on its branch in a strong gust. CLOUDS: which part of the band of clouds is seen at first (the same in still.py); SPEED: how fast it drifts to the right, px a second. CRISP: how much contrast is added between neighbours, and at the edges
const get = async name => { const r = await fetch(HERE + name + V); if (!r.ok) throw Error(name); return r; };
const PLAIN = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, load = async name => (await get(name)).blob(), picture = async name => open(await load(name));
// (some versions of Safari open a picture only as an <img>)
const open = async (blob, how = PLAIN) => { try { return await createImageBitmap(blob, how); } catch { const i = new Image(), u = URL.createObjectURL(blob); i.src = u; await i.decode(); URL.revokeObjectURL(u); return createImageBitmap(i, how); } };
const soft = async t => open(await load(`behind-${t}.webp`), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
const rest = () => new Promise(requestAnimationFrame);

const TILE = `#version 300 es
precision highp float; precision highp int;
${MOVE}
uniform highp sampler2D parts; uniform vec4 view, turn; uniform vec3 fine;          // view, turn: from px of the still picture (1707 x 1025) to the canvas. fine: size of the sheet, px of the sheet for a unit
layout(location=0) in ivec2 at; layout(location=1) in uvec2 lies; layout(location=2) in uint me; out vec2 uv; out float light;
vec4 part(int k) { int i = int(me) * 3 + k; return texelFetch(parts, ivec2(i & 1023, i >> 10), 0); }
void main() {
  vec4 a = part(0), b = part(1), c = part(2); vec2 q = vec2(at) * 2., p = q * (1707. / 1920.); int on = int(b.x); float z = b.y + dot(b.zw, q - c.xy);
  if (c.z == 0.) { vec4 t = bone(on, 0); vec2 d = normalize(vec2(t.x, -t.y)); z = min(t.z, length(t.xy) * EYE.z / max(dot(p - EYE.xy, d), 8.)); }          // a trunk: straight up from its foot
  p = picture(moved(p, z, on, a.w, a.xyz, int(me), light)); uv = (vec2(lies) * fine.z + 1.) / fine.xy; gl_Position = vec4(mat2(turn) * p + view.xy, 0, 1);
}`;
const SHOW = `#version 300 es
precision mediump float; uniform sampler2D sheet; uniform float dark; in highp vec2 uv; in float light; out vec4 o;
void main() { vec4 c = texture(sheet, uv); o = vec4(c.rgb * mix(vec3(1), c.rgb, dark) * light * c.a, c.a); }`;          // (dark colours are kept as square roots, so that they are not coarse)
const FULL = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`;
// Colours and how solid, together on one sheet. READ: one px of it. JOIN: as it is. SQUEEZE: packed in blocks of 4 x 4 px (BC3), which the graphics card can read directly:
// a quarter of the memory, and faster. For every block two colours are looked for so that all px lie between them, and the same for how solid they are
const READ = `precision highp float; precision highp int; uniform highp sampler2D colours, form; uniform float dark; uniform vec2 crisp; uniform ivec2 from;
vec4 px(ivec2 p) {          // a little crisper than it is, because drawing it between the px of the sheet makes it softer
  ivec2 m = textureSize(colours, 0) - 1; p = min(p, m); vec3 c = texelFetch(colours, p, 0).rgb, n = texelFetch(colours, max(p - ivec2(1, 0), 0), 0).rgb + texelFetch(colours, min(p + ivec2(1, 0), m), 0).rgb + texelFetch(colours, max(p - ivec2(0, 1), 0), 0).rgb + texelFetch(colours, min(p + ivec2(0, 1), m), 0).rgb;
  c = clamp(c + crisp.x * (c - n * .25), 0., 1.); return vec4(mix(c, sqrt(c), dark), clamp((texelFetch(form, p, 0).r - .5) * crisp.y + .5, 0., 1.));
}`;
const JOIN = `#version 300 es
${READ} out vec4 o; void main() { o = px(ivec2(gl_FragCoord.xy) - from); }`;
const SQUEEZE = `#version 300 es
${READ} out uvec4 o;
uint pack(vec3 c) { uvec3 q = uvec3(clamp(c, 0., 1.) * vec3(31, 63, 31) + .5); return q.r << 11 | q.g << 5 | q.b; }
vec3 unpack(uint v) { return vec3(v >> 11, v >> 5 & 63u, v & 31u) / vec3(31, 63, 31); }
void main() {
  ivec2 b = ivec2(gl_FragCoord.xy) * 4; vec4 c[16]; vec3 mid = vec3(0); float lo = 1., hi = 0., sum = 0.;
  for (int i = 0; i < 16; i++) { c[i] = px(b + ivec2(i & 3, i >> 2)); float w = c[i].a + .02; mid += c[i].rgb * w; sum += w; lo = min(lo, c[i].a); hi = max(hi, c[i].a); }
  mid /= sum; mat3 m = mat3(0); for (int i = 0; i < 16; i++) { vec3 d = c[i].rgb - mid; m += outerProduct(d, d) * (c[i].a + .02); }
  vec3 axis = vec3(.5, .7, .4); for (int k = 0; k < 6; k++) { axis = m * axis; axis /= max(max(abs(axis.x), max(abs(axis.y), abs(axis.z))), 1e-9); } axis = dot(axis, axis) > 1e-6 ? normalize(axis) : vec3(.577);
  float t0 = 1e3, t1 = -1e3; for (int i = 0; i < 16; i++) if (c[i].a > .02 || hi < .03) { float t = dot(c[i].rgb - mid, axis); t0 = min(t0, t); t1 = max(t1, t); } float inset = (t1 - t0) / 24.; vec3 A = mid + axis * (t1 - inset), B = mid + axis * (t0 + inset);
  uint a, z, bits; for (int k = 0; k < 2; k++) {
    a = pack(A); z = pack(B); vec3 p = unpack(a), q = unpack(z), d = p - q; float l = dot(d, d); bits = 0u; float aa = 0., bb = 0., ab = 0.; vec3 ax = vec3(0), bx = vec3(0);
    for (int i = 0; i < 16; i++) { float t = l > 0. ? clamp(dot(c[i].rgb - q, d) / l, 0., 1.) : 1.; int s = int(t * 3. + .5); bits |= (s == 3 ? 0u : s == 2 ? 2u : s == 1 ? 3u : 1u) << (i * 2); float u = float(s) / 3., v = 1. - u, w = c[i].a + .02; aa += w * u * u; bb += w * v * v; ab += w * u * v; ax += w * u * c[i].rgb; bx += w * v * c[i].rgb; }
    float det = aa * bb - ab * ab; if (k == 1 || det < 1e-4) break; A = (ax * bb - bx * ab) / det; B = (bx * aa - ax * ab) / det;          // the two colours once more, now that every px has its place between them
  }
  uint h = uint(hi * 255. + .5), n = uint(lo * 255. + .5), w0 = 0u, w1 = 0u;
  if (h > n) for (int i = 0; i < 16; i++) { int s = int((hi - c[i].a) / (hi - lo) * 7. + .5); uint v = s == 0 ? 0u : s == 7 ? 1u : uint(s + 1); int at = 16 + i * 3; if (at < 32) { w0 |= v << at; if (at > 29) w1 |= v >> (32 - at); } else w1 |= v << (at - 32); }
  o = uvec4(h | n << 8 | w0, w1, a | z << 16, bits);
}`;

// the sky. By day: the blue (a small picture), and a band of clouds that drifts by for ever and slowly changes its shape. By night: a dark blue, a little lighter in the middle, where the moon stands
const PLACE = `#version 300 es
uniform highp vec4 back; uniform highp vec2 back2; out highp vec2 p;          // from the canvas back to px of the still picture
void main() { vec2 c = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(c, 0, 1); p = mat2(back) * (c - back2); }`;
const NOISE = `float grain(vec2 q) { vec3 f = fract(vec3(q.xyx) * .1031); f += dot(f, f.yzx + 33.33); return fract((f.x + f.y) * f.z) - .5; }`;
const DAY = `#version 300 es
precision highp float; uniform sampler2D blue, cloud, form; uniform float drift, time; in vec2 p; out vec4 o; ${NOISE}
void main() {
  vec2 q = vec2(p.x + drift, p.y + 87.5); vec2 a = q.yx * vec2(.021, .017), b = q.yx * vec2(.057, .049) + 2.; q += 5. * (sin(a + vec2(.031, -.027) * time) - sin(a)) + 2.5 * (sin(b + vec2(-.05, .043) * time) - sin(b)); vec2 c = q / vec2(3600., 1200.);
  vec3 far = texture(blue, p / vec2(1707., 1025.)).rgb, near = texture(cloud, c).rgb; float solid = texture(form, c).r; o = vec4(sqrt(mix(far * far, near * near, solid * solid)) + grain(gl_FragCoord.xy) / 255., 1);          // mixed as light
}`;
const NIGHT = `#version 300 es
precision highp float; in vec2 p; out vec4 o; ${NOISE}
void main() {
  float r = length(p - vec2(853.5, 465.)) / 716.; vec3 c = mix(vec3(42, 74, 124), vec3(29, 56, 98), min(r / .22, 1.)); c = mix(c, vec3(19, 41, 76), clamp((r - .22) / .23, 0., 1.)); c = mix(c, vec3(12, 28, 56), clamp((r - .45) / .35, 0., 1.)); c = mix(c, vec3(7, 18, 42), clamp((r - .8) / .7, 0., 1.));
  o = vec4((c + grain(gl_FragCoord.xy)) / 255., 1);
}`;
// the stars: the real ones above Groningen on a winter evening. Overhead they hardly twinkle, only a little
const STAR = `#version 300 es
precision highp float; layout(location=0) in vec4 star; uniform vec4 view, turn; uniform float time; out vec2 d; flat out vec4 c;          // star: where (px of the still picture), how bright, which colour
void main() {
  int k = gl_VertexID % 6; vec2 e = vec2(k == 1 || k == 3 || k == 5, k == 2 || k == 3 || k == 4) * 2. - 1.; float b = star.z, s = .62 + .30 * sqrt(min(b, 2.2)), n = float(gl_VertexID / 6);
  float t = 1. + .20 * sin(time * (3. + fract(n * .618) * 4.) + n) * sin(time * (.9 + fract(n * .37)) + n * 2.4); d = e * 9.; c = vec4(mix(vec3(.72, .85, 1.), vec3(1., .80, .58), star.w), b); c.rgb = (c.rgb + 1.2) / (max(c.r, max(c.g, c.b)) + 1.2) * 1.5 * t;
  gl_Position = vec4(mat2(turn) * (star.xy + d * s) + view.xy, 0, 1);
}`;
const GLOW = `#version 300 es
precision mediump float; in highp vec2 d; flat in vec4 c; out vec4 o;
void main() { highp float r = length(d); float s = min(1.15, .95 * pow(c.a, .62) + .10) * exp(-r * r) + .05 * min(c.a, 2.5) * exp(-r / 2.3); o = vec4(1. - exp(-s * c.rgb), 0); }`;
// deep inside the crowns
const BEHIND = `#version 300 es
precision mediump float; uniform sampler2D behind; in highp vec2 p; out vec4 o; void main() { o = texture(behind, p / vec2(1707., 1025.)); }`;

export async function forest(gl, light, size = 1920) {
  if (!gl.getExtension('EXT_color_buffer_float')) return null;
  const file = get('wind.bin.gz').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), pictures = Promise.all([picture('clouds.avif'), picture('clouds-form.avif'), soft('day'), soft('night')]);

  // ── the file ── the same order as in pack.py
  const raw = await file; let o = 0; const take = (A, n) => { const v = new A(raw, o, n); o += v.byteLength; return v; };
  const [T, L, B, E, N, S] = take(Int32Array, 6), trees = take(Float32Array, T * 4), wood = n => { const p = take(Int16Array, n * 3), on = take(Int16Array, n), d = take(Int16Array, n * 3), l = take(Int16Array, n); return i => [p[i] * METRE, p[n + i] * METRE, p[2 * n + i] * METRE, on[i], d[i] / 32767, d[n + i] / 32767, d[2 * n + i] / 32767, l[i] * METRE]; };
  const limb = wood(L), branch = wood(B), limbs = new Float32Array(L * 8); for (let i = 0; i < L; i++) limbs.set(limb(i), i * 8);
  const air = wind(trees, limbs), tex = (w, h, inside, format, type, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, inside, w, h); if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const rows = n => Math.ceil(n / 1024), floats = (n, f) => { const a = new Float32Array(rows(n) * 4096); f(a); return tex(1024, rows(n), gl.RGBA32F, gl.RGBA, gl.FLOAT, a); };
  const skeleton = floats((T + L + B) * 2, a => {
    for (let i = 0; i < T; i++) a.set(trees.subarray(i * 4, i * 4 + 4), i * 8);
    for (let i = 0; i < L + B; i++) { const w = i < L ? limb(i) : branch(i - L), k = i < L ? air.stiff(trees[w[3] * 4 + 3], w[7]) : BRANCH; a.set([w[0], w[1], w[2], w[3], w[4] * k, w[5] * k, w[6] * k, 1 / w[7]], (T + i) * 8); }
  });
  const on = take(Int16Array, E), foot = take(Int16Array, E * 3), high = take(Int16Array, E), tilt = take(Int16Array, E * 2), mid = take(Int16Array, E * 2), of = take(Uint16Array, N), xy = take(Int16Array, N * 2), star = take(Int16Array, S * 2), blues = take(Uint16Array, 48 * 29 * 3), wh = take(Uint8Array, N * 2), kind = take(Uint8Array, E), mag = take(Uint8Array, S), hue = take(Uint8Array, S); let j = 0;
  const parts = floats(E * 3, a => { for (let i = 0; i < E; i++) { j += on[i]; a.set([foot[i] * METRE, foot[E + i] * METRE, foot[2 * E + i] * METRE, OWN[kind[i]], j, high[i] * METRE, tilt[i] * TILT, tilt[E + i] * TILT, mid[i] / 8, mid[E + i] / 8, kind[i], 0], i * 12); } });

  // where every tile lies on the sheet: on shelves, the highest ones first. The same way as shelves() in sheet.py
  const WIDE = 4096 / 3 | 0, order = Array.from({ length: N }, (_, i) => i).sort((a, b) => wh[N + b] - wh[N + a] || wh[b] - wh[a] || a - b), lies = new Uint16Array(N * 2); let x = 0, y = 0, row = 0;
  for (const i of order) { const w = wh[i] + 1, h = wh[N + i] + 1; if (x + w > WIDE) { x = 0; y += row; row = 0; } lies[i * 2] = x; lies[i * 2 + 1] = y; x += w; row = Math.max(row, h); }
  // Graphics cards of tablets cannot keep it squeezed (small): they get the smaller sheet. Where even that one is too large (old tablets, browsers that hide what they can do), the forest stays still
  const HIGH = y + row, small = gl.getExtension('WEBGL_compressed_texture_s3tc'), most = gl.getParameter(gl.MAX_TEXTURE_SIZE), fits = s => Math.ceil(HIGH * s / 960) + 4 <= most; if (!small || !fits(size)) size = 1920; if (!fits(size)) return null;
  const unit = size / 960, four = v => Math.ceil(v / 4) * 4, sheetW = four(WIDE * unit), sheetH = four(HIGH * unit), PARTS = 4, PART = four(HIGH / PARTS) * unit;          // the sheet comes in four parts (pack.py)

  // four corners for every tile: where it is in the still picture, where it lies on the sheet, which element it belongs to
  const corners = new ArrayBuffer(N * 48), c16 = new Int16Array(corners), c32 = new Uint32Array(corners), index = new Uint32Array(N * 6);
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) { const v = i * 4 + k, a = (k & 1) * wh[i], b = (k >> 1) * wh[N + i]; c16[v * 6] = xy[i] + a; c16[v * 6 + 1] = xy[N + i] + b; c16[v * 6 + 2] = lies[i * 2] + a; c16[v * 6 + 3] = lies[i * 2 + 1] + b; c32[v * 3 + 2] = of[i]; }
    index.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
  }
  const all = gl.createVertexArray(); gl.bindVertexArray(all); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  [[0, 2, gl.SHORT, 0], [1, 2, gl.UNSIGNED_SHORT, 4], [2, 1, gl.UNSIGNED_INT, 8]].forEach(([n, k, type, at]) => { gl.enableVertexAttribArray(n); gl.vertexAttribIPointer(n, k, type, 12, at); }); gl.bindVertexArray(null); const none = gl.createVertexArray();

  const parallel = gl.getExtension('KHR_parallel_shader_compile');          // the programs are translated in the background
  const program = (v, f) => {
    const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, t]) => { const s = gl.createShader(k); gl.shaderSource(s, t); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p);
    return async () => { while (parallel && !gl.isContextLost() && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await rest(); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(s.map(q => gl.getShaderInfoLog(q)).join('\n') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  };
  const made = [program(TILE, SHOW), program(FULL, JOIN), program(FULL, SQUEEZE), program(PLACE, DAY), program(PLACE, NIGHT), program(STAR, GLOW), program(PLACE, BEHIND)]; const [tile, join, squeeze, day, night, glow, deep] = await Promise.all(made.map(f => f()));
  const use = (p, textures) => { gl.useProgram(p.p); Object.entries(textures).forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n], i); }); };

  // ── the sheets ── they are sent to the graphics card in stripes, the next one when it is done with the last one (signal), so that the page never stands still
  const sheets = {}, coming = {}, behind = {}; let cloud, form, blue, veil;
  const smooth = (t, wrap) => { for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); if (wrap) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); return t; };
  async function more([c, f, d, n]) {
    const p = Object.assign(document.createElement('canvas'), { width: 1800, height: 320 }).getContext('2d', { willReadFrequently: true }); p.drawImage(f, 0, 0, 1800, 600); veil = p.getImageData(0, 0, 1800, 320).data.filter((_, i) => i % 4 === 0);          // (the lower half of the band never comes near the moon)
    cloud = smooth(await send(c, gl.RGB8, gl.RGB), true); form = smooth(await send(f, gl.R8, gl.RED), true); for (const [k, v] of [['day', d], ['night', n]]) behind[k] = smooth(await send(v, gl.RGBA8, gl.RGBA));
    const b = new Float32Array(48 * 29 * 4); for (let i = 0; i < 48 * 29; i++) b.set([blues[i * 3] / 65535, blues[i * 3 + 1] / 65535, blues[i * 3 + 2] / 65535, 1], i * 4); blue = smooth(tex(48, 29, gl.RGBA16F, gl.RGBA, gl.FLOAT, b));
  }
  const sparks = gl.createVertexArray(); { const a = new Float32Array(S * 24); for (let i = 0; i < S; i++) for (let k = 0; k < 6; k++) a.set([star[i] / 16, star[S + i] / 16, 10 ** (-.32 * (mag[i] / 25 - 4)), hue[i] / 255], (i * 6 + k) * 4); gl.bindVertexArray(sparks); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
  async function send(im, inside, format) {
    const t = tex(im.width, im.height, inside), H = 300, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    for (let y = 0; y < im.height; y += H) {          // (never cut the stripe out with createImageBitmap: Firefox then sends the wrong rows)
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, im.width, Math.min(H, im.height - y), format, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); await signal();
    }
    im.close(); return t;
  }
  const DXT5 = 0x83F3, signal = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await rest(); while (!gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED); gl.deleteSync(f); };
  // the whole sheet for one light, part by part: unpacked, sent to the graphics card, squeezed there, and put into its place
  async function sheet(to) {
    const files = Array.from({ length: PARTS }, (_, i) => [load(`wind-${size}-${to}-${i}.avif`), load(`wind-${size}-form-${i}.avif`)]); files.flat().forEach(f => f.catch(() => 0));
    const all = smooth(tex(sheetW, sheetH, small ? DXT5 : gl.RGBA8)), f = gl.createFramebuffer(), p = small ? squeeze : join;
    for (let i = 0; i < PARTS; i++) {
      const [c, a] = await Promise.all((await Promise.all(files[i])).map(b => open(b))), h = Math.min(PART, sheetH - i * PART), W = sheetW / 4, H = h / 4; if (c.width !== WIDE * unit || c.height !== Math.min(PART, HIGH * unit - i * PART)) throw Error(`part ${i} is ${c.width} x ${c.height}`);
      const colours = await send(c, gl.RGB8, gl.RGB), form = await send(a, gl.R8, gl.RED), into = small ? tex(W, H, gl.RGBA32UI) : all; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
      if (small) gl.viewport(0, 0, W, H); else gl.viewport(0, i * PART, sheetW, h); gl.disable(gl.BLEND); gl.bindVertexArray(none); use(p, { colours, form }); gl.uniform1f(p.u.dark, +(to === 'night')); gl.uniform2fv(p.u.crisp, CRISP); gl.uniform2i(p.u.from, 0, small ? 0 : i * PART); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (small) {
        const box = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 16, gl.STREAM_COPY); gl.readPixels(0, 0, W, H, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); await signal();
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, box); gl.bindTexture(gl.TEXTURE_2D, all); gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, i * PART, sheetW, h, DXT5, W * H * 16, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.deleteBuffer(box); gl.deleteTexture(into);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(colours); gl.deleteTexture(form); await rest();
    }
    gl.deleteFramebuffer(f); if (!gl.isContextLost() && gl.getError()) { gl.deleteTexture(all); throw Error('the graphics card has no room for the forest'); } return all;
  }
  const first = sheet(light); await more(await pictures); sheets[light] = await first;

  const blow = tex(1024, rows(T + L), gl.RGBA32F), still = air.state.slice(), calm = new Float32Array(rows(T + L) * 4096);
  const me = {
    trees: T, tiles: N, air, light, shake: [1, 1, 1, 1], drift: CLOUDS,
    // the colours for the other light
    ready: to => sheets[to] ? Promise.resolve() : coming[to] ||= sheet(to).then(t => { sheets[to] = t; }).finally(() => { delete coming[to]; }),
    step(dt) { air.step(dt); me.drift -= dt * SPEED; if (me.drift < 0) me.drift += 3600; },
    // the clouds in front of a square of the still picture (its middle and side in px), as n x n px: how solid they are. The same slow change of shape as in DAY
    clouds(x, y, side, n) {
      const t = air.time, im = new ImageData(n, n), line = from => Float64Array.from({ length: n }, (_, i) => from + ((i + .5) / n - .5) * side), X = line(x + me.drift), Y = line(y + 87.5);
      const sway = (v, a, b, c, d) => 5 * (Math.sin(v * a + c * t) - Math.sin(v * a)) + 2.5 * (Math.sin(v * b + 2 + d * t) - Math.sin(v * b + 2)), dx = Y.map(v => sway(v, .021, .057, .031, -.05)), dy = X.map(v => sway(v, .017, .049, -.027, .043));
      for (let j = 0, k = 3; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
        const u = (X[i] + dx[j]) / 2 - .5, v = Math.min(318.9, Math.max(0, (Y[j] + dy[i]) / 2 - .5)), a = Math.floor(u), b = Math.floor(v), f = u - a, l = b * 1800 + (a % 1800 + 1800) % 1800, r = b * 1800 + ((a + 1) % 1800 + 1800) % 1800;
        const top = veil[l] * (1 - f) + veil[r] * f, low = veil[l + 1800] * (1 - f) + veil[r + 1800] * f, s = top + (low - top) * (v - b); im.data[k] = s * s / 255;
      }
      return im;
    },
    // map: [a, b, c, d, x, y], from px of the still picture to the canvas (-1 to 1)
    draw(map) {
      const [a, b, c, d, x, y] = map, k = 1 / (a * d - b * c), place = p => { gl.uniform4f(p.u.back, d * k, -b * k, -c * k, a * k); gl.uniform2f(p.u.back2, x, y); }, isDay = me.light === 'day';
      gl.bindVertexArray(none); if (isDay) { use(day, { blue, cloud, form }); gl.uniform1f(day.u.drift, me.drift); gl.uniform1f(day.u.time, air.time); place(day); } else { use(night, {}); place(night); } gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
      if (!isDay) { gl.useProgram(glow.p); gl.uniform4f(glow.u.turn, a, b, c, d); gl.uniform4f(glow.u.view, x, y, 0, 0); gl.uniform1f(glow.u.time, air.time % 3600); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.bindVertexArray(sparks); gl.drawArrays(gl.TRIANGLES, 0, S * 6); gl.bindVertexArray(none); }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(deep, { behind: behind[me.light] }); place(deep); gl.drawArrays(gl.TRIANGLES, 0, 3);
      calm.set(air.state); gl.bindTexture(gl.TEXTURE_2D, blow); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, rows(T + L), gl.RGBA, gl.FLOAT, calm);
      gl.bindVertexArray(all); use(tile, { skeleton, blow, parts, sheet: sheets[me.light] }); const u = tile.u, h = air.heading(); gl.uniform1f(u.time, air.time % 3600); gl.uniform2f(u.heading, h[0], h[1]); gl.uniform2i(u.count, T, T + L); gl.uniform4fv(u.shake, me.shake); gl.uniform4f(u.turn, map[0], map[1], map[2], map[3]); gl.uniform4f(u.view, map[4], map[5], 0, 0); gl.uniform3f(u.fine, sheetW, sheetH, unit); gl.uniform1f(u.dark, +!isDay);
      gl.drawElements(gl.TRIANGLES, N * 6, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND);
    },
  };
  return me;
}
