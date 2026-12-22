/*
 * wood.js: the wood of the ginkgo of "Things to do in life": the trunk (a green twig at the
 * top, furrowed and corky at the bottom), its limbs and side shoots, the knobs the leaves
 * grow from, and the roots, the ones that write the core among them.
 *
 * All of it is tubes (tree.js and roots.js lay them out), drawn pixel by pixel as a relief:
 * where two meet, the surfaces run into each other, as a limb's foot runs into the trunk; the
 * bark is raised and sunk on them; and it is lit from the upper left, as the leaves and the
 * fruit are. It is worked out block by block, and only where there is wood.
 */

import { rng, oklchClamped } from './ink.js?v=3';
import { newCanvas } from './ginkgo.js?v=3';

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// 2-D gradient noise, roughly in [-1, 1], the same on every load
function noise2(seed) {
  const r = rng(seed), p = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; const a = r.u() * 2 * Math.PI; gx[i] = Math.cos(a) * 1.5; gy[i] = Math.sin(a) * 1.5; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r.u() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = p[xi & 255], b = p[(xi + 1) & 255], y0 = yi & 255, y1 = (yi + 1) & 255;
    const g0 = p[a + y0], g1 = p[b + y0], g2 = p[a + y1], g3 = p[b + y1];
    const n0 = gx[g0] * fx + gy[g0] * fy, n1 = gx[g1] * (fx - 1) + gy[g1] * fy;
    const n2 = gx[g2] * fx + gy[g2] * (fy - 1), n3 = gx[g3] * (fx - 1) + gy[g3] * (fy - 1);
    const top = n0 + (n1 - n0) * u, bot = n2 + (n3 - n2) * u;
    return top + (bot - top) * v;
  };
}
const N = noise2(0x6b1d);
// the bark was first drawn on a column this much narrower than the page's width, the unit
// everything is measured in now: its furrows, relief and shading keep that size
const SC = 1.62;

const C = {
  lit: oklchClamped(0.79, 0.028, 78), mid: oklchClamped(0.56, 0.034, 66), deep: oklchClamped(0.25, 0.03, 52),
  young: oklchClamped(0.63, 0.062, 84), lichen: oklchClamped(0.76, 0.045, 126), moss: oklchClamped(0.5, 0.09, 128),
  knob: oklchClamped(0.49, 0.05, 58), warm: oklchClamped(0.55, 0.06, 54),
};
// the light, on the page (x right, y down, z to the viewer)
const LX = -0.50, LY = -0.52, LZ = 0.69;

