/*
 * roots.js: the roots of the ginkgo of "Things to do in life". The trunk's foot widens into
 * thick roots, which start as ribs on the trunk, bend out over the ground and wind away from
 * it, forking and thinning, some climbing over others, until each sinks into the soil; and
 * among them, further out, run the ones that write the core, in a single-stroke script
 * (hershey.js), fed from both sides by the rest. tree.js grows them (growRoots), wood.js
 * paints them, ground.js the soil they lie on.
 *
 * Built on code ported from florilegium (https://github.com/kevinraymond/florilegium):
 * the random generator and noise (ink.js).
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
 *   Oklab / OKLCH: Björn Ottosson, 2020, public domain.
 *
 * Lengths in units of the page's width. The ground is a plane seen from 30 degrees above. A
 * place on it is (X, Z): X across the page, Z toward the viewer, 0 at the trunk's middle; h is
 * the height above it. It is drawn at (X, yG + SIN Z - COS h) on the page, and lies
 * COS Z + SIN h near the viewer.
 */

import { fbm1 } from './ink.js?v=3';
import { RAD, lerp, clamp01, smoothstep, norm, spline, tube } from './geom.js?v=3';
import { SCRIPT } from './hershey.js?v=3';
import { woodTube } from './wood.js?v=3';

const SIN = 0.5, COS = Math.sqrt(1 - SIN * SIN), COT = COS / SIN;

// the core's words, a line each, the nearer lines a little larger (on a phone, in four lines). TUNE
const LINES = ['Fulfill my purpose', 'to the best', 'of my ability'];
const LINES_NARROW = ['Fulfill my', 'purpose', 'to the best', 'of my ability'];
const F = {
  span: 0.8,        // the widest line, across the page
  grow: 1.07,       // each line this much larger than the one behind it
  flat: 0.86,       // the letters this much flatter than they are wide
  gap: 0.018,       // from one line's descenders to the next one's ascenders
  top: 0.215,       // from the trunk's foot to the first line's ascenders
  root: 0.0050,     // a letter's root's radius, in the first line (the others' grow with it)
  horizon: 0.085,   // the ground's far edge, above the trunk's foot
  below: 0.075,     // the soil below the last line
  main: 13,         // the thick roots
  tangle: 34,       // the smaller ones winding over and between them
  fine: 90,         // the finest
};
const DS = 0.0034;                                               // a root is laid in steps this long

