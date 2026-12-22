/*
 * ginkgo.js: the leaf of the ginkgo on "Things to do in life": its fan-shaped, two-lobed
 * outline, the way its blade is held (folded, tilted, its edge curling back), its veins,
 * which fork again and again on their way out, and the light on it and through it; the
 * scales of an opening bud; and the colors of each stage. leaves.js stamps the leaves this
 * draws onto the tree (tree.js says where), wood.js paints the wood.
 *
 * florilegium (https://github.com/kevinraymond/florilegium) has no ginkgo; this one began in
 * its hand and is drawn from the same core (ink.js: its random generator, its OKLCH colors).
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
 *   mulberry32 (every random draw here): Tommy Ettinger, 2017, public domain.
 *   Oklab / OKLCH (every color here): Björn Ottosson, 2020, public domain.
 *
 * A blade is 1 long, from its foot (where the stalk ends) to its edge, along +y; angles
 * across the fan in degrees.
 */

import { oklchClamped } from './ink.js?v=2';
import { RAD, clamp01, lerp, smoothstep } from './geom.js?v=2';

// the light, on the page (x right, y up, z to the viewer): from the upper left, in front
const LIGHT = unit3([-0.46, 0.62, 0.64]);
const HALF = unit3([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);      // halfway between it and the viewer
function unit3([x, y, z]) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }

// ---------------------------------------------------------------- noise
// three tables of 256 noise gradients, and their sum at x
function fbm(r) {
  const g = [];
  for (let k = 0; k < 3; k++) { const t = new Float64Array(256); for (let i = 0; i < 256; i++) t[i] = r.sym(1); g.push(t); }
  return g;
}
function wave(g, x) {
  let v = 0, a = 1, f = 1;
  for (let k = 1; k <= 3; k++) {
    const wx = x * f + 17 * k, i = Math.floor(wx), q = wx - i, t = g[k - 1];
    const ga = t[i & 255], gb = t[(i + 1) & 255];
    v += a * 2 * (ga * q + (gb * (q - 1) - ga * q) * q * q * (3 - 2 * q));
    a *= 0.5; f *= 2;
  }
  return v;
}
const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x3c6ef372, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- the outline
// A ginkgo's fan: how wide it opens varies from leaf to leaf; its edge is irregularly wavy and
// finely scalloped, and split by a notch, deep on some leaves, moderate or barely there on
// most. edge(phi): how far out the blade reaches at phi degrees from its middle
export function leafShape(r, o = {}) {
  const open = o.open ?? 1, th = open * r.range(56, 80);
  const k = r.u(), deep = o.deep ?? 0.36;
  let notchD = k < deep ? r.range(0.2, 0.42) : k < 0.82 ? r.range(0.07, 0.17) : r.range(0, 0.04);
  notchD *= o.notch ?? 1;
  const notchW = r.range(3, 7) / Math.max(0.5, open);
  const extra = r.chance(0.35) ? { at: (r.chance(0.5) ? -1 : 1) * th * r.range(0.4, 0.62), d: r.range(0.03, 0.09), w: r.range(3, 6) } : null;
  const lobes = [1 + r.sym(0.07), 1 + r.sym(0.07)], skew = r.sym(6), g = fbm(r);
  const edge = (phi) => {
    const a = Math.abs(phi), sh = Math.max(0, Math.sin(90 * clamp01((th - a) / (0.3 * th)) * RAD)) ** 0.55;   // a rounded shoulder
    let m = (0.7 + 0.3 * sh) * (phi < skew ? lobes[0] : lobes[1]);
    m *= 1 + 0.045 * wave(g, phi / 13 + 50) + 0.02 * wave(g, phi / 6.5 + 90);
    const dn = Math.abs(phi - skew) / notchW;
    if (dn < 1) m -= notchD * (1 - dn) ** 1.3;
    if (extra) { const de = Math.abs(phi - extra.at) / extra.w; if (de < 1) m -= extra.d * (1 - de) ** 1.5; }
    return Math.max(0.05, m);
  };
  // the waves in it: the fan is gently pleated along its veins, more toward its edge
  const folds = [0, 1, 2].map((i) => ({ l: r.range(...[[52, 80], [30, 44], [15, 22]][i]), ph: r.range(0, 360), a: [0.055, 0.032, 0.011][i] * r.range(0.6, 1.25) }));
  return { th, edge, g, folds, green: r.sym(1), tint: r.sym(1) };
}