// ---------------------------------------------------------------- the bark
// how far it is sunk (below 0) at `a` round the tube and `s` along it, in units; `age`: 0 a
// smooth twig, 1 an old trunk; kind: 0 wood, 1 a knob, 2 a root; px: how wide a pixel is there,
// across it (a furrow finer than that is drawn wider and fainter, so it does not break up).
// What changes slowly across it is looked up on its own (slow()), at every fourth pixel only
const furrow = (n, from, to, blur) => (1 - smooth(from, to + blur, n < 0 ? -n : n)) * to / (to + 0.55 * blur);
// a grain finer than the furrows: a tile of it, repeating
const GN = 256, grain = (() => {
  const r = rng(0x3d17), out = new Float32Array(GN * GN);
  // noise smoothed over about da by ds texels, wrapping round
  for (const [da, ds, amp] of [[3, 11, 0.62], [2, 2, 0.26]]) {
    let v = new Float32Array(GN * GN); for (let i = 0; i < v.length; i++) v[i] = r.u() - 0.5;
    for (const [d, n, step, row] of [[da, 2, 1, GN], [ds, 2, GN, 1]]) for (let k = 0; k < n; k++) {
      const o = new Float32Array(GN * GN);
      for (let l = 0; l < GN; l++) {
        let sum = 0; for (let i = -d; i <= d; i++) sum += v[l * row + ((i + GN) % GN) * step];
        for (let i = 0; i < GN; i++) { o[l * row + i * step] = sum; sum += v[l * row + ((i + d + 1) % GN) * step] - v[l * row + ((i - d + GN) % GN) * step]; }
      }
      v = o;
    }
    let q = 0; for (const x of v) q += x * x; q = amp * 0.32 / Math.sqrt(q / v.length);
    for (let i = 0; i < v.length; i++) out[i] += v[i] * q;
  }
  return out;
})();
const SLOW = 6;                                              // (as many things change slowly)
function slow(a, s, kind, v) {
  v[5] = N(a * 14 + 20, s * 5 + 3) + 0.5 * N(a * 45, s * 22 + 9);                 // patches of another color
  if (kind === 2) { v[0] = 0.006 * N(a * 34 + 3, s * 9 + 11); v[1] = 0.4 * N(a * 24 + 60, s * 30 + 9); return; }
  v[0] = 0.0062 * N(a * 32 + 3, s * 8 + 11) + 0.0016 * N(a * 96 + 31, s * 30 + 5);    // how its lines wander
  v[1] = N(a * 15 + 70, s * 3.6 + 21); v[2] = N(a * 42 + 50, s * 20 + 80);          // how deep; where it is cracked across
  v[3] = 0.9 * N(a * 46, s * 30);
}
function bark(a, s, age, kind, px, v0, v1, v2, v3) {
  const g = grain[((s * 1500) & 255) << 8 | ((a * 1500) & 255)] / (1 + 2.5e5 * px * px);
  if (kind === 2) {                                          // a root: long fibres, knots and swellings
    const m = a + v0, n1 = N(m * 88, s * 8) + 0.42 * N(m * 185 + 40, s * 17 + 7), n2 = N(m * 240 + 90, s * 24 + 30);
    return v1 + 0.7 * g - 0.6 * furrow(n1, 0.02, 0.24, 230 * px) - 0.34 * furrow(n2, 0, 0.26, 420 * px);
  }
  // wood: corky ridges, splitting and running together, broader and deeper as it ages, cracked
  // across here and there
  const m = a + v0, f = 105 - 45 * age, n1 = N(m * f, s * 5.6) + 0.44 * N(m * f * 2.1 + 40, s * 15 + 7), n2 = N(m * f * 2.8 + 90, s * 22 + 30);
  let d = g - furrow(n1, 0.015, 0.36, 2.8 * f * px) * (0.12 + age * (0.84 + 0.4 * v1)) - furrow(n2, 0, 0.26, 4.6 * f * px) * (0.17 + 0.24 * age);
  if (age > 0.05 && v2 > 0.05) d -= age * 0.42 * smooth(0.05, 0.45, v2) * smooth(0.1, 0.45, n1 < 0 ? -n1 : n1) * furrow(N(a * 26 + 13, s * 118 + v3 + 3), 0, 0.17, 170 * px);
  return d;
}
// a knob: rings, a scar for every year's leaves
const rings = (a, s) => 0.3 * N(a * 210, s * 260) - 0.75 * (1 - smooth(0.0, 0.5, Math.abs(Math.sin(s * 430 + 1.1 * N(a * 60, s * 60)))));
// (the angle whose sine is q, near enough)
const arc = (q) => { const x = q < 0 ? -q : q, v = 1.5707963 - Math.sqrt(1 - x) * (1.5707288 + x * (-0.2121144 + x * (0.074261 - 0.0187293 * x))); return q < 0 ? -v : v; };
// the depth of the bark's relief on a tube of radius r (units of the first column), and how old it looks
const reliefOf = (r, kind) => (kind === 2 ? Math.min(0.0036, r * 0.15) : kind === 1 ? 0.0015 : lerp(0.0007, 0.0054, ageOf(r)));
const ageOf = (r) => smooth(0.012, 0.062, r);

// ---------------------------------------------------------------- the blocks
// what is known of every pixel of a block: how much of it is covered (A), how near it is to
// the viewer (H), which way it faces (NX, NY), where on its tube it lies (Q round it, S along
// it, R the tube's radius, K its kind, T which tube), and the same of the surface it runs into
// (Q2 ... K2), as far as it does (W2); F: how deep in the fold between the two. lo, hi: from
// where to where each of its rows is covered. D, M: the bark, how far it is sunk and how deep
// it is at most; P: its patches of color
class Block {
  constructor(n) {
    this.n = n; this.stamp = 0;
    for (const k of ['A', 'H', 'NX', 'NY', 'Q', 'S', 'R', 'W2', 'Q2', 'S2', 'R2', 'F', 'D', 'M', 'P']) this[k] = new Float32Array(n);
    this.K = new Uint8Array(n); this.K2 = new Uint8Array(n); this.T = new Int32Array(n); this.mark = new Int32Array(n);
    this.lo = new Int32Array(4096).fill(1e6); this.hi = new Int32Array(4096).fill(-1);
  }
  clear(w, h) {
    for (let y = 0; y < h; y++) { if (this.hi[y] >= 0) this.A.fill(0, y * w + this.lo[y], y * w + this.hi[y] + 1); this.lo[y] = 1e6; this.hi[y] = -1; }
  }
}
const blocks = [null, null];
const block = (i, n) => (blocks[i] && blocks[i].n >= n ? blocks[i] : (blocks[i] = new Block(n)));

