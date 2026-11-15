/*
 * branch.js: the ginkgo branch of "Things to do in life": where everything grows
 * (the branch's line, its nodes, spur shoots and leaf clusters), and the bark,
 * painted as realistically as a canvas allows, in tiles down the page.
 *
 * Built on code ported from florilegium (https://github.com/kevinraymond/florilegium):
 * the random generator and noise (ink.js). The branch itself is drawn for
 * realism, not in florilegium's hand.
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
 * Everything is in units of the column's width, y down (the page's way).
 */

import { rng, fbm1, bezier3 } from './ink.js';
import { BOUNDS } from './ginkgo.js';

const SEED = 0x91c0b;                        // the branch (any number: another, equally fixed, one)

// the branch, in units of the column's width
export const P = {
  stemX: 0.5,       // the branch's line across the column
  leaf: 0.3,        // a goal's leaf, stalk and blade
  leafDeco: 0.26,   // the clusters before the first goal
  spur: 0.045,      // a spur shoot's length...
  spurW: 0.019,     // ...and thickness
  deco: [0.42, 0.64, 0.86],                  // the decorative clusters' nodes
  first: 1.14,      // the first goal's node
  gap: 0.32,        // between nodes, down the branch
  tail: 0.36,       // the branch below the last node
  zig: 0.014,       // the zigzag: each node leans toward its leaves
  sway: 0.012,      // and the branch sways (fbm1)
  young: 0.42,      // where along the tip the young shoot stands
  labelDx: 0.229,   // a label is placed from this point beside its node...
  labelDy: 0.19,    // ...and this far below it
  labelRight: 0.095,
  tip: 0.07,        // the growing tip's taper
  step: 0.012,      // the branch's sampling
  tile: 0.5,        // the bark's tiles, this tall
};

const RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const deg = (x, y) => Math.atan2(-y, x) * 180 / Math.PI;    // a page direction (y down) as an angle y up

// the branch's full width at arclength s: thin at the tip, woody below
export function stemW(s, Ltot) { return 0.008 + 0.026 * smoothstep(0, 1.2, s) + 0.01 * s / Ltot; }

