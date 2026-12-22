/*
 * geom.js: the geometry the ginkgo of "Things to do in life" grows by: smooth curves through
 * points, a monotone curve (for the trunk's thickness), and tubes of wood (a line, its
 * radius and its length at each point), shared by tree.js and roots.js.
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
 * Lengths in units of the page's width, y down.
 */

export const RAD = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

// ---------------------------------------------------------------- curves
// a smooth monotone curve through (X[i], Y[i]) (Fritsch and Carlson): never overshoots, so
// the trunk only ever thickens down the page
export function pchip(X, Y) {
  const n = X.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(X[i + 1] - X[i]); d.push((Y[i + 1] - Y[i]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return (x) => {
    if (x <= X[0]) return Y[0];
    if (x >= X[n - 1]) return Y[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const k = (lo + hi) >> 1; if (X[k] <= x) lo = k; else hi = k; }
    const t = (x - X[lo]) / h[lo], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[lo] + (t3 - 2 * t2 + t) * h[lo] * m[lo] + (-2 * t3 + 3 * t2) * Y[hi] + (t3 - t2) * h[lo] * m[hi];
  };
}

// a smooth curve through the control points (centripetal Catmull-Rom: no loops, no cusps)
export function spline(ctrl, per = 20) {
  const n = ctrl.length, ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const Q = [ext(ctrl[0], ctrl[1]), ...ctrl, ext(ctrl[n - 1], ctrl[n - 2])];
  const out = [];
  const lt = (a, b, ta, tb, t) => { const k = tb - ta < 1e-12 ? 0 : (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  for (let i = 1; i < Q.length - 2; i++) {
    const p0 = Q[i - 1], p1 = Q[i], p2 = Q[i + 1], p3 = Q[i + 2];
    const t1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-6;
    const t2 = t1 + (Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1e-6);
    const t3 = t2 + (Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-6);
    for (let k = 0; k < per; k++) {
      const t = t1 + (t2 - t1) * k / per;
      const A1 = lt(p0, p1, 0, t1, t), A2 = lt(p1, p2, t1, t2, t), A3 = lt(p2, p3, t2, t3, t);
      const B1 = lt(A1, A2, 0, t2, t), B2 = lt(A2, A3, t1, t3, t);
      out.push(lt(B1, B2, t1, t2, t));
    }
  }
  out.push([...ctrl[n - 1]]);
  return out;
}

// a tube of wood along the points, in even steps: pts, its radius r and length s at each
// point (rf(s, L) gives the radius), kind ('trunk', 'branch', 'twig', 'root') and seed
export function tube(points, step, rf, kind, seed) {
  const S = [0];
  for (let i = 1; i < points.length; i++) S.push(S[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const L = S[S.length - 1], n = Math.max(2, Math.round(L / step)), pts = [], s = [];
  for (let i = 0, k = 0; i <= n; i++) {
    const ss = i === n ? L : L * i / n;
    while (k < S.length - 2 && S[k + 1] < ss) k++;
    const t = (ss - S[k]) / ((S[k + 1] - S[k]) || 1);
    pts.push([lerp(points[k][0], points[k + 1][0], t), lerp(points[k][1], points[k + 1][1], t)]);
    s.push(ss);
  }
  return { pts, s, L, r: s.map((v) => rf(v, L)), kind, seed };
}

// the point, direction (along the tube) and radius at length s
export function along(t, s) {
  const { pts, s: S } = t;
  s = Math.max(0, Math.min(t.L, s));
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const q = (s - S[lo]) / ((S[hi] - S[lo]) || 1);
  const [dx, dy] = norm(pts[hi][0] - pts[lo][0], pts[hi][1] - pts[lo][1]);
  return [lerp(pts[lo][0], pts[hi][0], q), lerp(pts[lo][1], pts[hi][1], q), dx, dy, lerp(t.r[lo], t.r[hi], q)];
}