// draw one tube into the block: x0, y0 its corner (units), w by h pixels, u pixels a unit
function draw(B, t, id, x0, y0, w, h, u) {
  const { A, H, NX, NY, Q, S, R, K, T, W2, Q2, S2, R2, K2, F, mark, lo, hi } = B, { pts, kind, ph } = t, me = ++B.stamp;
  const bx0 = x0 - 2 / u, bx1 = x0 + (w + 2) / u, by0 = y0 - 2 / u, by1 = y0 + (h + 2) / u;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1], reach = (p[2] > q[2] ? p[2] : q[2]) * 2.2;
    if ((p[0] < bx0 - reach && q[0] < bx0 - reach) || (p[0] > bx1 + reach && q[0] > bx1 + reach) || (p[1] < by0 - reach && q[1] < by0 - reach) || (p[1] > by1 + reach && q[1] > by1 + reach)) continue;
    const ax = (p[0] - x0) * u, ay = (p[1] - y0) * u, dx = (q[0] - p[0]) * u, dy = (q[1] - p[1]) * u, ra = p[2] * u, rb = q[2] * u, za = p[3] * u, dz = (q[3] - p[3]) * u, dr = rb - ra, adr = dr < 0 ? -dr : dr;
    // a piece of wood from here to there, in space: along the page by m of its length, toward
    // the viewer by nz of it
    const len = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / len, uy = dy / len, L3 = Math.sqrt(len * len + dz * dz), m = Math.max(0.16, len / L3), nz = Math.max(-0.987, Math.min(0.987, dz / L3)), rr = Math.max(ra, rb) + 1 + adr * 0.5;
    // it narrows or widens by kr along its length: a cone. (c2, below: from the point where the
    // line of sight meets it)
    const kr = Math.max(-0.9 * m, Math.min(0.9 * m, dr / L3)), c2 = m * m - kr * kr * nz * nz, sc = Math.sqrt(c2), ic = 1 / c2, iL = 1 / L3, nz2 = nz * nz;
    // two pieces meet in the plane square to the way they share there, and what lies on the wood
    // beyond it belongs to the next; each runs on a little, to close the wedge a bend opens. The
    // two ends are rounded off
    const first = i === 0, last = i === pts.length - 2, on0 = first ? 0 : (0.6 + p[5] * rr) * iL, on1 = last ? 0 : (0.6 + q[5] * rr) * iL;
    const e0 = first ? rr : on0 * len + Math.max(0, nz) * rr, e1 = last ? rr : on1 * len + Math.max(0, -nz) * rr;
    const cx0 = Math.min(-ux * e0, dx + ux * e1), cx1 = Math.max(-ux * e0, dx + ux * e1), cy0 = Math.min(-uy * e0, dy + uy * e1), cy1 = Math.max(-uy * e0, dy + uy * e1);
    const mx = Math.abs(uy) * rr, my = Math.abs(ux) * rr;
    const xa = Math.max(0, Math.floor(ax + cx0 - mx)), xb = Math.min(w - 1, Math.ceil(ax + cx1 + mx)), ya = Math.max(0, Math.floor(ay + cy0 - my)), yb = Math.min(h - 1, Math.ceil(ay + cy1 + my));
    if (xa > xb || ya > yb) continue;
    const ds = q[4] - p[4], k0 = p[6] * u, dk = (q[6] - p[6]) * u, km = Math.max(0.75, k0, k0 + dk), p7 = p[7], p8 = p[8], p9 = p[9], d7 = q[7] - p7, d8 = q[8] - p8, d9 = q[9] - p9;
    // the way it runs, in space, at its two ends
    const ca = Math.sqrt(1 - p9 * p9), cb = Math.sqrt(1 - q[9] * q[9]), wx = p7 * ca, wy = p8 * ca, wz = p9, ex1 = q[7] * cb - wx, ey1 = q[8] * cb - wy, ez1 = d9;
    const w0 = dx * wx + dy * wy + dz * wz, w1 = dx * ex1 + dy * ey1 + dz * ez1;
    // (where this piece can be what is seen, roughly: for one that runs toward the viewer, or away)
    const steep = nz2 > 0.03, rm2 = (ra + rb) * (ra + rb) / 4, from = first ? -1e9 : -(on0 + 0.12) * len - adr - 1, to = last ? 1e9 : (1.12 + on1) * len + adr + 1;
    for (let y = ya; y <= yb; y++) {
      const py = y + 0.5 - ay;
      let xl = xa, xr = xb;
      if (uy > 0.02 || uy < -0.02) { const c = py * ux / uy, d = Math.abs(rr / uy), a = ax - 0.5 + c - d, b = ax - 0.5 + c + d; if (a > xl) xl = Math.floor(a); if (b < xr) xr = Math.ceil(b); }
      if (ux > 0.02 || ux < -0.02) { const a = ax - 0.5 + (-e0 - 1 - py * uy) / ux, b = ax - 0.5 + (len + e1 + 1 - py * uy) / ux, l = a < b ? a : b, g = a < b ? b : a; if (l > xl) xl = Math.floor(l); if (g < xr) xr = Math.ceil(g); }
      let o = y * w + xl;
      for (let x = xl; x <= xr; x++, o++) {
        const px = x + 0.5 - ax, al = px * ux + py * uy, e = px * uy - py * ux, ee = e * e;
        if (steep) { const v = al + (ee < rm2 ? nz * Math.sqrt(rm2 - ee) : 0); if (v < from || v > to) continue; }
        // how wide it is seen to be there (its square: E2), and where on it the line of sight ends
        const am = al * m, rk = ra + kr * am, b1 = nz * (am + kr * rk), E2 = b1 * b1 * ic - al * al * nz2 + rk * rk, d2 = E2 - ee, ae = e < 0 ? -e : e;
        let cov = 1;
        if (d2 < 2 * ae + 1) { if (E2 <= 0) continue; cov = Math.sqrt(E2) - ae + 0.5; if (cov <= 0) continue; if (cov > 1) cov = 1; }
        const z0 = (b1 + sc * Math.sqrt(d2 > 0.01 * E2 ? d2 : 0.01 * E2)) * ic, was = A[o];
        let hh = za + z0;
        if (was > 0 && hh < H[o] - km && !first && !last) continue;           // (far behind what is there)
        let tt = (am + z0 * nz) * iL, ex, ey, s1;
        // how far along it that is, square to the way it runs there
        const A0 = px * wx + py * wy + z0 * wz, in1 = px * ex1 + py * ey1 + z0 * ez1, A1 = in1 - w0;
        for (let n = 0; n < 2; n++) {
          const gg = A1 - 2 * w1 * tt; if (gg >= -0.2 * w0) break;
          const d = (A0 + tt * (A1 - w1 * tt)) / gg; tt -= d;
          if (d < 0.08 && d > -0.08) break;
        }
        const c = tt < 0 ? 0 : tt > 1 ? 1 : tt;
        let r = ra + dr * c;
        if ((first && tt < 0) || (last && tt > 1)) {                          // its rounded end
          const X = px - dx * c, Y = py - dy * c, q2 = X * X + Y * Y;
          if (q2 >= (r + 0.5) * (r + 0.5)) continue;
          const d = Math.sqrt(q2), dd = d > r * 0.995 ? r * 0.995 : d;
          cov = r - d + 0.5; if (cov > 1) cov = 1;
          hh = za + dz * c + Math.sqrt(r * r - dd * dd); ex = d > 1e-6 ? X / d * dd / r : 0; ey = d > 1e-6 ? Y / d * dd / r : 0; s1 = Math.max(-0.995, Math.min(0.995, -e / r));
        } else {
          const over = in1 > 0 ? 0.5 : 0.06;                                  // (in the crook of a bend its pieces run on into each other)
          if (tt < -over || tt > 1 + over) continue;
          // the way it runs here, between the two ends' own ways, so its bark and its shading turn
          // with the bend, not at each piece
          const vx = p7 + d7 * c, vy = p8 + d8 * c, vz = p9 + d9 * c;
          let g = ((px - dx * c) * vy - (py - dy * c) * vx) / r; g = g > 0.995 ? 0.995 : g < -0.995 ? -0.995 : g;
          const f = -vz * Math.sqrt(1 - g * g);
          ex = f * vx + g * vy; ey = f * vy - g * vx; s1 = -g;
        }
        // onto what is there already: over it, under it, or, where they are about as near, into it
        const s2 = p[4] + ds * tt + ph;
        if (was <= 0) {
          A[o] = cov; H[o] = hh; NX[o] = ex; NY[o] = ey; Q[o] = s1; S[o] = s2; R[o] = r / u; K[o] = kind; T[o] = id; W2[o] = 0; F[o] = 0; mark[o] = me;
          if (x < lo[y]) lo[y] = x; if (x > hi[y]) hi[y] = x;
          continue;
        }
        const dh = hh - H[o];
        if (mark[o] === me) {                                                 // (its own piece before: only over it)
          if (cov > A[o]) A[o] = cov;
          if (dh <= 0) continue;
          if (T[o] === id && W2[o] === 0) { H[o] = hh; NX[o] = ex; NY[o] = ey; Q[o] = s1; S[o] = s2; R[o] = r / u; continue; }
          if (dh < 1.5) continue;
        }
        const kk = Math.max(0.75, k0 + dk * c), raw = dh >= kk ? 1 : dh <= -kk ? 0 : 0.5 + 0.5 * dh / kk, v = raw * cov;       // (its edge softened)
        if (v > 0.002) {
          mark[o] = me;
          if (v < 0.998) {
            const z = 1 - v, fold = 4 * raw * (1 - raw), vb = smooth(0.3, 0.7, v);     // (the shapes run into each other slowly, the barks fast)
            if (v > 0.5) { W2[o] = 1 - vb; Q2[o] = Q[o]; S2[o] = S[o]; R2[o] = R[o]; K2[o] = K[o]; Q[o] = s1; S[o] = s2; R[o] = r / u; K[o] = kind; T[o] = id; }
            else { W2[o] = vb; Q2[o] = s1; S2[o] = s2; R2[o] = r / u; K2[o] = kind; }
            H[o] = H[o] * z + hh * v + kk * raw * (1 - raw); NX[o] = NX[o] * z + ex * v; NY[o] = NY[o] * z + ey * v;
            if (fold > F[o]) F[o] = fold;
          } else { H[o] = hh; NX[o] = ex; NY[o] = ey; Q[o] = s1; S[o] = s2; R[o] = r / u; K[o] = kind; T[o] = id; W2[o] = 0; F[o] = 0; }
        }
        if (cov > A[o]) A[o] = cov;
      }
    }
  }
}