// ---------------------------------------------------------------- how high the wood lies
// over the ground so far, by the place on it: a root laid later can climb over what is there
class Relief {
  constructor(x0, x1, z0, z1, c) {
    Object.assign(this, { x0, z0, c, nx: Math.ceil((x1 - x0) / c), nz: Math.ceil((z1 - z0) / c) });
    this.h = new Float32Array(this.nx * this.nz);
  }
  lay(P) {
    const { c, nx, nz } = this;
    for (const [X, Z, h, r] of P) {
      if (h + r <= 0) continue;
      const i0 = Math.max(0, Math.floor((X - r - this.x0) / c)), i1 = Math.min(nx - 1, Math.floor((X + r - this.x0) / c));
      const j0 = Math.max(0, Math.floor((Z - r - this.z0) / c)), j1 = Math.min(nz - 1, Math.floor((Z + r - this.z0) / c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = this.x0 + (i + 0.5) * c - X, dz = this.z0 + (j + 0.5) * c - Z, d2 = r * r - dx * dx - dz * dz;
        if (d2 <= 0) continue;
        const t = h + Math.sqrt(d2), k = j * nx + i;
        if (t > this.h[k]) this.h[k] = t;
      }
    }
  }
  at(X, Z) {
    const i = Math.floor((X - this.x0) / this.c), j = Math.floor((Z - this.z0) / this.c);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 0 : this.h[j * this.nx + i];
  }
}

// ---------------------------------------------------------------- the roots
// the trunk's foot: its middle x, the ground y, its radius there (rAt: its radius up the page).
// What is laid out at once: the ground and how far down the page it goes; the roots
// themselves, and the leaves fallen among them, grow when they are first asked for: grown()
export function growRoots(r, o) {
  const { x, y, r: rF, narrow } = o, R = { main: r.fork(), tangle: r.fork(), words: r.fork(), noise: r.fork(), feed: r.fork() };
  const lines = narrow ? LINES_NARROW : LINES, top = y + (narrow ? 0.3 : F.top), span = narrow ? 0.9 : F.span;
  // the ground: its far edge rises a little behind the trunk, as a mound
  const yH = y - F.horizon, edgeN = fbm1(R.noise.fork(), 3);
  const horizon = (u) => yH + 0.05 * Math.min(1, ((u - x) / 0.6) ** 2) + 0.005 * edgeN(u * 9);
  const foot = { x, y, rF, yH, horizon, bottom: lineBottom(top, lines, span) + F.below, at: (u, v) => (v - y) * COT, tilt: SIN / COS };
  let all = null;
  foot.grown = () => (all ||= spread(R, foot, { ...o, words: writeWords(R.words, 0.5, top, lines, span) }));
  return foot;
}

function spread(R, foot, { x: xc, y: yG, r: rF, rAt, narrow, words }) {
  const { yH, horizon, bottom } = foot, seedOf = (q) => (q.u() * 4294967295) >>> 0;

  // where the letters are, on the page: so the other roots keep clear of them
  const cell = 0.016, grid = new Map(), key = (x, y) => Math.floor(x / cell) * 65536 + Math.floor(y / cell);
  for (const w of words) for (const t of w.tubes) t.pts.forEach((p, i) => {
    if (i % 2) return;
    const k = key(p[0], p[1]), l = grid.get(k);
    if (l) l.push([p[0], p[1], t.r[i]]); else grid.set(k, [[p[0], p[1], t.r[i]]]);
  });
  const nearLetter = (x, y, pad) => {
    const n = Math.ceil(pad / cell), cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const l = grid.get((cx + i) * 65536 + cy + j);
      if (l) for (const [px, py, pr] of l) { const d = pr + pad, dx = px - x, dy = py - y; if (dx * dx + dy * dy < d * d) return true; }
    }
    return false;
  };

  // ------------------------------------------------ laying a root: P is its line, [X, Z, h, r]
  const relief = new Relief(-0.12, 1.12, -0.4, (bottom - yG) / SIN + 0.1, 0.003), wood = [], laid = [];
  const lay = (P, seed, k) => {
    if (P.length < 4) return null;
    const pts = [], rr = [], s = [], d = [];
    P.forEach(([X, Z, h, r0], i) => {
      pts.push([X, yG + SIN * Z - COS * h]); rr.push(Math.max(0.0004, r0)); d.push(COS * Z + SIN * h);
      s.push(i ? s[i - 1] + Math.hypot(X - P[i - 1][0], Z - P[i - 1][1], h - P[i - 1][2]) : 0);
    });
    const t = { pts, r: rr, s, L: s[s.length - 1], seed, P };
    wood.push(woodTube(t, 2, k, (_, i) => d[i]));
    relief.lay(P); laid.push(t);
    return t;
  };
  // a root's line again in even steps, the longer the thicker it is, with no bend tighter than
  // it is thick, and its thickness and height changing smoothly
  const even = (P, r0) => {
    const step = Math.max(DS * 0.8, r0 * 0.7), S = [0];
    for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    const L = S[S.length - 1], n = Math.max(6, Math.round(L / step)), w = Math.max(1, Math.round(1.15 * r0 / step));
    let Q = [];
    for (let i = 0, k = 0; i <= n; i++) {
      const s = L * i / n;
      while (k < S.length - 2 && S[k + 1] < s) k++;
      const t = (s - S[k]) / ((S[k + 1] - S[k]) || 1);
      Q.push([0, 1, 2, 3].map((c) => lerp(P[k][c], P[k + 1][c], t)));
    }
    for (let pass = 0; pass < 2; pass++) {
      Q = Q.map((p, i) => { const m = Math.min(w, i, n - i), a = [0, 0, 0, 0]; for (let j = i - m; j <= i + m; j++) for (let c = 0; c < 4; c++) a[c] += Q[j][c]; return a.map((v) => v / (2 * m + 1)); });
    }
    Q.step = L / n;
    return Q;
  };
  // it goes under the soil at its end, over a length of about `d` (and, `both`, comes out of it)
  const sink = (P, d, both) => {
    let L = 0; const s = P.map((p, i) => (L += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0));
    P.forEach((p, i) => { p[2] -= (p[3] * 1.9 + 0.001) * Math.max(smoothstep(L - d, L, s[i]) ** 1.4, both ? 1 - smoothstep(0, d, s[i]) : 0); });
  };

