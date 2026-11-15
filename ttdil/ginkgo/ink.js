/*
 * ink.js: the drawing core of the ginkgo branch on "Things to do in life".
 *
 * Ported to JavaScript and the HTML canvas from florilegium
 * (https://github.com/kevinraymond/florilegium), florilegium-ink.lua and the
 * path helpers of florilegium-native.lua: the random generator, 1-D noise, the
 * single-hue ink ramp built in OKLCH, the transform stack, smooth paths, ribbons,
 * tapers, blades and blobs, and fill/stroke with opacity and the multiply blend.
 *
 * Copyright (c) 2026 Kevin Raymond
 *
 * MIT License
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Credits, as florilegium gives them:
 *   mulberry32: Tommy Ettinger, 2017, public domain.
 *   Oklab (and OKLCH, its polar form) and the matrices below: Björn Ottosson,
 *   "A perceptual color space for image processing", 2020, public domain.
 *
 * Differences from the Lua: no TikZ/pgf parity (draws are mulberry32 in doubles,
 * nothing is rounded to sp); a ramp is an object rather than module state, so
 * several inks (petals, lip, stem) can live side by side; a ramp may be lifted
 * and lightened (a gold leaf on a blue page); output goes to a CanvasRenderingContext2D, or
 * to SVG path data for the stem, instead of PDF operators.
 */

const RAD = Math.PI / 180;
export const CM = 72 / 2.54;                 // bp per cm

// ---------------------------------------------------------------- random
// mulberry32 (Tommy Ettinger, 2017, public domain): small, fast, identical on
// every platform (Math.random is not, and cannot be seeded)
export function rng(seed) {
  let s = Math.floor(seed) >>> 0;
  const r = {
    u() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range: (a, b) => a + (b - a) * r.u(),
    sym: (a) => a * (2 * r.u() - 1),
    int: (a, b) => a + Math.floor((b - a + 1) * r.u()),
    chance: (p) => r.u() < p,
    pick: (t) => t[Math.floor(t.length * r.u())],
    normal() {
      const u1 = Math.max(r.u(), 1e-12);
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * r.u());
    },
    fork: () => rng(Math.floor(r.u() * 4294967295)),     // an independent stream
    save: () => s,                                       // replay a draw
    load(v) { s = v; },
  };
  return r;
}

// ---------------------------------------------------------------- noise
// 1-D gradient noise with a seeded gradient table, smooth, roughly in [-1,1]
export function noise1(r) {
  const g = new Float64Array(256);
  for (let i = 0; i < 256; i++) g[i] = r.sym(1);
  return (x) => {
    const i = Math.floor(x), f = x - i;
    const a = g[i & 255] * f, b = g[(i + 1) & 255] * (f - 1);
    const u = f * f * (3 - 2 * f);
    return 2 * (a + (b - a) * u);
  };
}

// fractal sum of 1-D noise: `oct` octaves, each double frequency, half amplitude
export function fbm1(r, oct) {
  const ns = [];
  for (let k = 1; k <= oct; k++) ns.push(noise1(r));
  return (x) => {
    let v = 0, a = 1, f = 1;
    for (let k = 1; k <= oct; k++) { v += a * ns[k - 1](x * f + 17 * k); a *= 0.5; f *= 2; }
    return v;
  };
}

// ---------------------------------------------------------------- color
const srgbDec = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const srgbEnc = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// OKLCH is Oklab in polar form (Björn Ottosson, 2020, public domain)
export function rgbToOklch(r, g, b) {
  r = srgbDec(r); g = srgbDec(g); b = srgbDec(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const C = Math.sqrt(A * A + B * B);
  if (C < 1e-4) return [L, C, 0];            // a gray has no hue
  return [L, C, Math.atan2(B, A) / RAD];
}

// OKLCH -> sRGB; null when out of gamut
export function oklchToRgb(L, C, h) {
  const A = C * Math.cos(h * RAD), B = C * Math.sin(h * RAD);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  if (r < -1e-4 || g < -1e-4 || b < -1e-4 || r > 1.0001 || g > 1.0001 || b > 1.0001) return null;
  const c = (x) => srgbEnc(Math.min(1, Math.max(0, x)));
  return [c(r), c(g), c(b)];
}

// largest in-gamut chroma at or below C
export function oklchClamped(L, C, h) {
  const rgb = oklchToRgb(L, C, h);
  if (rgb) return rgb;
  let lo = 0, hi = C;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (oklchToRgb(L, mid, h)) lo = mid; else hi = mid; }
  return oklchToRgb(L, lo, h);
}