// a box blur of `src` (w by h) with radius `rad`, twice, so nearly a gaussian
function blur(src, w, h, rad) {
  let a = src, b = new Float32Array(w * h);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      let sum = 0; const o = y * w;
      for (let x = -rad; x <= rad; x++) sum += a[o + (x < 0 ? 0 : x >= w ? w - 1 : x)];
      for (let x = 0; x < w; x++) {
        b[o + x] = sum / (2 * rad + 1);
        sum += a[o + (x + rad + 1 >= w ? w - 1 : x + rad + 1)] - a[o + (x - rad < 0 ? 0 : x - rad)];
      }
    }
    const c = new Float32Array(w * h);
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -rad; y <= rad; y++) sum += b[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + x];
      for (let y = 0; y < h; y++) {
        c[y * w + x] = sum / (2 * rad + 1);
        sum += b[(y + rad + 1 >= h ? h - 1 : y + rad + 1) * w + x] - b[(y - rad < 0 ? 0 : y - rad) * w + x];
      }
    }
    a = c;
  }
  return a;
}

// ---------------------------------------------------------------- the shade at the foot
// how the wood and the soil there shade each other: seen coarsely first, all of what is painted
// and a little round it: how near each place lies, wood or soil (the soil is a plane, level
// across the page), and from that how much lies higher round it (mean), how much wood lies on
// it or by it (cover, near), and how deep it is in the shadow of what stands between it and
// the light (sh)
function shadeOfFoot(tubes, rect, W, HH, u, ground) {
  const q = u < 1200 ? 2 : 4, uc = u / q, pad = Math.ceil(0.021 * uc) + 1, w = Math.ceil(W / q) + 2 * pad, h = Math.ceil(HH / q) + 2 * pad, x0 = rect.x0 - pad / uc, y0 = rect.y0 - pad / uc, B = block(1, w * h);
  tubes.forEach((t, i) => { if (t.box.x1 > x0 && t.box.x0 < x0 + w / uc && t.box.y1 > y0 && t.box.y0 < y0 + h / uc) draw(B, t, i + 1, x0, y0, w, h, uc); });
  const G = new Float32Array(w * h), C = new Float32Array(w * h), sh = new Float32Array(w * h);
  for (let y = 0, o = 0; y < h; y++) {
    const s = ground.at(0, y0 + (y + 0.5) / uc) * u;
    for (let x = 0; x < w; x++, o++) { const a = B.A[o], z = B.H[o] * q; if (a > 0 && z > s) { G[o] = s + (z - s) * a; C[o] = a; } else G[o] = s; }
  }
  B.clear(w, h);
  const rad = (v) => Math.max(1, Math.round(v * uc)), xy = Math.hypot(LX, LY), rise = LZ / xy;
  const steps = [0.0018, 0.0038, 0.0065, 0.0102, 0.0152, 0.0225].map((v) => ({ x: LX / xy * v * uc, y: LY / xy * v * uc, up: rise * v * u }));
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
    let s = 0;
    for (const t of steps) {
      const fx = x + t.x, fy = y + t.y;
      if (fx < 0 || fy < 0) break;
      const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * w + i, g = (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + w] * (1 - a) + G[k + w + 1] * a) * b;
      const v = (g - G[o] - t.up) / (0.0042 * u);
      if (v > s) { s = v; if (s >= 1) { s = 1; break; } }
    }
    sh[o] = s;
  }
  return { q, w, pad, sh, mean: blur(G, w, h, rad(0.0085)), cover: blur(C, w, h, rad(0.006)), near: blur(C, w, h, rad(0.014)) };
}