// ---------------------------------------------------------------- the plant
// Every number is drawn from rng(SEED) in a fixed order, so the branch is the
// same on every load, at every width, and in the worker.
export function plant(nGoals) {
  const r = rng(SEED);
  const sway = fbm1(r.fork(), 3);
  const R = { bow: r.fork(), seed: r.fork(), bark: r.fork() };
  const xAt = (y, side) => P.stemX + side * P.zig + P.sway * sway(y * 1.3);

  // the nodes down the branch: the decorative clusters, then one per goal
  const main = [];
  P.deco.forEach((y, k) => main.push({ kind: 'cluster', deco: true, side: k % 2 ? 1 : -1, y }));
  for (let i = 0; i < nGoals; i++) main.push({ kind: 'cluster', goal: i, side: i % 2 ? -1 : 1, y: P.first + i * P.gap });
  main.forEach((n) => { n.x = xAt(n.y, n.side); });

  // the branch, from its tip (arclength 0) down: the tip leans a little to the
  // right above the first cluster, then the branch runs node to node, bending at each
  const pts = [];
  const J = main[0];
  const T = [P.stemX + 0.07, 0.07];
  const tipCurve = bezier3(T[0], T[1], T[0] - 0.01, T[1] + 0.12, J.x + 0.004, J.y - 0.18, J.x, J.y);
  const tipN = 32;
  for (let k = 0; k < tipN; k++) pts.push(tipCurve(k / tipN));
  const end = { x: xAt(main[main.length - 1].y + P.tail, 0), y: main[main.length - 1].y + P.tail };
  main.forEach((a, i) => {
    const b = main[i + 1] || end;
    a.index = pts.length;
    pts.push([a.x, a.y]);
    const n = Math.max(2, Math.ceil((b.y - a.y) / P.step));
    const bow = R.bow.sym(0.005);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      pts.push([lerp(a.x, b.x, t) + bow * Math.sin(Math.PI * t), lerp(a.y, b.y, t)]);
    }
  });
  pts.push([end.x, end.y]);
  // a branch bends at its nodes but has no corners: soften the line (below the tip's curve)
  for (let pass = 0; pass < 6; pass++) {
    const xs = pts.map((p) => p[0]);
    for (let i = tipN + 1; i < pts.length - 1; i++) pts[i][0] = 0.25 * xs[i - 1] + 0.5 * xs[i] + 0.25 * xs[i + 1];
  }
  main.forEach((n) => { n.x = pts[n.index][0]; });
  const S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const Ltot = S[S.length - 1];
  // the branch's direction at point i, toward its tip
  const up = (i) => (i === 0 ? norm(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1])
    : norm(pts[i - 1][0] - pts[i][0], pts[i - 1][1] - pts[i][1]));

  const nodes = [];
  // the young leaves at the very tip (from its terminal bud), and a young shoot below it
  {
    const [ux, uy] = up(0);
    nodes.push({ kind: 'tip', side: 1, index: 0, x: pts[0][0], y: pts[0][1], ax: ux, ay: uy,
      ox: pts[0][0] + ux * 0.006, oy: pts[0][1] + uy * 0.006, spurLen: 0, unit: P.leaf, turn: deg(ux, uy) });
    const i = Math.round(P.young * tipN);
    const [vx, vy] = up(i);
    const [ax, ay] = norm(vx + 0.9, vy);                     // out to the right and up
    nodes.push({ kind: 'young', side: 1, index: i, x: pts[i][0], y: pts[i][1], ax, ay,
      ox: pts[i][0] + ax * 0.024, oy: pts[i][1] + ay * 0.024, spurLen: 0.024, spurW: 0.008, unit: P.leaf, turn: deg(ax, ay) });
  }
  // a spur shoot at each node, out and up, its leaves fanning from its end
  main.forEach((n) => {
    const [ax, ay] = norm(n.side, -0.55);
    nodes.push({ ...n, ax, ay, spurLen: P.spur, spurW: P.spurW, unit: n.deco ? P.leafDeco : P.leaf,
      ox: n.x + ax * P.spur, oy: n.y + ay * P.spur });
  });
  nodes.forEach((n, k) => {
    n.s = S[n.index];
    n.seed = Math.floor(R.seed.u() * 4294967295);   // its own fork: the same leaves on every load
    // the canvas around the motif's origin (BOUNDS: for a cluster on the right; mirrored on the left)
    const [x0, x1, y0, y1] = BOUNDS[n.kind];
    const mirror = n.side < 0 && n.kind === 'cluster';
    n.box = { left: (mirror ? -x1 : x0) * n.unit, right: (mirror ? -x0 : x1) * n.unit, top: -y1 * n.unit, bottom: -y0 * n.unit };
    n.order = k;
  });

  // the bark's marks, laid out once along the whole branch so the tiles meet
  const br = R.bark;
  const fissures = [], lenticels = [], patches = [];
  // fissures: fine, then broad shallow furrows, then the bark's grain
  for (let k = 0, n = Math.round(Ltot * 180); k < n; k++) {
    fissures.push({ s0: br.range(-0.06, Ltot), len: br.range(0.03, 0.16), th: br.range(-84, 84),
      w: br.range(0.0016, 0.0042), ph: br.range(0, 200), a: br.range(0.4, 0.62) });
  }
  for (let k = 0, n = Math.round(Ltot * 30); k < n; k++) {
    fissures.push({ s0: br.range(-0.06, Ltot), len: br.range(0.08, 0.3), th: br.range(-70, 70),
      w: br.range(0.006, 0.011), ph: br.range(0, 200), a: br.range(0.12, 0.2) });
  }
  for (let k = 0, n = Math.round(Ltot * 320); k < n; k++) {
    fissures.push({ s0: br.range(-0.02, Ltot), len: br.range(0.008, 0.025), th: br.range(-86, 86),
      w: br.range(0.0009, 0.0016), ph: br.range(0, 200), a: br.range(0.18, 0.32) });
  }
  for (let k = 0, n = Math.round(Ltot * 28); k < n; k++) {
    lenticels.push({ s: br.range(0, Ltot), th: br.range(-70, 70), d: br.range(4, 10), w: br.range(0.0014, 0.0024) });
  }
  for (let k = 0, n = Math.round(Ltot * 9); k < n; k++) {
    patches.push({ s: br.range(0, Ltot), th: br.range(-75, 75), len: br.range(0.03, 0.1), wid: br.range(0.12, 0.35),
      lichen: br.chance(0.45), a: br.range(0.1, 0.22) });
  }
  const wob = fbm1(br.fork(), 2);

  const g = { pts, S, Ltot, nodes, fissures, lenticels, patches, wob };
  g.tiles = tiles(g);
  return g;
}