// ---------------------------------------------------------------- the blade
// what only changes across the fan of a leaf: how far out its edge reaches, its streaks, and,
// on a turning leaf, how far out it is still green; looked up at EN places. (Kept with the shape)
const EN = 720;
function acrossFan(shape, green) {
  const key = green ?? 'plain';
  let f = (shape.fans ||= {})[key];
  if (f) return f;
  const { th, g } = shape, E = new Float32Array(EN + 2), SK = new Float32Array(EN + 2), GR = new Float32Array(EN + 2);
  for (let i = 0; i <= EN + 1; i++) {
    const phi = (2 * i / EN - 1) * th * 1.06;
    E[i] = shape.edge(phi); SK[i] = 0.021 * wave(g, phi / 7 + 210) + 0.012 * wave(g, phi / 2.2 + 260);
    if (green !== null) GR[i] = green + 0.24 * wave(g, phi / 14 + 400) + 0.1 * wave(g, phi / 3 + 430);
  }
  return (shape.fans[key] = { E, SK, GR });
}

// Draw a blade: its foot at the middle of what is returned ({ canvas, ox, oy }: the foot is at
// ox, oy), `size` px long, its middle line pointing along `a` (radians, y down the page).
// pose: how it is held (tree.js's POSES). C: its colors (palette). o.green: how far out a
// turning leaf is still green (0 to 1)
const NU = 26, NV = 9, NP = (NU + 1) * (NV + 1), ROW = NU + 1;
const [X, Y, Z, TU, TV, NX, NY, NZ] = Array.from({ length: 8 }, () => new Float32Array(NP));      // the blade, a net of points
const VL = new Int32Array(256), VT = new Float32Array(256), VD = new Float32Array(256), SH = new Float32Array(65 * 3);
let depth = new Float32Array(0);
export function drawBlade(shape, pose, a, size, C, o = {}) {
  const { th } = shape, ux = Math.cos(a), uy = -Math.sin(a);              // its middle line, y up
  const V = 1.2, U = 1.05, f = pose.fold, kf = 1 / Math.hypot(1, f), b = pose.bend;
  // tilted so that its upper side faces the sky, as a leaf's does
  const p = -Math.sign(uy || 1) * Math.acos(pose.fa), q = -Math.sign(ux || 1) * Math.acos(pose.fc);
  const cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q);
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  for (let j = 0, k = 0; j <= NV; j++) {
    const rho = 0.015 + (V - 0.015) * (j / NV) ** 0.85, wide = th * (0.86 + 0.14 * Math.min(1, rho));
    for (let i = 0; i <= NU; i++, k++) {
      const u = (2 * i / NU - 1) * U, phi = u * wide;
      let x = rho * Math.sin(phi * RAD), y = rho * Math.cos(phi * RAD), z = (Math.sqrt(x * x + 0.004) - 0.063) * f * kf;
      x *= kf;
      for (const w of shape.folds) z += w.a * rho * rho * Math.cos((360 * phi / w.l + w.ph) * RAD);
      z -= (1 - Math.cos(b * y)) / b; y = Math.sin(b * y) / b;              // its edge curls back
      const y2 = y * cp - z * sp, z2 = y * sp + z * cp, x3 = x * cq + z2 * sq, z3 = -x * sq + z2 * cq;
      const px = (x3 * uy + y2 * ux) * size, py = (-x3 * ux + y2 * uy) * size;
      X[k] = px; Y[k] = py; Z[k] = z3 * size; TU[k] = u; TV[k] = rho;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
    }
  }
  const ox = Math.ceil(-x0) + 2, oy = Math.ceil(y1) + 2, w = Math.ceil(x1) + ox + 2, h = Math.ceil(-y0) + oy + 2;
  // the surface's normals
  for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
    const l = i ? k - 1 : k, r = i < NU ? k + 1 : k, d = j ? k - ROW : k, t = j < NV ? k + ROW : k;
    const ax = X[r] - X[l], ay = Y[r] - Y[l], az = Z[r] - Z[l], bx = X[t] - X[d], by = Y[t] - Y[d], bz = Z[t] - Z[d];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    NX[k] = nx * m; NY[k] = ny * m; NZ[k] = nz * m;
  }
  for (let k = 0; k < NP; k++) { X[k] += ox; Y[k] = oy - Y[k]; }

  // the veins, by how far out: at which forking (VL), how far to the next (VT), how far apart
  // (VD, degrees); each forks where they would otherwise stand too far apart
  const D = Math.max(0.017, 2.9 / size), base = th / 5.5;
  for (let i = 0; i < 256; i++) { const lv = Math.log2(Math.max(1e-3, (i + 0.5) / 212 * base * RAD / D)), l = Math.max(0, Math.floor(lv)); VL[i] = l; VT[i] = lv < 0 ? 0 : lv - l; VD[i] = base / 2 ** l; }
  // its color, from the stalk (0) to the edge (64): paler and yellower toward the stalk
  for (let i = 0; i <= 64; i++) { const t = i / 64, near = t < 0.45, s = near ? t / 0.45 : (t - 0.45) / 0.55; for (let c = 0; c < 3; c++) SH[3 * i + c] = near ? lerp(C.inner[c], C.mid[c], s) : lerp(C.mid[c], C.outer[c], s); }

  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d', { willReadFrequently: true }), img = ctx.createImageData(w, h);
  if (depth.length < w * h) depth = new Float32Array(w * h);
  depth.fill(-1e9, 0, w * h);
  const turning = !!C.green && o.green > -1;
  fill(img.data, w, h, size, th, acrossFan(shape, turning ? o.green : null), C, turning);
  ctx.putImageData(img, 0, 0);
  return { canvas, ox, oy, w, h };
}