// ---------------------------------------------------------------- painting
// Paint the tubes that cross the rectangle `rect` (units) onto ctx, `unit` device px a unit,
// over what is there. ground (at the tree's foot): { at(x, y): how near the soil is to the
// viewer at a point of the page; edge(x): where it ends, up the page; from, to: down the page,
// where its shading sets in }: the wood goes into the soil where it dips below it, and the
// parts of it, and the soil, lie in each other's shade
export function paintWood(ctx, { rect, tubes, unit, ground }) {
  const near = tubes.filter((t) => t.box.x1 > rect.x0 && t.box.x0 < rect.x1 && t.box.y1 > rect.y0 && t.box.y0 < rect.y1);
  if (!near.length) return;
  const u = unit, W = ctx.canvas.width, HH = ctx.canvas.height, step = 192, foot = ground ? shadeOfFoot(tubes, rect, W, HH, u, ground) : null;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (let by = 0; by < HH; by += step) for (let bx = 0; bx < W; bx += step) {
    const bw = Math.min(step, W - bx), bh = Math.min(step, HH - by), w = bw + 2, h = bh + 2;      // (and the pixels just outside it)
    const x0 = rect.x0 + (bx - 1) / u, y0 = rect.y0 + (by - 1) / u, x1 = x0 + w / u, y1 = y0 + h / u;
    const mine = near.filter((t) => t.box.x1 > x0 && t.box.x0 < x1 && t.box.y1 > y0 && t.box.y0 < y1);
    if (!mine.length && !foot) continue;
    const B = block(0, w * h);
    mine.forEach((t, i) => draw(B, t, i + 1, x0, y0, w, h, u));
    sink(B, w, h, u);
    const img = light(B, { x0, y0, w, h, u, bx, by, bw, bh, ground, foot });
    B.clear(w, h);
    if (img) { const cv = scratch(bw, bh); cv.getContext('2d').putImageData(img, 0, 0); ctx.drawImage(cv, 0, 0, bw, bh, bx, by, bw, bh); }
  }
}
let SCR = null;
function scratch(w, h) {
  if (!SCR || SCR.width < w || SCR.height < h) { SCR = newCanvas(Math.max(w, SCR ? SCR.width : 0), Math.max(h, SCR ? SCR.height : 0)); SCR.getContext('2d', { willReadFrequently: true }); }
  return SCR;
}

