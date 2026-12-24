/* gl.js: the plumbing under the 3D library. WebGL 2, no other libraries.
   vectors and matrices, loading of shapes (.bin) and pictures (.webp), programs, render targets */

/* ── VECTORS, QUATERNIONS, MATRICES (column by column, as WebGL wants them) ── */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => mul(a, 1 / (len(a) || 1));
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const qAxis = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qNorm = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); };
/** position + rotation + size -> matrix */
export function place(p, q, s = 1) {
  const [x, y, z, w] = q;
  return new Float32Array([
    s * (1 - 2 * (y * y + z * z)), s * 2 * (x * y + z * w), s * 2 * (x * z - y * w), 0,
    s * 2 * (x * y - z * w), s * (1 - 2 * (x * x + z * z)), s * 2 * (y * z + x * w), 0,
    s * 2 * (x * z + y * w), s * 2 * (y * z - x * w), s * (1 - 2 * (x * x + y * y)), 0,
    p[0], p[1], p[2], 1]);
}
export function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/** back into the space of a placed object (rotation + one size + position) */
export const unapply = (m, p, isDir) => {
  const s2 = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], d = isDir ? p : [p[0] - m[12], p[1] - m[13], p[2] - m[14]];
  return [(m[0] * d[0] + m[1] * d[1] + m[2] * d[2]) / s2, (m[4] * d[0] + m[5] * d[1] + m[6] * d[2]) / s2, (m[8] * d[0] + m[9] * d[1] + m[10] * d[2]) / s2];
};

/* ── FILES ── */
const VERSION = new URL(import.meta.url).search;             // the ?v= of this file goes along to everything it loads
const HOME = new URL('.', import.meta.url).href;
export const address = name => HOME + name + VERSION;