  // a root running over the ground from (X, Z), heading `a` (0: to the viewer, + to the right):
  // it winds, thins, bobs up and down, and forks; where it nears a letter it goes under
  const run = (q, { X, Z, h: h0, a, r: r0, len, gen = 0, wind = 0.5, pre = [], fork = 1, over = false, pull = 0, rp = 0 }) => {
    let P = pre.map((p) => [...p]);
    const turn = fbm1(q.fork(), 2), bob = fbm1(q.fork(), 2), knot = fbm1(q.fork(), 2), kids = [];
    const o1 = q.range(0, 50), t0 = turn(o1), fr = Math.max(6, Math.min(24, 0.062 / r0)), out = Math.max(rp, r0) * 1.5;
    let d = 0, r1 = r0, next = q.range(0.03, 0.08), side = q.chance(0.5) ? 1 : -1;
    if (!pre.length) P.push([X, Z, h0 ?? r0 * 0.3, r0]);
    while (d < len) {
      const f = d / len;
      let way = a + pull * f + wind * (turn(o1 + d * fr) - t0) * smoothstep(0, 0.4 / fr, d);
      // (it keeps to the ground: along its far edge, not over it)
      if (yG + SIN * Z < horizon(X) + 0.02 && Math.cos(way) < 0.1) way = Math.sign(Math.sin(way) || 1) * 1.47;
      X += Math.sin(way) * DS; Z += Math.cos(way) * DS; d += DS;
      // it narrows fast where it leaves the trunk, then slowly
      const rr = r1 * (gen ? 1 - 0.76 * f ** 1.1 : 0.4 * Math.exp(-d / 0.085) + 0.6 * (1 - 0.78 * f)), y = yG + SIN * Z;
      if (X < -0.1 || X > 1.1 || y > bottom + 0.01 || (!pre.length && (X - xc) ** 2 + Z * Z < (rF * 1.12) ** 2) || (y > yG + 0.06 && nearLetter(X, y, rr + 0.007))) break;
      P.push([X, Z, rr * (0.28 + 0.62 * bob(d * 8 + 3)) + (h0 !== undefined && !pre.length ? (h0 - rr * 0.3) * (1 - smoothstep(out * 0.6, out * 2, d)) : 0), rr * (1 + 0.2 * knot(d * 24 + 9))]);
      if (fork && gen < 3 && d > next && f < 0.86 && rr > 0.0032) {
        side = q.chance(0.72) ? -side : side;
        const rk = rr * q.range(0.5, 0.82);
        kids.push({ X, Z, a: way + side * q.range(24, 52) * RAD, r: rk, len: (len - d) * q.range(0.6, 1.05), gen: gen + 1, wind: wind * 1.12, rp: rr });
        r1 *= q.range(0.86, 0.95);
        next = d + q.range(0.035, 0.095) * (1 + gen * 0.3);
      }
    }
    if (P.length < 8) return;
    P = even(P, r0);
    if (over) drape(P, out);
    sink(P, Math.min(0.09, Math.max(0.025, 9 * P[P.length - 1][3] + 0.012)));
    // it runs softly into what it grows out of, and meets what it crosses with a crease
    const soft = pre.length ? r0 * 0.62 : r0 * 0.7, L0 = pre.length ? 0.12 : out * 2.2;
    lay(P, seedOf(q), (s) => 0.0008 + r0 * 0.1 + soft * (1 - smoothstep(L0 * 0.4, L0, s)));
    for (const k of kids) {
      // (from where the root lies now, evened and lifted)
      const p = P.reduce((m, c) => ((c[0] - k.X) ** 2 + (c[1] - k.Z) ** 2 < (m[0] - k.X) ** 2 + (m[1] - k.Z) ** 2 ? c : m));
      if (p[2] + p[3] * 0.4 > 0) run(q, { ...k, X: p[0], Z: p[1], h: p[2] });
    }
  };
  // lift a root over what lies in its way
  const drape = (P, out) => {
    const n = P.length, up = new Float64Array(n), top = P.map(([X, Z, , r1]) => Math.max(relief.at(X, Z), relief.at(X + r1 * 0.6, Z), relief.at(X - r1 * 0.6, Z), relief.at(X, Z + r1 * 0.6), relief.at(X, Z - r1 * 0.6)));
    const w = Math.max(3, Math.round(P[0][3] * 2.6 / P.step));
    for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) m = Math.max(m, top[j] * (1 - Math.abs(j - i) / (w + 1)) ** 0.35); up[i] = m; }
    for (let i = 0; i < n; i++) {
      let s = 0, k = 0;
      for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { s += up[j]; k++; }
      const e = smoothstep(out * 0.9, out * 2.4, i * P.step), t = s / k > 0.0006 ? s / k + P[i][3] * 0.1 : -1;
      if (t > P[i][2]) P[i][2] = lerp(P[i][2], t, e);
    }
  };

  // ------------------------------------------------ the thick roots: ribs down the trunk's
  // foot, all round its near side, then out over the ground; the ones to the sides run far
  {
    const q = R.main, n = F.main, order = [];
    for (let i = 0; i < n; i++) order.push(i);
    for (const i of order) {
      const deg = lerp(-108, 108, (i + 0.5) / n) + q.sym(6), a = deg * RAD, sa = Math.sin(a), ca = Math.cos(a), aside = Math.abs(sa);
      const r0 = rF * q.range(0.2, 0.33) * (i % 2 ? 1 : 0.82), h0 = q.range(0.055, 0.13) + r0 * 1.2, w = q.range(0.045, 0.08) + r0 * 0.7;
      const rT = rAt(yG - COS * h0), pre = [];
      // down the trunk, and round into the ground
      for (let k = 0; k <= 16; k++) {
        const t = k / 16, e = t * 90 * RAD, h = r0 * 0.32 + (h0 - r0 * 0.32) * (1 - Math.sin(e)), rk = r0 * lerp(0.3, 1, smoothstep(0, 0.7, t));
        const p = lerp(rT, rAt(yG - COS * h), 0.8) - rk * lerp(1.15, 0.4, smoothstep(0, 0.75, t)) + w * (1 - Math.cos(e));
        pre.push([xc + sa * p, ca * p, h, rk]);
      }
      const [ex, ez] = pre[pre.length - 1], len = lerp(0.24, narrow ? 0.7 : 0.52, smoothstep(0.35, 0.95, aside)) * q.range(0.85, 1.12);
      // the side ones bend round to the viewer, the near ones out to their side
      run(q, { X: ex, Z: ez, a, r: r0, len, pre, wind: 0.62, pull: aside > 0.75 ? -Math.sign(sa) * q.range(0.12, 0.5) : Math.sign(sa || 1) * q.range(0, 0.3) });
    }
  }

  // ------------------------------------------------ the words' roots, and the ones that feed
  // them: down each side of the page a root, from which one runs in to each line's first
  // letter, and to which each line's last letter runs out
  for (const w of words) for (const t of w.tubes) layLetter(t);
  function layLetter(t) {
    const P = t.pts.map(([x, y], i) => { const h = t.r[i] * 0.42 + (t.lift ? t.lift[i] : 0); return [x, (y - yG + COS * h) / SIN, h, t.r[i]]; });
    const L = lay(P, t.seed, () => F.root * 0.16);
    if (L) L.letter = true;
  }
  const onPage = (ctrl, rf, seed, o = {}) => {
    const t = tube(spline(ctrl, 8), DS, rf, 'root', seed), q = R.feed, bob = fbm1(q.fork(), 2), way = fbm1(q.fork(), 2), knot = fbm1(q.fork(), 2);
    const P = t.pts.map(([x, y], i) => {
      const s = t.s[i], free = Math.min(smoothstep(0, 0.05, s), smoothstep(0, 0.05, t.L - s)), rr = t.r[i] * (1 + 0.2 * knot(s * 24));
      const a = t.pts[Math.max(0, i - 1)], b = t.pts[Math.min(t.pts.length - 1, i + 1)], [dx, dy] = norm(b[0] - a[0], b[1] - a[1]), k = 0.011 * way(s * 8) * free;
      const h = rr * (0.35 + 0.5 * bob(s * 9) * free);
      return [x - dy * k, (y + dx * k - yG + COS * h) / SIN, h, rr];
    });
    if (o.sink) sink(P, o.sink);
    return lay(P, seed, (s) => 0.0008 + t.r[0] * (0.1 + 0.6 * (1 - smoothstep(0.008, 0.03, s))));
  };
  if (!narrow) {
    const q = R.feed, y = words.lines.map((l) => l.base), of = (i) => words.filter((w) => w.line === i);
    const nearest = (x, yy, rMin) => {                           // the point of a root laid so far nearest (x, yy)
      let from = null, bd = Infinity;
      for (const t of laid) if (!t.letter) t.P.forEach((p, i) => { if (p[3] < rMin || p[2] < 0 || i < 20) return; const d = Math.hypot(t.pts[i][0] - x, t.pts[i][1] - yy); if (d < bd) { bd = d; from = t.pts[i]; } });
      return from || [x, yy];
    };
    const branch = (t, f, turn, len, rr) => { const i = Math.floor(f * (t.P.length - 1)), [X, Z, h, r1] = t.P[i], [X0, Z0] = t.P[Math.max(0, i - 3)]; run(q, { X, Z, h, a: Math.atan2(X - X0, Z - Z0) + turn * RAD, r: r1 * rr, len, wind: 1.15, gen: 1, rp: r1 }); };
    // on the left: down past the first line, into its F; on, to the second line; and to the third
    const a0 = nearest(0.17, yG + 0.08, 0.0058), e0 = of(0)[0].enter, e1 = of(1)[0].enter, e2 = of(2)[0].enter;
    const L = onPage([a0, [0.112, yG + 0.125], [0.066, y[0] - 0.075], [0.058, y[0] - 0.01], [0.082, y[0] + 0.05], [0.07, y[1] - 0.035], [0.104, y[1] + 0.02], [0.118, y[2] - 0.075], [e2[0] - 0.055, e2[1] - 0.036], [e2[0] - 0.012, e2[1] - 0.012], e2], (s, l) => lerp(0.0092, F.root * 0.86, (s / l) ** 0.8), seedOf(q));
    const at = (t, yy) => t.pts.reduce((m, p) => (Math.abs(p[1] - yy) < Math.abs(m[1] - yy) ? p : m));
    const j0 = at(L, y[0] - 0.066), j1 = at(L, y[1] - 0.05);
    onPage([j0, [j0[0] + 0.012, j0[1] + 0.022], [e0[0] - 0.012, e0[1] - 0.012], e0], (s, l) => lerp(0.005, F.root * 0.8, s / l), seedOf(q));
    onPage([j1, [j1[0] + 0.03, j1[1] + 0.024], [lerp(j1[0], e1[0], 0.42), e1[1] - 0.004], [lerp(j1[0], e1[0], 0.74), e1[1] + 0.012], e1], (s, l) => lerp(0.0052, F.root * 0.78, s / l), seedOf(q));
    branch(L, 0.3, 62, 0.13, 0.62); branch(L, 0.56, 58, 0.16, 0.6); branch(L, 0.7, -64, 0.12, 0.6); branch(L, 0.86, 42, 0.2, 0.7);
    // on the right: the lines' last letters run out, to a root of their own, thinning as it goes down
    const b0 = nearest(0.86, yG + 0.09, 0.0058), z0 = of(0).slice(-1)[0].leave, z1 = of(1).slice(-1)[0].leave, z2 = of(2).slice(-1)[0].leave;
    const M = onPage([b0, [0.915, yG + 0.15], [0.944, y[0] - 0.07], [0.932, y[0] - 0.006], [0.953, y[0] + 0.06], [0.921, y[1] - 0.012], [0.93, y[1] + 0.05], [0.9, y[2] - 0.045], [0.918, y[2] + 0.02], [0.905, y[2] + 0.07]], (s, l) => lerp(0.0084, 0.003, (s / l) ** 0.9), seedOf(q), { sink: 0.05 });
    const m0 = at(M, y[0] - 0.022), m1 = at(M, y[1] - 0.052), m2 = at(M, y[2] - 0.052);
    onPage([m0, [lerp(m0[0], z0[0], 0.4), lerp(m0[1], z0[1], 0.5) + 0.004], [z0[0] + 0.01, z0[1] - 0.002], z0], (s, l) => lerp(0.0046, F.root * 0.76, s / l), seedOf(q));
    onPage([m1, [m1[0] - 0.03, m1[1] + 0.02], [lerp(m1[0], z1[0], 0.45), z1[1] - 0.012], [lerp(m1[0], z1[0], 0.76), z1[1] + 0.008], z1], (s, l) => lerp(0.0046, F.root * 0.76, s / l), seedOf(q));
    onPage([m2, [m2[0] - 0.024, m2[1] + 0.026], [z2[0] + 0.022, z2[1] + 0.006], z2], (s, l) => lerp(0.0042, F.root * 0.76, s / l), seedOf(q));
    branch(M, 0.24, 50, 0.12, 0.62); branch(M, 0.5, 46, 0.12, 0.62); branch(M, 0.68, -40, 0.13, 0.7);
  }

  // ------------------------------------------------ the tangle: smaller roots off the thick
  // ones, round the foot, winding over and between them
  {
    const q = R.tangle, from = laid.filter((t) => !t.letter && t.P[0][3] > 0.009);
    for (let k = 0; k < F.tangle; k++) {
      const t = from[Math.floor((k + q.u()) / F.tangle * from.length)], i = Math.floor(q.range(0.1, 0.7) * (t.P.length - 1)), [X, Z, h, rr] = t.P[i], [X0, Z0] = t.P[Math.max(0, i - 3)];
      if (h > rr * 1.4 || h < 0) continue;
      run(q, { X, Z, h, a: Math.atan2(X - X0, Z - Z0) + (q.chance(0.5) ? 1 : -1) * q.range(25, 85) * RAD, r: Math.min(rr * 0.6, q.range(0.0036, 0.0086)), len: q.range(0.14, 0.42), wind: 0.8, gen: 1, over: true, rp: rr });
    }
  }
  // the finest, off the others, everywhere
  {
    const q = R.tangle, from = laid.filter((t) => !t.letter && t.L > 0.06);
    for (let k = 0; k < F.fine; k++) {
      const t = q.pick(from), i = Math.floor(q.range(0.3, 0.95) * (t.P.length - 1)), [X, Z, h, rr] = t.P[i], [X0, Z0] = t.P[Math.max(0, i - 3)];
      if (h + rr < 0) continue;
      run(q, { X, Z, h: h * 0.7, a: Math.atan2(X - X0, Z - Z0) + (q.chance(0.5) ? 1 : -1) * q.range(25, 80) * RAD, r: Math.min(rr * 0.6, q.range(0.0014, 0.0032)), len: q.range(0.035, 0.13), wind: 1, fork: 0, gen: 3, rp: rr });
    }
  }

  // ------------------------------------------------ the leaves that have fallen: thick round the
  // tree, thinner further off, some under the roots and some on them, none on a word
  const fallen = [], under = [];
  {
    const q = R.feed;
    for (let k = 0; k < (narrow ? 90 : 330); k++) {
      const x = q.range(-0.02, 1.02), y = yG + lerp(-F.horizon + 0.012, bottom - yG, q.u() ** 1.25), off = Math.hypot(x - xc, (y - yG) / 0.8);
      const R0 = q.range(0.0205, 0.0285) * (narrow ? 1.7 : 1) * lerp(0.72, 1.06, clamp01((y - yH) / (bottom - yH)));
      const l = { x, y, a: q.range(0, 2 * Math.PI), R: R0, pose: q.int(0, 9), stage: q.chance(0.86) ? 'gold' : 'turning', v: q.u(), ripe: q.range(0.6, 1), flat: q.range(0.52, 0.74), turn: q.sym(0.35), w: R0 * 0.045, long: R0 * q.range(0.7, 1.15), bend: q.sym(0.5) };
      if (!q.chance(1.05 - off * 1.15) || y < horizon(x) + 0.012 || (Math.abs(x - xc) < rF * 1.5 && y < yG + 0.045) || nearLetter(x, y, R0 * 0.95)) continue;
      (q.chance(0.4) ? under : fallen).push(l);
    }
    for (const a of [under, fallen]) a.sort((m, n) => m.y - n.y);
  }

  return { wood, words, fallen, under };
}