// drawn triangle by triangle, the nearer over the farther, every pixel lit
function fill(out, w, h, size, th, { E, SK, GR }, C, turning) {
  const [g0, g1, g2] = C.green || C.mid, [u0, u1, u2] = C.under, [r0, r1, r2] = C.rim, [s0, s1, s2] = C.shadow, [h0, h1, h2] = C.high, gloss = C.gloss;
  const [L0, L1, L2] = LIGHT, [H0, H1, H2] = HALF, ke = 0.5 * EN / (th * 1.06), ks = EN / (2.12 * th), rs = RAD * size;
  for (let t = 0; t < NU * NV * 2; t++) {
    const cellAt = t >> 1, A0 = cellAt + ((cellAt / NU) | 0), second = t & 1, A = second ? A0 + 1 : A0, B = second ? A0 + ROW + 1 : A0 + 1, K = A0 + ROW;
    const xa = X[A], ya = Y[A], xb = X[B] - xa, yb = Y[B] - ya, xc = X[K] - xa, yc = Y[K] - ya, area = xb * yc - xc * yb;
    if (area < 1e-4 && area > -1e-4) continue;
    const xl = Math.max(0, Math.ceil(xa + Math.min(0, xb, xc) - 0.5)), xr = Math.min(w - 1, Math.floor(xa + Math.max(0, xb, xc) - 0.5)), yl = Math.max(0, Math.ceil(ya + Math.min(0, yb, yc) - 0.5)), yr = Math.min(h - 1, Math.floor(ya + Math.max(0, yb, yc) - 0.5));
    if (xl > xr || yl > yr) continue;
    const ia = 1 / area, bx = yc * ia, by = -xc * ia, cx = -yb * ia, cy = xb * ia;       // how far it is from A to B, from A to K, a pixel on
    const ua = TU[A], ub = TU[B] - ua, uc = TU[K] - ua, va = TV[A], vb = TV[B] - va, vc = TV[K] - va, za = Z[A], zb = Z[B] - za, zc = Z[K] - za;
    const nxa = NX[A], nxb = NX[B] - nxa, nxc = NX[K] - nxa, nya = NY[A], nyb = NY[B] - nya, nyc = NY[K] - nya, nza = NZ[A], nzb = NZ[B] - nza, nzc = NZ[K] - nza;
    // how the place on the blade changes across the page
    const uX = bx * ub + cx * uc, uY = by * ub + cy * uc, vX = bx * vb + cx * vc, vY = by * vb + cy * vc, iu = 1 / (Math.sqrt(uX * uX + uY * uY) || 1e-6);
    for (let y = yl; y <= yr; y++) {
      const py = y + 0.5 - ya, px = xl + 0.5 - xa;
      let wb = px * bx + py * by, wc = px * cx + py * cy, k = y * w + xl;
      for (let x = xl; x <= xr; x++, k++, wb += bx, wc += cx) {
        if (wb < -1e-4 || wc < -1e-4 || wb + wc > 1.0001) continue;
        const z = za + wb * zb + wc * zc;
        if (z < depth[k]) continue;
        const u = ua + wb * ub + wc * uc, rho = va + wb * vb + wc * vc, wide = th * (0.86 + 0.14 * (rho < 1 ? rho : 1)), phi = u * wide;
        // inside the outline? how far (px)
        const e = phi * ke + 0.5 * EN, ei = e < 0 ? 0 : e > EN ? EN : e | 0, de = E[ei + 1] - E[ei], m = E[ei] + de * (e - ei), slope = de * ks * wide, ax = vX - slope * uX, ay = vY - slope * uY;
        const dEdge = (m - rho) / Math.sqrt(ax * ax + ay * ay + 1e-12), dSide = (1 - (u < 0 ? -u : u)) * iu, inset = dEdge < dSide ? dEdge : dSide;
        if (inset <= -0.5) continue;
        depth[k] = z;
        let nx = nxa + wb * nxb + wc * nxc, ny = nya + wb * nyb + wc * nyc, nz = nza + wb * nzb + wc * nzc;
        const under = nz < 0;
        if (under) { nx = -nx; ny = -ny; nz = -nz; }

        // the veins: how near one is
        const vi = rho > 1.2 ? 254 : (rho * 212) | 0, lev = VL[vi], dl = VD[vi], c = phi / dl, cell = Math.floor(c), fr = c - cell - 0.5, at = 0.08 + 0.45 * hash(cell, lev);
        const S = 0.25 * smoothstep(at, at + 0.45, VT[vi]), off = (fr < 0 ? -fr : fr) - S, dv = (off < 0 ? -off : off) * dl * rs * rho;
        if (dv < 1.6) {
          const ridge = (1 - smoothstep(0.5, 1.6, dv)) * ((off < 0) === (fr < 0) ? 1 : -1) * (under ? 0.2 : 0.13) * iu;
          nx += ridge * uX; ny -= ridge * uY;
        }
        const nl = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= nl; ny *= nl; nz *= nl;

        // the light on it, and through it
        const lit = nx * L0 + ny * L1 + nz * L2;
        let v = 0.36 + (lit > 0 ? 0.66 * lit : -0.34 * lit) + 0.07 * ny + SK[ei];
        if (dv < 1.05) v -= (1 - smoothstep(0.2, 1.05, dv)) * smoothstep(0.03, 0.2, rho) * (under ? 0.05 : 0.085) * (0.6 + 0.4 * rho);
        if (rho < 0.16) v -= 0.1 * (1 - smoothstep(0, 0.16, rho));                 // (a little shade in its throat)

        const rm = rho / m, ci = (rm < 1 ? (rm * 64 + 0.5) | 0 : 64) * 3;
        let r = SH[ci], g = SH[ci + 1], bb = SH[ci + 2];
        if (turning) {
          // a turning leaf: its green draws back from the edge toward the stalk, unevenly, along the veins
          const reach = GR[ei], k2 = 0.94 * (1 - smoothstep(reach - 0.32, reach + 0.3, rm));
          if (k2 > 0) { r += (g0 - r) * k2; g += (g1 - g) * k2; bb += (g2 - bb) * k2; }
        }
        if (under) { r += (u0 - r) * 0.55; g += (u1 - g) * 0.55; bb += (u2 - bb) * 0.55; }
        if (inset < 1.9) { const rim = 0.34 * (1 - smoothstep(0.4, 1.9, inset)); r += (r0 - r) * rim; g += (r1 - g) * rim; bb += (r2 - bb) * rim; }      // its thin edge lets the light through
        if (v < 0.94) { const q = v > 0.12 ? (v - 0.12) / 0.82 : 0; r = s0 + (r - s0) * q; g = s1 + (g - s1) * q; bb = s2 + (bb - s2) * q; }
        else { const q = Math.min(0.5, (v - 0.94) * 0.9); r += (h0 - r) * q; g += (h1 - g) * q; bb += (h2 - bb) * q; }
        const hl = nx * H0 + ny * H1 + nz * H2;
        if (hl > 0.8) { const q2 = hl * hl, q4 = q2 * q2, q8 = q4 * q4, q = q8 * q8 * q8 * q2 * gloss * (under ? 0.4 : 1); r += (1 - r) * q; g += (1 - g) * q; bb += (1 - bb) * q; }
        const i4 = k * 4;
        out[i4] = r * 255; out[i4 + 1] = g * 255; out[i4 + 2] = bb * 255; if (out[i4 + 3] < 253) out[i4 + 3] = inset >= 0.5 ? 255 : (inset + 0.5) * 255;
      }
    }
  }
}