async function get(name) {
  for (let i = 0; ; i++) {                                     // a shaky connection gets two more chances
    try { const r = await fetch(address(name), { priority: 'low' }); if (r.ok) return r; if (r.status < 500) i = 9; throw new Error(name + ': ' + r.status); }
    catch (e) { if (i >= 2) throw e; await new Promise(f => setTimeout(f, 500 * (i + 1) ** 2)); }
  }
}
/** shapes: see library_source/room3d/pack.py */
export async function loadBin(name) {
  const r = await get(name + '.bin');
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const T = { uint8: Uint8Array, uint16: Uint16Array, float32: Float32Array };
  const arrays = {};
  for (const [k, h] of Object.entries(head.arrays)) {
    const size = h.shape.reduce((a, b) => a * b, 1), raw = new T[h.type](buf, base + h.at, size);
    if (!h.z) { arrays[k] = raw; continue; }
    // differences, low and high bytes apart -> whole numbers
    const m = h.n * h.c, planes = h.shape[0], out = new Int32Array(m);
    for (let c = 0; c < h.c; c++) {
      let v = 0;
      for (let i = 0; i < h.n; i++) {
        const j = c * h.n + i;
        let z = raw[j] | raw[m + j] << 8;
        if (planes > 2) z |= raw[2 * m + j] << 16;
        v += z & 1 ? -(z + 1 >> 1) : z >> 1;
        out[i * h.c + c] = v;
      }
    }
    if (h.max) {                                              // back to metres
      const f = new Float32Array(m), lo = h.lo || (h.r && h.r[0]) || [0, 0, 0], ext = h.ext || (h.r && h.r[1]) || [1, 1, 1];
      for (let i = 0; i < m; i++) f[i] = lo[i % h.c] + out[i] / h.max * ext[i % h.c];
      arrays[k] = f;
    } else arrays[k] = out;
  }
  return { meta: head.meta, a: arrays, head: head.arrays };
}
async function bitmap(name) {
  const b = await (await get(name + '.webp')).blob();
  try { return await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
  catch (e) { return createImageBitmap(b); }
}

/* ── THE CONTEXT ── */
export function start(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), parallel = gl.getExtension('KHR_parallel_shader_compile');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const G = { gl };

  /* programs: handed out at once and compiled in ready(). Where the browser can, all of them side by side; otherwise one after the other,
     each followed by a marker (fence): once that is through, the program is done, and until then the page does not stand still */
  const programs = [], pause = ms => new Promise(r => setTimeout(r, ms));
  G.program = (vs, fs) => {
    const p = gl.createProgram(), P = { p, u: {}, S: [] };
    P.compile = () => {
      P.S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
      ['aP', 'aN', 'aUV', 'aUV2', 'aLM', 'aM'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
    };
    if (parallel) P.compile();
    programs.push(P);
    return P;
  };
  G.ready = async () => {
    for (const P of programs) {
      if (parallel) while (!gl.getProgramParameter(P.p, parallel.COMPLETION_STATUS_KHR)) { if (gl.isContextLost()) throw new Error('context lost'); await pause(12); }
      else { P.compile(); const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 4000 && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED; i++) await pause(12); gl.deleteSync(mark); }
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error(P.S.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(P.p));
      const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), k = a.name.replace(/\[0\]$/, ''); P.u[k] = { l: gl.getUniformLocation(P.p, a.name), t: a.type, n: a.size }; }
      if (!parallel) await pause(0);
    }
  };
  /* set uniforms by name; names a program does not know are skipped */
  G.set = (P, values) => {
    for (const k in values) {
      const u = P.u[k], v = values[k];
      if (!u) continue;
      switch (u.t) {
        case gl.FLOAT: u.n > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break;
        default: gl.uniform1i(u.l, v);                        // whole numbers and textures
      }
    }
  };

  /* shapes. attributes: 0 position, 1 normal, 2 uv, 3 second uv, 4 light map uv, 5 material */
  G.mesh = (attributes, index) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    attributes.forEach((a, i) => {
      if (!a) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a.data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a.n, gl.FLOAT, false, 0, 0);
    });
    const big = index.reduce((a, b) => Math.max(a, b), 0) > 65535, I = big ? new Uint32Array(index) : new Uint16Array(index);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const type = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, b = big ? 4 : 2;
    return { vao, n: I.length, draw(first = 0, count = I.length) { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, count, type, first * b); } };
  };
  G.fromBin = (bin, name, uvs = [], mat = null) => {
    const A = bin.a, f = (k, n) => A[k] && { data: A[k] instanceof Float32Array ? A[k] : new Float32Array(A[k]), n };
    return G.mesh([f(name + '.p', 3), f(name + '.n', 3), uvs[0] != null && f(`${name}.u${uvs[0]}`, 2), uvs[1] != null && f(`${name}.u${uvs[1]}`, 2), uvs[2] != null && f(`${name}.u${uvs[2]}`, 2), mat && f(name + '.m', mat)], A[name + '.i']);
  };

  /* textures */
  const quality = (t, wrap, mip) => {
    gl.texParameteri(t, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(t, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) { gl.generateMipmap(t); if (aniso) gl.texParameterf(t, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
  };
  G.picture = async (name, { repeat = false, mip = true, srgb = false } = {}) => {
    const im = await bitmap(name), t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close();
    quality(gl.TEXTURE_2D, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE, mip);
    return t;
  };
  /* Some files hold several small pictures next to each other. The graphics card copies them apart, because browsers do not agree
     about how to cut up a bitmap. want(i) says for piece i: where it goes, its corner and size, and which channels it fills */
  let copier = null;
  G.useCopier = P => { copier = P; };
  async function apart(name, grey, count, want, make) {
    const im = await bitmap(name), all = gl.createTexture(), fb = gl.createFramebuffer(), t = make(im.width, im.height), saved = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, all); gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGBA8, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, im); im.close();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.useProgram(copier.p); gl.bindVertexArray(null);
    for (let i = 0; i < count; i++) { const { attach, x, y, w, h, mask = [true, true, true, true] } = want(i, t); attach(); gl.viewport(0, 0, w, h); G.set(copier, { uT: 0, uAt: [x, y], uGrey: grey ? 1 : 0 }); gl.colorMask(...mask); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, saved); gl.deleteFramebuffer(fb); gl.deleteTexture(all);
    return t;
  }
  /* n grey pictures, up to four in a row -> the channels of one texture; more than four -> several textures */
  G.stack = async (name, n, { repeat = false } = {}) => {
    let w, h; const cols = Math.min(n, 4), more = [];
    const t = await apart(name, true, n, (i, t) => ({ attach: () => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, more[i >> 2], 0), x: i % cols * w, y: (i / cols | 0) * h, w, h, mask: [i % 4 === 0, i % 4 === 1, i % 4 === 2, i % 4 === 3 || i % 4 === 0] }),
      (W, H) => { w = W / cols; h = H / Math.ceil(n / cols); for (let i = 0; i < n; i += 4) { const t = gl.createTexture(); more.push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h); } return more[0]; });
    for (const q of more) { gl.bindTexture(gl.TEXTURE_2D, q); quality(gl.TEXTURE_2D, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE, true); }
    return n > 4 ? more : t;
  };
  /* the same, but each one a layer of its own */
  G.layers = async (name, n, w) => {
    let h, cols;
    const t = await apart(name, true, n, (i, t) => ({ attach: () => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i), x: i % cols * w, y: (i / cols | 0) * h, w, h }),
      (W, H) => { cols = W / w; h = H / Math.ceil(n / cols); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, w, h, n); return t; });
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); quality(gl.TEXTURE_2D_ARRAY, gl.CLAMP_TO_EDGE, false);
    return { t, w, h };
  };
  /* the six sides of a cube next to each other, rougher copies below */
  G.mirror = async name => {
    let N;
    const t = await apart(name, false, 36, (i, t) => { const l = i / 6 | 0, f = i % 6, n = N >> l; return { attach: () => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, t, l), x: f * n, y: 2 * N - 2 * n, w: n, h: n }; },
      W => { N = W / 6; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 6, gl.RGBA8, N, N); return t; });
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  G.volume = (w, h, d, data, half) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texImage3D(gl.TEXTURE_3D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, d, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, data);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  G.fromCanvas = c => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); quality(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, true); return t; };
  G.plain = (r, g, b, target = gl.TEXTURE_2D) => {
    const t = gl.createTexture(), px = new Uint8Array([r, g, b, 255]); gl.bindTexture(target, t);
    if (target === gl.TEXTURE_CUBE_MAP) for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    else gl.texImage2D(target, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  /* a texture to draw into */
  G.target = (w, h, mip = false) => {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  };
  G.smoothTarget = (w, h, samples) => {                       // with soft edges, resolved into a normal one afterwards
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), n = Math.min(samples, ...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES).slice(0, 1));
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no smooth target');
    return { f, w, h, free() { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); } };
  };
  G.shadowMap = (n, fine = true) => {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fine ? gl.DEPTH_COMPONENT24 : gl.DEPTH_COMPONENT16, n, n);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    return { t, f, n };
  };
  return G;
}