// the bark, on all of the block's wood: row by row, along each stretch of one tube
const V0 = new Float64Array(SLOW), V1 = new Float64Array(SLOW);
function sink(B, w, h, u) {
  // (where pixels are coarse its furrows are kept a little sharper, and deeper, or it would look smooth)
  const { A, Q, S, R, K, T, W2, Q2, S2, R2, K2, D, M, P, lo, hi } = B, pw = SC / u * lerp(0.62, 1, smooth(1500, 2400, u)), gain = Math.min(1.7, Math.max(1, 2100 / u));
  for (let y = 0; y < h; y++) {
    const end = y * w + hi[y];
    for (let o = y * w + lo[y]; o <= end;) {
      if (A[o] <= 0) { o++; continue; }
      const id = T[o], kind = K[o]; let e = o + 1;
      while (e <= end && A[e] > 0 && T[e] === id) e++;
      if (kind !== 1) slow(arc(Q[o]) * R[o] * SC, S[o] * SC, kind, V1);
      for (let at = o; at < e; at += 4) {
        const n = Math.min(4, e - 1 - at);
        if (kind !== 1) { V0.set(V1); if (n > 0) slow(arc(Q[at + n]) * R[at + n] * SC, S[at + n] * SC, kind, V1); }
        for (let i = 0; i < 4 && at + i < e; i++) {
          const k = at + i, q = Q[k], r = R[k] * SC, face = Math.sqrt(1 - q * q), px = pw / (face > 0.2 ? face : 0.2), a = arc(q) * r, s = S[k] * SC, f = n > 0 ? i / n : 0;
          let d = kind === 1 ? rings(a, s) : bark(a, s, ageOf(r), kind, px, V0[0] + (V1[0] - V0[0]) * f, V0[1] + (V1[1] - V0[1]) * f, V0[2] + (V1[2] - V0[2]) * f, V0[3] + (V1[3] - V0[3]) * f), depth = reliefOf(r, kind);
          P[k] = kind === 1 ? 0 : V0[5] + (V1[5] - V0[5]) * f;
          if (W2[k] > 0.02) {                                                // (and of what it runs into)
            const r2 = R2[k] * SC, v = W2[k], a2 = arc(Q2[k]) * r2, s2 = S2[k] * SC, k2 = K2[k];
            let d2;
            if (k2 === 1) d2 = rings(a2, s2); else { slow(a2, s2, k2, V2); d2 = bark(a2, s2, ageOf(r2), k2, px, V2[0], V2[1], V2[2], V2[3]); }
            d = d * (1 - v) + v * d2; depth = depth * (1 - v) + v * reliefOf(r2, k2);
          }
          // (less and less toward its outline, where it is seen from the side)
          D[k] = d * smooth(0, 0.25, face); M[k] = depth * u / SC * gain;
        }
      }
      o = e;
    }
  }
}
const V2 = new Float64Array(SLOW);