// the point and direction (toward the base) at arclength s
export function pointAt(g, s) {
  const { pts, S } = g;
  s = Math.max(0, Math.min(g.Ltot, s));
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const t = (s - S[lo]) / ((S[hi] - S[lo]) || 1);
  const [dx, dy] = norm(pts[hi][0] - pts[lo][0], pts[hi][1] - pts[lo][1]);
  return [lerp(pts[lo][0], pts[hi][0], t), lerp(pts[lo][1], pts[hi][1], t), dx, dy];
}
// the arclength at height y (the branch only ever runs downward)
export function sAtY(g, y) {
  const { pts, S } = g;
  if (y <= pts[0][1]) return 0;
  let lo = 0, hi = pts.length - 1;
  if (y >= pts[hi][1]) return g.Ltot;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][1] < y) lo = m; else hi = m; }
  return lerp(S[lo], S[hi], (y - pts[lo][1]) / ((pts[hi][1] - pts[lo][1]) || 1));
}

// the tiles: P.tile tall, each as wide as what grows across it
function tiles(g) {
  const out = [];
  const bottom = g.pts[g.pts.length - 1][1] + 0.04;
  for (let y0 = 0; y0 < bottom; y0 += P.tile) {
    const y1 = y0 + P.tile;
    let x0 = Infinity, x1 = -Infinity;
    const take = (x, m) => { x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); };
    g.pts.forEach((p, i) => { if (p[1] > y0 - 0.06 && p[1] < y1 + 0.06) take(p[0], stemW(g.S[i], g.Ltot) / 2 + 0.012); });
    for (const n of g.nodes) {
      if (n.y < y0 - 0.1 || n.y > y1 + 0.1) continue;
      take(n.x, 0.02); take(n.ox, (n.spurW || 0.01) + 0.012);
    }
    if (x0 < x1) out.push({ x0, x1, y0: y0 - 0.006, y1: y1 + 0.006 });     // overlapping: no seams
  }
  return out;
}

// ---------------------------------------------------------------- the bark
// The light falls from the upper left, as on the leaves. Across the branch, v runs
// from +1 (the left edge) to -1 (the right), v = sin(theta) round the cylinder;
// its lightness: a matte cylinder's, never quite black on the shadow side.
const shadeAt = (v) => {
  const th = Math.asin(Math.max(-1, Math.min(1, v)));
  return 0.28 + 0.72 * Math.max(0, 0.6 * Math.sin(th) + 0.8 * Math.cos(th));
};
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

// a closed smooth path through the points (Catmull-Rom as Béziers)
function smoothPath(ctx, pts) {
  const n = pts.length, k = 1 / 6;
  const at = (i) => pts[((i % n) + n) % n];
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
      p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
  }
  ctx.closePath();
}