export const newCanvas = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
// a finished drawing, to be stamped many times: as a bitmap (much faster) where there are such
export const bitmapOf = (canvas) => (canvas.transferToImageBitmap ? canvas.transferToImageBitmap() : canvas);
export const rgba = (c, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

// ---------------------------------------------------------------- colors
// One palette, the same on the dark page and on the blue one (OKLCH: lightness, chroma, hue;
// taken from photographs): lime buds, green leaves, leaves turning from green to yellow, and
// clean gold ones (no spots, no browned edges). inner, mid, outer: from the stalk to the edge;
// shadow: in the shade; high: in full light; rim: the thin edge; under: the underside
const ok = (L, C, h) => oklchClamped(L, C, h);
let PAL = null;
export function palette() {
  if (PAL) return PAL;
  PAL = {
    bud: {
      inner: ok(0.88, 0.135, 114), mid: ok(0.82, 0.17, 117), outer: ok(0.785, 0.172, 119), shadow: ok(0.46, 0.115, 126), high: ok(0.95, 0.11, 110), rim: ok(0.91, 0.13, 113), under: ok(0.84, 0.13, 116),
      petiole: ok(0.8, 0.145, 118), petioleDark: ok(0.56, 0.125, 123), gloss: 0.2,
    },
    green: {
      inner: ok(0.76, 0.15, 124), mid: ok(0.665, 0.152, 131), outer: ok(0.61, 0.145, 135), shadow: ok(0.345, 0.09, 141), high: ok(0.86, 0.145, 121), rim: ok(0.78, 0.14, 124), under: ok(0.7, 0.105, 128),
      petiole: ok(0.75, 0.135, 119), petioleDark: ok(0.5, 0.11, 128), gloss: 0.17,
    },
    turning: {
      inner: ok(0.84, 0.15, 109), mid: ok(0.865, 0.168, 100), outer: ok(0.85, 0.17, 93), shadow: ok(0.6, 0.13, 103), high: ok(0.95, 0.125, 102), rim: ok(0.92, 0.14, 99), under: ok(0.85, 0.12, 102),
      petiole: ok(0.82, 0.135, 110), petioleDark: ok(0.58, 0.115, 106), green: ok(0.625, 0.148, 129), gloss: 0.17,
    },
    gold: {
      inner: ok(0.905, 0.145, 101), mid: ok(0.885, 0.168, 94), outer: ok(0.855, 0.17, 89), shadow: ok(0.7, 0.148, 80), high: ok(0.965, 0.1, 101), rim: ok(0.945, 0.12, 98), under: ok(0.89, 0.12, 95),
      petiole: ok(0.87, 0.135, 98), petioleDark: ok(0.64, 0.12, 84), gloss: 0.18,
    },
    scale: { foot: ok(0.5, 0.085, 72), green: ok(0.73, 0.12, 116), pale: ok(0.86, 0.09, 112), cream: ok(0.93, 0.045, 102), shade: ok(0.42, 0.075, 100) },
  };
  return PAL;
}
// the colors C on their way to the colors K, t of the way
export function between(C, K, t) {
  if (t <= 0) return C;
  const out = { ...C };
  for (const k of ['inner', 'mid', 'outer', 'shadow', 'high', 'rim', 'under', 'petiole', 'petioleDark']) out[k] = C[k].map((v, i) => lerp(v, K[k][i], t));
  return out;
}