// the light on it: a picture of the block, or nothing if there is nothing in it
function light(B, { x0, y0, w, h, u, bx, by, bw, bh, ground, foot }) {
  const { A, H, NX, NY, R, K, T, W2, K2, F, D, M, P, lo, hi } = B;
  const img = new ImageData(bw, bh), out = img.data;
  let any = false;
  const put = (x, y, r, g, b, a) => { any = true; const i = ((y - 1) * bw + x - 1) * 4; out[i] = r * 255; out[i + 1] = g * 255; out[i + 2] = b * 255; out[i + 3] = a * 255; };
  const [d0, d1, d2] = C.deep, [m0, m1, m2] = C.mid, [l0, l1, l2] = C.lit;
  // (where on the foot's coarse map a pixel lies)
  const q4 = foot ? foot.q : 1, cx = foot ? foot.pad + (bx - 0.5) / q4 - 0.5 : 0, cy = foot ? foot.pad + (by - 0.5) / q4 - 0.5 : 0;
  const at = (g, i, a, b) => (g[i] * (1 - a) + g[i + 1] * a) * (1 - b) + (g[i + foot.w] * (1 - a) + g[i + foot.w + 1] * a) * b;
  for (let y = 1; y < h - 1; y++) {
    const Y = y0 + (y + 0.5) / u, soil = ground ? ground.at(0, Y) * u : 0, gw = ground ? smooth(ground.from, ground.to, Y) : 0, fy = cy + y / q4, j = fy | 0, fb = fy - j;
    const from = foot ? 1 : Math.max(1, lo[y]), to = foot ? w - 2 : Math.min(w - 2, hi[y]);
    for (let x = from, o = y * w + from; x <= to; x++, o++) {
      let wood = A[o];
      if (ground) {
        // the soil lies against it, unevenly
        if (wood > 0) {
          let up = (H[o] - soil) / u;
          if (up < 0.004) {
            if (up < -0.003) wood = 0;
            else { const X = x0 + (x + 0.5) / u; up += 0.0011 * N(X * 360, Y * 360) + 0.0004 * N(X * 700 + 7, Y * 700); wood *= smooth(-0.0004, 0.0012, up); }
          }
        }
        if (wood <= 0.004) {                                         // the soil, shaded by the wood on it
          const fx = cx + x / q4, i = fx | 0, k = j * foot.w + i;
          if (foot.near[k] < 1e-5) { if (foot.near[k + 1] < 1e-5) x += 3, o += 3; continue; }
          if (Y < ground.edge(x0 + (x + 0.5) / u)) continue;
          const a = fx - i, dark = Math.max(0.62 * at(foot.sh, k, a, fb), 0.7 * smooth(0.12, 0.95, at(foot.cover, k, a, fb)));
          if (dark > 0.01) put(x, y, 0.055, 0.038, 0.026, dark);
          continue;
        }
      } else if (wood <= 0) continue;
      const id = T[o], c = D[o], l = A[o - 1] > 0 && T[o - 1] === id ? D[o - 1] : c, r = A[o + 1] > 0 && T[o + 1] === id ? D[o + 1] : c, up = A[o - w] > 0 && T[o - w] === id ? D[o - w] : c, dn = A[o + w] > 0 && T[o + w] === id ? D[o + w] : c;
      let nx = NX[o], ny = NY[o], nz = Math.sqrt(Math.max(0.0025, 1 - nx * nx - ny * ny)), sx = (r - l) * 0.5 * M[o], sy = (dn - up) * 0.5 * M[o];
      // (the relief turns the surface within its own plane: at the outline, toward the viewer or away)
      sx = sx > 1.6 ? 1.6 : sx < -1.6 ? -1.6 : sx; sy = sy > 1.6 ? 1.6 : sy < -1.6 ? -1.6 : sy;
      const turn = 1 + nx * sx + ny * sy; nx = nx * turn - sx; ny = ny * turn - sy; nz = turn > 0 ? nz * turn : 0; if (nz < 0.05) nz = 0.05;
      const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= k; ny *= k; nz *= k;
      let lit = nx * LX + ny * LY + nz * LZ, ao = (c < 0 ? 1 + 0.5 * c : 1) * (1 - 0.3 * F[o]);
      if (lit < 0) lit = 0;
      if (gw > 0) {
        const fx = cx + x / q4, i = fx | 0, a = fx - i, q = j * foot.w + i;
        ao *= 1 - gw * 0.8 * smooth(0, 0.017 * u, at(foot.mean, q, a, fb) - H[o] + 0.0035 * u);
        lit *= 1 - gw * 0.8 * at(foot.sh, q, a, fb);
      }
      const bounce = 0.75 * nx + 0.35 * ny + 0.2 * nz, v = clamp01((0.19 + 0.9 * lit + 0.13 * (bounce > 0 ? bounce : 0)) * ao);
      let cr, cg, cb;
      if (v < 0.5) { const q = v * 2; cr = d0 + (m0 - d0) * q; cg = d1 + (m1 - d1) * q; cb = d2 + (m2 - d2) * q; } else { const q = v * 2 - 1; cr = m0 + (l0 - m0) * q; cg = m1 + (l1 - m1) * q; cb = m2 + (l2 - m2) * q; }
      if (v < 0.2) { const q = 0.45 + 2.75 * v; cr *= q; cg *= q; cb *= q; }
      // young wood is tan, old wood gray, warmer here and there; lichen on it, moss in the roots
      const Rs = R[o] * SC, e = 0.35 + 0.9 * v, kd = K[o], knob = (kd === 1 ? 1 - W2[o] : 0) + (W2[o] > 0 && K2[o] === 1 ? W2[o] : 0);
      const tint = (t, m) => { cr += (t[0] * e - cr) * m; cg += (t[1] * e - cg) * m; cb += (t[2] * e - cb) * m; };
      if (kd !== 1) {
        if (kd === 0 && Rs < 0.017) tint(C.young, 0.62 * (1 - smooth(0.005, 0.017, Rs)));
        const pn = P[o];
        if (pn > 0.28) tint(C.lichen, 0.3 * smooth(0.28, 0.8, pn) * (kd === 2 ? 0.6 : smooth(0.012, 0.04, Rs)));
        else if (pn < -0.2) tint(C.warm, 0.32 * smooth(-0.2, -0.8, pn));
        if (kd === 2 && c < -0.2 && pn < -0.1) tint(C.moss, 0.26 * smooth(0.1, 0.6, -pn) * smooth(0.2, 0.7, -c));
      }
      if (knob > 0) tint(C.knob, 0.55 * knob);
      put(x, y, cr, cg, cb, wood);
    }
  }
  if (!any) return null;
  return img;
}