// paint tile k of the bark into ctx, `unit` device px per unit
export function paintBark(ctx, { g, k, pal, unit }) {
  const t = g.tiles[k], C = pal.wood;
  ctx.setTransform(unit, 0, 0, unit, -t.x0 * unit, -t.y0 * unit);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const px = 1 / unit;                                     // a device pixel, in units
  // the stretch of branch over this tile, sampled finely
  const sa = Math.max(0, sAtY(g, t.y0 - 0.06)), sb = Math.min(g.Ltot, sAtY(g, t.y1 + 0.06));
  const near = g.nodes.filter((n) => n.y > t.y0 - 0.1 && n.y < t.y1 + 0.1);
  // the spur shoots and the young shoot, behind the branch: they come out from its side
  for (const n of near) if (n.kind !== 'tip') spur(ctx, n, C, px, n.kind === 'young');
  if (sb > sa) branch(ctx, g, C, sa, sb, px);
  // the terminal bud on the branch's tip
  for (const n of near) if (n.kind === 'tip') bud(ctx, n, C, px);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function branch(ctx, g, C, sa, sb, px) {
  const ds = 0.004;
  const N = Math.max(2, Math.ceil((sb - sa) / ds));
  const sm = [];
  for (let i = 0; i <= N; i++) {
    const s = sa + (sb - sa) * i / N;
    const [x, y, dx, dy] = pointAt(g, s);
    let hw = stemW(s, g.Ltot) / 2;
    if (s > g.Ltot - 0.012) hw *= lerp(1, 0.75, (s - (g.Ltot - 0.012)) / 0.012);   // the cut end
    sm.push({ s, x, y, nx: -dy, ny: dx, hw });               // n: the left of the way down
  }
  const at = (q, v) => [q.x + q.nx * v * q.hw, q.y + q.ny * v * q.hw];
  const band = (va, vb) => {                                 // the strip from va to vb across
    const pts = sm.map((q) => at(q, va));
    for (let i = sm.length - 1; i >= 0; i--) pts.push(at(sm[i], vb));
    ctx.beginPath(); smoothPath(ctx, pts);
  };
  const fillC = (c, a = 1, comp = 'source-over') => {
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = comp; ctx.fillStyle = rgba(c, a); ctx.fill();
  };
  // the round of it: nested strips, lit from the left, so no seams
  const peak = 0.6, K = 14;
  band(1, -1); fillC(mix(C.shadow, C.lit, shadeAt(-1)));
  for (let i = 1; i <= K; i++) { const v = lerp(-1, peak, i / K); band(1, v); fillC(mix(C.shadow, C.lit, shadeAt(v))); }
  for (let i = 1; i <= K; i++) { const v = lerp(peak, 1, i / K); band(v, 1); fillC(mix(C.shadow, C.lit, shadeAt(v))); }
  // younger toward the tip: greener, smoother
  band(1, -1);
  ctx.save();
  ctx.clip();
  const y0 = g.pts[0][1], yY = pointAt(g, 0.6)[1];
  if (sa < 0.6) {
    const yg = ctx.createLinearGradient(0, y0, 0, yY);
    yg.addColorStop(0, rgba(C.young, 0.85)); yg.addColorStop(0.5, rgba(C.young, 0.3)); yg.addColorStop(1, rgba(C.young, 0));
    ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = 1; ctx.fillStyle = yg;
    ctx.fillRect(-1, y0 - 0.1, 3, yY - y0 + 0.2);
  }
  const age = (s) => smoothstep(0.2, 0.9, s);
  // patches: lichen, and paler, weathered bark
  for (const p of g.patches) {
    if (p.s < sa - 0.1 || p.s > sb + 0.1) continue;
    const [x, y, dx, dy] = pointAt(g, p.s);
    const hw = stemW(p.s, g.Ltot) / 2, v = Math.sin(p.th * RAD);
    const cx = x - dy * v * hw, cy = y + dx * v * hw;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx)); ctx.scale(p.len, p.wid * hw * Math.cos(p.th * RAD) + px);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    const c = p.lichen ? C.lichen : C.pale, a = p.a * age(p.s);
    gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = gr; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  // fissures: fine, lengthwise, thinning toward the edges as the bark turns away
  const buckets = new Map();
  for (const f of g.fissures) {
    if (f.s0 + f.len < sa - 0.02 || f.s0 > sb + 0.02) continue;
    const dens = age(f.s0);
    if (dens <= 0.05 || (f.ph % 1) > dens) continue;        // fewer, then none, toward the tip
    const n = Math.max(2, Math.ceil(f.len / 0.006));
    const line = [];
    let wsum = 0;
    for (let i = 0; i <= n; i++) {
      const s = f.s0 + f.len * i / n;
      if (s < 0 || s > g.Ltot) continue;
      const th = (f.th + 9 * g.wob(s * 18 + f.ph)) * RAD;
      const [x, y, dx, dy] = pointAt(g, s);
      const hw = stemW(s, g.Ltot) / 2, v = Math.max(-0.995, Math.min(0.995, Math.sin(th)));
      line.push([x - dy * v * hw, y + dx * v * hw, v]);
      wsum += Math.cos(th);
    }
    if (line.length < 2) continue;
    const w = Math.max(px * 0.7, f.w * (wsum / line.length));
    const key = Math.round(w / (px * 0.5)) + ':' + Math.round(f.a * 10);
    if (!buckets.has(key)) buckets.set(key, { w, a: Math.round(f.a * 10) / 10, lines: [] });
    buckets.get(key).lines.push({ line });
  }
  const path = (lines, ox, oy) => {
    ctx.beginPath();
    for (const { line } of lines) {
      ctx.moveTo(line[0][0] + ox, line[0][1] + oy);
      for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0] + ox, line[i][1] + oy);
    }
  };
  for (const { w, a, lines } of buckets.values()) {
    path(lines, 0, 0);
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = a; ctx.strokeStyle = rgba(C.fissure); ctx.lineWidth = w; ctx.stroke();
    path(lines, -0.6 * w, -0.3 * w);                         // the fissure's lit lip
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a * 0.4; ctx.strokeStyle = rgba(C.lenticel); ctx.lineWidth = w * 0.6; ctx.stroke();
  }
  // lenticels: short pale dashes across the bark
  ctx.beginPath();
  const dark = [];
  for (const l of g.lenticels) {
    if (l.s < sa || l.s > sb) continue;
    const [x, y, dx, dy] = pointAt(g, l.s);
    const hw = stemW(l.s, g.Ltot) / 2;
    const v1 = Math.sin((l.th - l.d) * RAD), v2 = Math.sin((l.th + l.d) * RAD);
    ctx.moveTo(x - dy * v1 * hw, y + dx * v1 * hw); ctx.lineTo(x - dy * v2 * hw, y + dx * v2 * hw);
    dark.push([x - dy * v1 * hw, y + dx * v1 * hw + 0.0016, x - dy * v2 * hw, y + dx * v2 * hw + 0.0016]);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.5; ctx.strokeStyle = rgba(C.lenticel); ctx.lineWidth = 0.0019; ctx.stroke();
  ctx.beginPath();
  for (const d of dark) { ctx.moveTo(d[0], d[1]); ctx.lineTo(d[2], d[3]); }
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.35; ctx.strokeStyle = rgba(C.fissure); ctx.lineWidth = 0.0014; ctx.stroke();
  // the edges: the bark's silhouette, darker, as a round thing's is
  band(1, -1);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.45; ctx.strokeStyle = rgba(C.rim); ctx.lineWidth = Math.max(0.004, 2 * px); ctx.stroke();
  ctx.restore();
}