// ---------------------------------------------------------------- the words
// the core, in lines: each glyph's strokes laid out, joined into one root where one stroke
// runs on into the next (as the script's letters do), smoothed, swelling and narrowing as a
// root does, thicker on the downstrokes as a pen's would be; where it crosses itself, the
// later part climbs over the earlier
// (first how wide each line is, and so how large its letters: s, a glyph's unit)
function sizes(texts, span) {
  const lines = texts.map((text, i) => { let adv = 0; for (const ch of text) adv += SCRIPT[ch][1] - SCRIPT[ch][0]; return { text, adv, k: F.grow ** i }; });
  const s0 = span / Math.max(...lines.map((l) => l.adv * l.k));
  for (const l of lines) l.s = s0 * l.k;
  return { lines, s0 };
}
const lineBottom = (y, texts, span) => { for (const l of sizes(texts, span).lines) y += 33 * l.s * F.flat + F.gap; return y - F.gap; };
function writeWords(r, cx, yTop, texts, span) {
  const { lines, s0 } = sizes(texts, span), words = [];
  let y = yTop;
  lines.forEach((l, li) => {
    const s = l.s, f = F.flat, base = y + 21 * s * f;
    let x = cx - l.adv * s / 2, word = null;
    for (const ch of l.text) {
      const [L, Rt, strokes] = SCRIPT[ch];
      if (ch === ' ') { word = null; x += (Rt - L) * s; continue; }
      if (!word) { word = { line: li, s, base, strokes: [], text: '' }; words.push(word); }
      word.text += ch;
      for (const st of strokes) word.strokes.push(st.map(([gx, gy]) => [x + (gx - L) * s, base + (gy - 9) * s * f]));
      x += (Rt - L) * s;
    }
    l.top = y; l.base = base;
    y = base + 12 * s * f + F.gap;
  });
  words.lines = lines;
  for (const w of words) {
    // a stroke that starts where the last ended runs on as one root; where the pen turns back
    // sharply, one ends and the next begins
    const joined = [];
    for (const st of w.strokes) {
      const last = joined[joined.length - 1], e = last && last[last.length - 1];
      if (e && Math.hypot(e[0] - st[0][0], e[1] - st[0][1]) < w.s * 0.5) last.push(...st.slice(1).map((p) => [...p]));
      else joined.push(st.map((p) => [...p]));
    }
    for (let k = 0; k < joined.length; k++) {
      const p = joined[k];
      if (Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])) < w.s * 1.5) continue;
      for (let i = 1; i < p.length - 1; i++) {
        const [ax, ay] = norm(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), [bx, by] = norm(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
        if (ax * bx + ay * by < -0.35) { joined.splice(k + 1, 0, p.slice(i).map((q) => [...q])); p.length = i + 1; break; }
      }
    }
    const rL = F.root * (s0 / 0.00335) * (w.s / s0) ** 0.6;
    w.tubes = joined.map((pts) => {
      const xs = pts.map((p) => p[0]), wide = Math.max(...xs) - Math.min(...xs);
      if (wide < w.s * 1.5) { const mx = xs.reduce((a, b) => a + b) / xs.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length; pts = [[mx - w.s * 0.5, my + w.s * 0.7], [mx, my], [mx + w.s * 0.5, my - w.s * 0.7]]; }
      const n = pts.length, short = n <= 2, wob = fbm1(r.fork(), 2), way = fbm1(r.fork(), 2);
      const curve = n > 2 ? spline(pts, 6) : [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2 - w.s * 0.25], pts[1]];
      const t = tube(curve, wide < w.s * 1.5 ? 0.0009 : 0.0022, () => 0, 'root', (r.u() * 4294967295) >>> 0);
      t.r = t.pts.map((p, i) => {
        const a = t.pts[Math.max(0, i - 1)], b = t.pts[Math.min(t.pts.length - 1, i + 1)], [, dy] = norm(b[0] - a[0], b[1] - a[1]), end = Math.min(t.s[i], t.L - t.s[i]);
        return rL * (short ? 0.84 : 0.8 + 0.3 * clamp01(dy)) * (wide < w.s * 1.5 ? 1.15 : 0.5 + 0.5 * smoothstep(0, 0.016, end)) * (1 + 0.2 * wob(t.s[i] * 45));
      });
      // (it wavers a little, as a root does)
      t.pts = t.pts.map((p, i) => [p[0] + rL * 0.3 * way(t.s[i] * 50), p[1] + rL * 0.3 * way(t.s[i] * 50 + 40)]);
      return t;
    });
    // where one part crosses another, the later one lies on top
    const done = [];
    for (const t of w.tubes) t.dir = t.pts.map((p, i) => { const a = t.pts[Math.max(0, i - 2)], b = t.pts[Math.min(t.pts.length - 1, i + 2)]; return norm(b[0] - a[0], b[1] - a[1]); });
    for (const t of w.tubes) {
      t.lift = new Array(t.pts.length).fill(0);
      const all = [...done, t];
      for (let i = 0; i < t.pts.length; i++) {
        let up = 0;
        for (const o of all) for (let j = 0; j < o.pts.length; j += 1) {
          if (o === t && j > i - 24) break;
          const dx = o.pts[j][0] - t.pts[i][0], dy = o.pts[j][1] - t.pts[i][1], d2 = dx * dx + dy * dy, m = 3 * rL;
          if (d2 > m * m) continue;
          const a = o.dir[j], b = t.dir[i], x = Math.abs(a[0] * b[1] - a[1] * b[0]);      // how squarely they cross
          if (x > 0.35) up = Math.max(up, (1 - smoothstep(0.5 * rL, m, Math.sqrt(d2))) * smoothstep(0.35, 0.7, x));
        }
        t.lift[i] = up * rL * 1.05;
      }
      // (no kinks in the lift; nor where it only starts from the other)
      const l = t.lift, w2 = 6;
      t.lift = l.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - w2); j <= Math.min(l.length - 1, i + w2); j++) { s += l[j]; k++; } return (s / k) * smoothstep(0.004, 0.016, Math.min(t.s[i], t.L - t.s[i])); });
      done.push(t);
    }
  }
  // where each line's first letter is entered, and its last left, by the roots that feed them
  for (const w of words) {
    const firsts = w.tubes.map((t) => t.pts[0]), lasts = w.tubes.map((t) => t.pts[t.pts.length - 1]);
    // (an F through the curl at its foot, the others where the pen sets down)
    w.enter = w.text[0] === 'F' ? w.tubes[0].pts.concat(...w.tubes.slice(1).map((t) => t.pts)).filter((p) => p[1] > w.base - 6 * w.s).reduce((a, b) => (b[0] < a[0] ? b : a)).slice() : firsts.reduce((a, b) => (b[0] < a[0] ? b : a)).slice();
    w.leave = lasts.reduce((a, b) => (b[0] > a[0] ? b : a)).slice();
  }
  return words;
}