// ---------------------------------------------------------------- the tubes
// a line of points as a tube to paint: kind 0 wood, 1 a knob, 2 a root; z(s, i): how near the
// viewer its middle lies; k: how softly it runs into what it meets (units; or k(s, i))
export function woodTube(t, kind, k, z = () => 0) {
  const n = t.pts.length, pts = new Array(n), kf = typeof k === 'function' ? k : () => k;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const [x, y] = t.pts[i], r = t.r[i];
    pts[i] = [x, y, r, z(t.s[i], i), t.s[i], 0, kf(t.s[i], i)];
    if (x - r < x0) x0 = x - r; if (x + r > x1) x1 = x + r; if (y - r < y0) y0 = y - r; if (y + r > y1) y1 = y + r;
  }
  // how sharply it bends at each point: how far its pieces must run on into each other there
  for (let i = 1; i < n - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[3] - a[3], vx = c[0] - b[0], vy = c[1] - b[1], vz = c[3] - b[3];
    const l = Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz)) || 1e-12, turn = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / l)));
    b[5] = Math.min(1.2, 0.03 + Math.tan(Math.min(1.45, turn / 2)) * 1.15 + Math.abs(c[2] - a[2]) / b[2] * 0.4);
  }
  // and the way it runs there: along the page (7, 8), and toward the viewer (9)
  for (let i = 0; i < n; i++) {
    const a = pts[i ? i - 1 : 0], c = pts[i < n - 1 ? i + 1 : i], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[3] - a[3], l = Math.hypot(dx, dy) || 1e-9;
    pts[i][7] = dx / l; pts[i][8] = dy / l; pts[i][9] = dz / Math.hypot(l, dz);
  }
  return { kind, pts, ph: t.ph ?? (t.seed % 97) / 10, box: { x0: x0 - 0.002, x1: x1 + 0.002, y0: y0 - 0.002, y1: y1 + 0.002 } };
}

// the wood of the parts of the tree (tree.js, grown()), in the order it is drawn: the trunk, the
// limbs, each with its shoots and the knobs on them; and, at the tree's foot, the roots (roots.js)
export const woodOf = (g, parts, foot) => [...parts.flatMap((p) => (p.wood ||= woodOfPart(g, p))), ...(foot ? g.foot.grown().wood : [])];

function woodOfPart(g, { limb: b, knobs }) {
  // (seen from a little above, the trunk leans away as it rises from the ground, less and less)
  const lean = (y) => { const d = Math.min(0.8, g.yG - y); return g.foot.tilt * (d - d * d / 1.6); }, out = [];
  let depth = (k) => lean(k.y);                                // how near the viewer the wood lies where a knob stands on it
  if (b) {
    // a limb starts deep in the trunk and comes out of it to its side, a little toward the
    // viewer or away; so do the shoots, out of the limb
    const z0 = lean(b.y), z = (s) => { const e = smooth(0, 1.25 * b.rt, s); return z0 + b.rt * (b.toward * e - 0.75 * (1 - e)); };
    const zs = (t, s) => z(t.at) + t.pr * (0.12 - 0.8 * (1 - smooth(0, 1.4 * t.pr, s)));
    out.push(woodTube(b.main, 0, Math.min(0.75 * b.main.r[0], 0.5 * b.rt), z));
    for (const t of b.shoots) out.push(woodTube(t, 0, 0.6 * t.r[0], (s) => zs(t, s)));
    depth = (k) => (k.t === b.main ? z(k.s) : zs(k.t, k.s));
  } else out.push(woodTube({ ...g.trunk, ph: 0 }, 0, 0, (_, i) => lean(g.trunk.pts[i][1])));
  for (const k of knobs) {
    // (one on the far side is out of sight, unless it stands out past the wood's edge: leaves grow from it)
    if (k.z < -0.55 && Math.abs(k.ax * k.dy - k.ay * k.dx) * k.len < k.rr - 0.2 * k.w) continue;
    const n = 6, pts = [], r = [], s = [], out1 = (k.rr + k.len) * k.z, z0 = depth(k);
    for (let i = 0; i <= n; i++) {
      const q = i / n;
      pts.push([k.x + k.ax * k.len * q, k.y + k.ay * k.len * q]); s.push(k.len * q);
      r.push(k.w / 2 * (1.3 - 0.36 * Math.min(1, q / 0.45) + 0.16 * q * q));
    }
    out.push(woodTube({ pts, r, s, seed: k.seed }, 1, 0.42 * k.w, (ss, i) => z0 + out1 * (i / n) * 0.92));
  }
  return out;
}