// the ramp: lightness and chroma per stop; chroma scales with the chroma of the
// ink, the hue follows the ink and drifts slightly violet in the darks and cyan
// in the lights, as ultramarine does when it is thinned with water
const STOPS = [   // t, L, C, hue drift
  [0.00, 0.25, 0.105, 6],
  [0.18, 0.35, 0.150, 3],
  [0.38, 0.47, 0.175, 0],
  [0.58, 0.60, 0.145, -3],
  [0.80, 0.77, 0.080, -6],
  [1.00, 0.92, 0.030, -8],
];
const REF_C = 0.175;                         // the chroma of the default ink at the cobalt stop
const chromaOf = (C) => (C < 1e-4 ? 0 : Math.max(0.15, Math.min(1.3, C / REF_C)));

export function hexRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}
export const css = (c) =>
  `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
export const towardWhite = (c, v) => [c[0] + (1 - c[0]) * v, c[1] + (1 - c[1]) * v, c[2] + (1 - c[2]) * v];
export const WHITE = [1, 1, 1];

// A tone ramp at the hue of `ink` (a hex string or [r,g,b] in 0..1): tone(0) is the
// darkest, tone(1) the palest. opts.lift moves every tone toward the pale end
// (florilegium's ghost lift, t -> t + (1-t) lift); opts.chroma scales the chroma.
// Added here: opts.L = [lo, hi] maps the stops' lightness (0.25 to 0.92) onto lo
// to hi, keeping their chroma, for a ramp lighter than ink can be: a white flower,
// or a yellow, which is only yellow when it is light.
const L0 = STOPS[0][1], L1 = STOPS[STOPS.length - 1][1];
export class Ramp {
  constructor(ink, opts = {}) {
    const [r, g, b] = typeof ink === 'string' ? hexRgb(ink) : ink;
    const [, C, h] = rgbToOklch(r, g, b);
    this.hue = h;
    this.chromaK = chromaOf(C) * (opts.chroma ?? 1);
    this.lift = opts.lift || 0;
    const [lo, hi] = opts.L || [L0, L1];
    this.ramp = [];
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      let k = 0;
      while (STOPS[k + 1][0] < t) k++;
      const a = STOPS[k], bb = STOPS[k + 1];
      const u = (t - a[0]) / (bb[0] - a[0]);
      const L = a[1] + (bb[1] - a[1]) * u;
      const Cc = (a[2] + (bb[2] - a[2]) * u) * this.chromaK;
      const hh = this.hue + a[3] + (bb[3] - a[3]) * u;
      this.ramp.push(oklchClamped(lo + (L - L0) / (L1 - L0) * (hi - lo), Cc, hh));
    }
  }
  // a point on the ramp, lift applied
  tone(t) {
    t = t + (1 - t) * this.lift;
    return this.ramp[Math.max(0, Math.min(100, Math.floor(t * 100 + 0.5)))];
  }
}

// an accent color toward white (k > 0) or black (k < 0)
export function accent(c, k = 0) {
  if (k >= 0) return towardWhite(c, k);
  return [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)];
}

// ---------------------------------------------------------------- geometry
// polyline helpers: points are [x, y]

// left normals of a polyline by central differences
export function normals(pts) {
  const n = pts.length, out = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    let L = Math.sqrt(dx * dx + dy * dy);
    if (L < 1e-9) L = 1;
    out[i] = [-dy / L, dx / L];
  }
  return out;
}

export function arclen(pts) {
  const s = [0];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    s.push(acc);
  }
  return [s, acc];
}

// a ribbon along a centerline: width(u) the full width at fraction u of the length.
// Returns the closed outline (left side forward, right side back).
export function ribbon(pts, width) {
  const nrm = normals(pts);
  const [s, L] = arclen(pts);
  const left = [], right = [];
  pts.forEach((p, i) => {
    const w = width(L > 0 ? s[i] / L : 0) / 2;
    left.push([p[0] + nrm[i][0] * w, p[1] + nrm[i][1] * w]);
    right.push([p[0] - nrm[i][0] * w, p[1] - nrm[i][1] * w]);
  });
  for (let i = right.length - 1; i >= 0; i--) left.push(right[i]);
  return left;
}

// Catmull-Rom samples through control points, `per` per segment
export function catmull(pts, per) {
  const out = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const c = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 +
        (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([c(0), c(1)]);
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}

// sample a curve function f(v) -> [x, y] at n+1 points
export function sample(f, n, v0 = 0, v1 = 1) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(f(v0 + (v1 - v0) * i / n));
  return out;
}

// a cubic Bézier evaluator, returning a function of v
export function bezier3(x0, y0, x1, y1, x2, y2, x3, y3) {
  return (v) => {
    const u = 1 - v;
    const a = u * u * u, b = 3 * u * u * v, c = 3 * u * v * v, d = v * v * v;
    return [a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3];
  };
}

// a blade around a spine (points): w(i, v) the half-width at point i; the outline
// goes up the left side and down the right, the tip and the base once each
export function blade(spine, w) {
  const nr = normals(spine), n = spine.length - 1;
  const left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const h = w(i, i / n), p = spine[i], q = nr[i];
    left.push([p[0] + q[0] * h, p[1] + q[1] * h]);
    right.push([p[0] - q[0] * h, p[1] - q[1] * h]);
  }
  for (let i = n - 1; i >= 1; i--) left.push(right[i]);
  return [left, nr];
}

// the closed outline of a band along the points, up one side and back down the
// other: halfw(s, acc) its half-width at distance s along them, acc their length.
// With `side` the band runs from the centerline to one side only (+1 left, -1 right)
export function ribbonpts(pts, halfw, side = 0) {
  const nr = normals(pts), n = pts.length;
  const s = [0];
  let acc = 0;
  for (let i = 1; i < n; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(acc); }
  if (acc === 0) acc = 1;
  const out = new Array(2 * n);
  for (let i = 0; i < n; i++) {
    const h = halfw(s[i], acc), p = pts[i], q = nr[i];
    const a = side < 0 ? 0 : h, b = side > 0 ? 0 : h;
    out[i] = [p[0] + q[0] * a, p[1] + q[1] * a];
    out[2 * n - 1 - i] = [p[0] - q[0] * b, p[1] - q[1] * b];
  }
  return out;
}

// an irregular blob: n points on an ellipse rx by ry whose radius wobbles by
// `rough`, turned at random (florilegium's \flo@vblob)
export function blob(r, x, y, rx, ry, rough, n = 9) {
  const ph = r.range(0, 360), ph2 = r.range(0, 360), rot = r.range(0, 360);
  const cr = Math.cos(rot * RAD), sr = Math.sin(rot * RAD);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = 360 * i / n;
    const s = r.sym(1);
    const k = 1 + rough * (0.6 * Math.sin((2 * a + ph) * RAD) + 0.4 * Math.sin((3 * a + ph2) * RAD)) + rough * 0.5 * s;
    const px = rx * k * Math.cos(a * RAD), py = ry * k * Math.sin(a * RAD);
    out.push([x + px * cr - py * sr, y + px * sr + py * cr]);
  }
  return out;
}

// the Béziers of a smooth curve through the points (Catmull-Rom), as a list of
// [c1x, c1y, c2x, c2y, x, y]; closed curves return to the first point
function smoothSegments(pts, closed, tension) {
  const n = pts.length, k = tension / 6, segs = [];
  const at = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    segs.push([p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
      p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]]);
  }
  return segs;
}

// the same smooth curve as SVG path data (coordinates rounded to `dp` decimals)
export function smoothD(pts, closed = true, tension = 1, dp = 1) {
  if (pts.length < 2) return '';
  const f = (v) => +v.toFixed(dp);
  if (pts.length < 3) {
    return `M${f(pts[0][0])} ${f(pts[0][1])}` + pts.slice(1).map((p) => `L${f(p[0])} ${f(p[1])}`).join('') + (closed ? 'Z' : '');
  }
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (const s of smoothSegments(pts, closed, tension)) d += `C${f(s[0])} ${f(s[1])} ${f(s[2])} ${f(s[3])} ${f(s[4])} ${f(s[5])}`;
  return closed ? d + 'Z' : d;
}

// ---------------------------------------------------------------- the pen
// florilegium's drawing calls on a canvas. Paths accumulate (several subpaths can
// share one fill) until fill, stroke, clip or discard. push/pop is the transform
// stack (canvas save/restore), clip/unclip a save + clip and its restore; the two
// nest. Stroke widths are absolute, in bp, as in florilegium: `bp` is the device
// pixels in a bp. rotate takes degrees; with a y-up transform at the root (one
// flip), florilegium's angles carry over unchanged.
export class Pen {
  constructor(ctx, bp = 1) {
    this.ctx = ctx;
    this.bp = bp;
    this.open = false;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }
  begin() { if (!this.open) { this.ctx.beginPath(); this.open = true; } }
  push() { this.ctx.save(); }
  pop() { this.ctx.restore(); }
  translate(x, y) { this.ctx.translate(x, y); }
  rotate(deg) { this.ctx.rotate(deg * RAD); }
  scale(sx, sy = sx) { this.ctx.scale(sx, sy); }
  // the size of one local unit, in device pixels (for levels of detail)
  unit() { const m = this.ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }

  moveto(x, y) { this.begin(); this.ctx.moveTo(x, y); }
  lineto(x, y) { this.ctx.lineTo(x, y); }
  curveto(x1, y1, x2, y2, x3, y3) { this.ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3); }
  close() { this.ctx.closePath(); }
  poly(pts, closed) {
    this.moveto(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) this.ctx.lineTo(pts[i][0], pts[i][1]);
    if (closed) this.ctx.closePath();
  }
  // a smooth curve through the points (Catmull-Rom as Béziers)
  smooth(pts, closed, tension = 1) {
    if (pts.length < 3) { this.poly(pts, closed); return; }
    this.moveto(pts[0][0], pts[0][1]);
    for (const s of smoothSegments(pts, closed, tension)) this.ctx.bezierCurveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
    if (closed) this.ctx.closePath();
  }
  circle(x, y, r) { this.moveto(x + r, y); this.ctx.arc(x, y, r, 0, 2 * Math.PI); this.ctx.closePath(); }
  // a closed tapered stroke along one cubic, widths wa at its start and wb at its end
  // (florilegium-native's \flo@vtaper)
  taper(x0, y0, x1, y1, x2, y2, x3, y3, wa, wb) {
    const nrm = (dx, dy) => { const l = Math.sqrt(dx * dx + dy * dy); return l < 1e-9 ? [0, 0] : [-dy / l, dx / l]; };
    const [ax, ay] = nrm(x1 - x0, y1 - y0), [bx, by] = nrm(x2 - x0, y2 - y0);
    const [cx, cy] = nrm(x3 - x1, y3 - y1), [dx, dy] = nrm(x3 - x2, y3 - y2);
    const ha = wa / 2, hb = (2 * wa + wb) / 6, hc = (wa + 2 * wb) / 6, hd = wb / 2;
    this.moveto(x0 + ax * ha, y0 + ay * ha);
    this.curveto(x1 + bx * hb, y1 + by * hb, x2 + cx * hc, y2 + cy * hc, x3 + dx * hd, y3 + dy * hd);
    this.lineto(x3 - dx * hd, y3 - dy * hd);
    this.curveto(x2 - cx * hc, y2 - cy * hc, x1 - bx * hb, y1 - by * hb, x0 - ax * ha, y0 - ay * ha);
    this.close();
  }

  // paint the current path: opacity, and with mult the multiply blend
  fill(c, op = 1, mult = false) {
    const x = this.ctx;
    x.globalAlpha = op;
    x.globalCompositeOperation = mult ? 'multiply' : 'source-over';
    x.fillStyle = css(c);
    x.fill();
    this.open = false;
  }
  stroke(c, w, op = 1, mult = false) {
    const x = this.ctx;
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);       // the path is already placed: an absolute width
    x.lineWidth = w * this.bp;
    x.globalAlpha = op;
    x.globalCompositeOperation = mult ? 'multiply' : 'source-over';
    x.strokeStyle = css(c);
    x.stroke();
    x.restore();
    this.open = false;
  }
  // clip to the current path until the matching unclip()
  clip() { this.ctx.save(); this.ctx.clip(); this.open = false; }
  unclip() { this.ctx.restore(); }
  discard() { this.open = false; }
}