// a spur shoot (or, young, the young shoot): a stubby cylinder out of the branch,
// ringed with the scars of years of leaves, bud scales at its end
function spur(ctx, n, C, px, young) {
  const r = rng(n.seed ^ 0x2f6a3b1d);
  const ax = n.ax, ay = n.ay, len = n.spurLen, ws = n.spurW;
  let nx = -ay, ny = ax;                                     // across it; v = +1 the lit side
  if (nx * -0.6 + ny * -0.8 < 0) { nx = -nx; ny = -ny; }
  const bx = n.x, by = n.y;                                  // its foot, in the branch's middle
  // a spur flares where it leaves the branch and swells at each year's ring
  const nR = young ? 0 : r.int(6, 9);
  const ringsT = [];
  for (let i = 0; i < nR; i++) ringsT.push(0.22 + 0.7 * (i / Math.max(1, nR - 1)) ** 0.85 + r.sym(0.025));
  const hwAt = (t) => {
    if (young) return ws / 2 * (1 - 0.15 * t) * (1 + 0.4 * (1 - Math.min(1, t / 0.3)) ** 2);
    let k = (0.9 + 0.18 * t) * (1 + 0.3 * (1 - Math.min(1, t / 0.3)) ** 2);
    for (const rt of ringsT) k *= 1 + 0.05 * Math.exp(-(((t - rt + 0.04) / 0.035) ** 2));
    return ws / 2 * k;
  };
  const P0 = (t, v) => [bx + ax * t * len + nx * v * hwAt(t), by + ay * t * len + ny * v * hwAt(t)];
  // its outline: up one side, round the blunt end, down the other
  const pts = [];
  const M = 24;
  for (let i = 0; i <= M; i++) pts.push(P0(i / M * 0.9, 1));
  for (let i = 1; i < 8; i++) {
    const a = i / 8 * Math.PI, v = Math.cos(a), cap = Math.sin(a) * 0.1;
    pts.push(P0(0.9 + cap * (young ? 1.2 : 1), v));
  }
  for (let i = M; i >= 0; i--) pts.push(P0(i / M * 0.9, -1));
  ctx.beginPath(); smoothPath(ctx, pts);
  const mid = P0(0.5, 0), hw = hwAt(0.5);
  const lg = ctx.createLinearGradient(mid[0] + nx * hw, mid[1] + ny * hw, mid[0] - nx * hw, mid[1] - ny * hw);
  const lit = young ? C.youngLit : C.lit, dk = young ? C.youngShadow : C.shadow;
  for (let i = 0; i <= 8; i++) { const v = 1 - 2 * i / 8; lg.addColorStop(i / 8, rgba(mix(dk, lit, shadeAt(v)))); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = lg; ctx.fill();
  ctx.save(); ctx.clip();
  // darker where it leaves the branch, in the branch's shadow
  {
    const [fx, fy] = P0(0.1, 0), [ex, ey] = P0(0.45, 0);
    const ag = ctx.createLinearGradient(fx, fy, ex, ey);
    ag.addColorStop(0, rgba(C.fissure, 0.45)); ag.addColorStop(1, rgba(C.fissure, 0));
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1; ctx.fillStyle = ag;
    ctx.fillRect(n.x - 0.1, n.y - 0.1, 0.2, 0.2);
  }
  if (!young) {
    // the leaf scars: crowded rings, closer toward the end, each a slight ridge,
    // uneven, never quite all the way round
    for (const t of ringsT) {
      const v0 = r.range(0.75, 1), v1 = -r.range(0.75, 1), tilt = r.sym(0.03), ph = r.range(0, 6);
      const ring = (dt) => {
        ctx.beginPath();
        for (let k = 0; k <= 14; k++) {
          const v = lerp(v0, v1, k / 14), bulge = 0.05 * (1 - v * v) + tilt * v + 0.008 * Math.sin(ph + 9 * v);
          const [x, y] = P0(t + bulge + dt, v);
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
      };
      ring(0);
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = r.range(0.22, 0.38); ctx.strokeStyle = rgba(C.fissure);
      ctx.lineWidth = Math.max(px, ws * r.range(0.045, 0.08)); ctx.stroke();
      ring(-0.03);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = r.range(0.18, 0.3); ctx.strokeStyle = rgba(C.lenticel);
      ctx.lineWidth = Math.max(px * 0.8, ws * 0.05); ctx.stroke();
    }
    // a little of the bark's grain on it
    ctx.beginPath();
    for (let k = 0; k < 14; k++) {
      const t = r.range(0.1, 0.9), v = r.sym(0.9), l = r.range(0.04, 0.1);
      const [x1, y1] = P0(t, v), [x2, y2] = P0(t + l, v + r.sym(0.05));
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.22; ctx.strokeStyle = rgba(C.fissure);
    ctx.lineWidth = Math.max(px * 0.7, ws * 0.035); ctx.stroke();
  }
  // the edge
  ctx.beginPath(); smoothPath(ctx, pts);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5; ctx.strokeStyle = rgba(C.rim); ctx.lineWidth = Math.max(0.0025, 1.5 * px); ctx.stroke();
  ctx.restore();
  // the bud scales at its end, where the leaf stalks come out
  if (!young) scales(ctx, r, [n.ox, n.oy], ax, ay, ws * 0.5, C, px, 4);
}

// a few small brown bud scales round a point, pointing out along (ax, ay)
function scales(ctx, r, [cx, cy], ax, ay, size, C, px, n) {
  for (let k = 0; k < n; k++) {
    const a = Math.atan2(ay, ax) + (k / (n - 1) - 0.5) * 2.2 + r.sym(0.15);
    const dx = Math.cos(a), dy = Math.sin(a), qx = -dy, qy = dx;
    const L = size * r.range(0.7, 1.1), w = size * r.range(0.35, 0.5);
    const bx = cx - dx * size * 0.4, by = cy - dy * size * 0.4;
    ctx.beginPath();
    ctx.moveTo(bx + qx * w, by + qy * w);
    ctx.quadraticCurveTo(bx + dx * L * 0.7 + qx * w * 0.8, by + dy * L * 0.7 + qy * w * 0.8, bx + dx * L, by + dy * L);
    ctx.quadraticCurveTo(bx + dx * L * 0.7 - qx * w * 0.8, by + dy * L * 0.7 - qy * w * 0.8, bx - qx * w, by - qy * w);
    ctx.closePath();
    const lit = (dx * -0.6 + dy * -0.8) > 0;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = rgba(lit ? C.scale : mix(C.scale, C.scaleDark, 0.5)); ctx.fill();
    ctx.globalAlpha = 0.6; ctx.strokeStyle = rgba(C.scaleDark); ctx.lineWidth = Math.max(px * 0.8, size * 0.06); ctx.stroke();
  }
}

// the terminal bud at the branch's tip: a small cone of overlapping scales
function bud(ctx, n, C, px) {
  const r = rng(n.seed ^ 0x51ed27);
  scales(ctx, r, [n.x + n.ax * 0.004, n.y + n.ay * 0.004], n.ax, n.ay, 0.012, C, px, 5);
}
