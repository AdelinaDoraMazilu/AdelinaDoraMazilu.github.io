/*
 * tree.js: the ginkgo of "Things to do in life": where everything grows. It is built the way a
 * real ginkgo is: one straight trunk, its thickness growing smoothly from section to section;
 * for every goal a limb, nearly straight, rising from the trunk (steeply at the top of the
 * tree, flatter further down), the goal resting on it; a few straight side shoots further out;
 * and all along the wood, in a spiral, short knobs (spur shoots), each with a few leaves on
 * long stalks, some in front of the wood and some behind it, and the stage's fruit. At the
 * foot, the ground and the roots (roots.js), which write the core. wood.js paints the wood,
 * leaves.js the leaves, fruit and buds, ground.js the soil, band.js puts them together.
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
 * Everything is in units of the page's width, y down (the page's way). Every number is
 * drawn from rng(SEED), each goal's limb from its own fork, so the tree is the same on
 * every load and in every worker, for the same labels.
 */

import { rng, fbm1 } from './ink.js?v=2';
import { RAD, lerp, clamp01, smoothstep, pchip, tube, along } from './geom.js?v=2';
import { growRoots } from './roots.js?v=2';

const SEED = 0x91c0b;                        // the tree (any number: another, equally fixed, one)

// the stages down the tree. TUNE. slot: from one goal to the next (they alternate sides), at
// least; elev: how steeply a limb rises (degrees), at the stage's first goal and its last;
// rb: a limb's radius where it leaves the trunk, likewise; rTip: at its tip; leaf: a leaf's
// length, stalk and blade; every: from one knob to the next, in leaves; knob: how far a knob
// stands out of the wood; knobW: its thickness; n: leaves on a knob; shoots: side shoots on a
// limb; lab: a label's width, at most; trunk: the trunk's radius at the stage's first and last
// goal; fruit: which, on how many of a hundred knobs, and how many together
export const STAGES = {
  bud:     { slot: 0.096, elev: [34, 27], rb: [0.0031, 0.0046], rTip: 0.0010, leaf: 0.039, every: 0.52, knob: [0.0022, 0.0046], knobW: 0.0036,
    n: [3, 5], shoots: [2, 4], lab: 0.178, trunk: [0.0044, 0.0098] },
  green:   { slot: 0.099, elev: [26, 20], rb: [0.0056, 0.0078], rTip: 0.0011, leaf: 0.046, every: 0.40, knob: [0.0030, 0.0064], knobW: 0.0042,
    n: [4, 6], shoots: [3, 5], lab: 0.178, trunk: [0.0118, 0.0198], fruit: 'green', fruitP: 10, fruitN: [1, 2] },
  turning: { slot: 0.101, elev: [19, 14], rb: [0.0098, 0.0128], rTip: 0.0012, leaf: 0.047, every: 0.39, knob: [0.0036, 0.0080], knobW: 0.0047,
    n: [4, 6], shoots: [3, 5], lab: 0.178, trunk: [0.0228, 0.0365], fruit: 'ripe', fruitP: 15, fruitN: [2, 3] },
  gold:    { slot: 0.104, elev: [13, 9], rb: [0.0150, 0.0188], rTip: 0.0013, leaf: 0.048, every: 0.38, knob: [0.0042, 0.0096], knobW: 0.0052,
    n: [4, 6], shoots: [4, 6], lab: 0.182, trunk: [0.0425, 0.0585], fruit: 'old', fruitP: 32, fruitN: [2, 5] },
};

// on a narrow screen (a phone) the trunk stands to the left and every limb reaches right: the
// leaves larger for the screen, the limbs flatter, the labels wider. TUNE
export const NARROW = Object.fromEntries(Object.entries(STAGES).map(([k, T]) => [k,
  { ...T, slot: 0.2, leaf: T.leaf * 1.95, knob: T.knob.map((v) => v * 1.7), knobW: T.knobW * 1.6, rb: T.rb.map((v) => v * 1.35), rTip: T.rTip * 1.5,
    elev: T.elev.map((v) => v * 0.42 + 4), lab: 0.6, shoots: [2, 4] }]));

const P = {
  top: 0.046,       // the leader's tip, at least
  first: 0.082,     // the first title's middle
  step: 0.004,      // the trunk's sampling, down the page
  seg: 0.0025,      // a limb's sampling, along it
  margin: 0.012,    // no leaf grows closer than this to the page's sides
  toGround: 0.27,   // from the last limb down to the ground
  base: 0.074,      // the trunk's radius where it meets the ground (before it flares)
  clear: 0.0075,    // no leaf comes closer than this to a label (larger leaves, not as close)
};

// how a blade is held, seen from the page: fa, fc: how much of its length and of its breadth
// is seen; fold: its halves folded up (above 0) or hanging down (below); bend: its edge
// curling back; leaves.js draws them so. A few of each are drawn, each from its own seed
export const POSES = [
  { fa: 0.97, fc: 0.96, fold: 0.14, bend: 0.30 }, { fa: 0.88, fc: 0.98, fold: -0.22, bend: 0.55 },
  { fa: 0.80, fc: 0.94, fold: 0.30, bend: 0.40 }, { fa: 0.95, fc: 0.80, fold: 0.26, bend: 0.35 },
  { fa: 0.92, fc: 0.88, fold: -0.34, bend: 0.75 }, { fa: 0.70, fc: 0.96, fold: 0.12, bend: 0.65 },
  { fa: 0.86, fc: 0.70, fold: 0.48, bend: 0.30 }, { fa: 0.98, fc: 0.90, fold: -0.12, bend: 0.20 },
  { fa: 0.62, fc: 0.88, fold: -0.30, bend: 0.50 }, { fa: 0.90, fc: 0.58, fold: 0.40, bend: 0.45 },
];


// ---------------------------------------------------------------- the tree
// spec: { sections: [{ stage, n }] down the page (the last may be 'root'), heights, widths:
// each goal's label's height and width, titleH, titleW: each section's title's (units of the
// page's width), narrow: a phone's layout }
export function plant(spec) {
  const r = rng(SEED);
  const swayN = fbm1(r.fork(), 2), R = { slots: r.fork(), leader: r.fork(), roots: r.fork() };
  const heights = spec.heights || [], widths = spec.widths || [], titleH = spec.titleH || [], titleW = spec.titleW || [];
  const narrow = !!spec.narrow, ST = narrow ? NARROW : STAGES, X0 = narrow ? 0.13 : 0.5;
  // (the leaves at its tip stay on the page: the larger they are, the lower it starts)
  const yTop = Math.max(P.top, ST.bud.leaf * 1.14), yFirst = P.first + yTop - P.top, clear = P.clear * ST.bud.leaf / STAGES.bud.leaf;

  // ------------------------------------------------ the slots down the trunk: each section's
  // title, then its goals, alternating sides. Between a limb and the next one on its side
  // there is room for the label and for the leaves above and below it; both limbs rise, so a
  // label takes more room the wider it is
  const slots = [];
  const roof = { '-1': null, 1: null };                        // what a side's next label hangs under
  let side = narrow ? 1 : -1, goal = 0, core = null, y = yFirst, read = -Infinity;
  const flip = () => { if (!narrow) side = -side; };
  const under = (s, u) => { const q = roof[s]; return !q ? -Infinity : q.flat !== undefined ? q.flat : q.y - Math.max(0, u - q.r) * q.tan + q.hang; };
  spec.sections.forEach((sec, si) => {
    const th = titleH[si] ?? 0.03, tw = titleW[si] || 0.2;
    if (sec.stage === 'root') {
      core = { section: si, goal0: goal }; goal += sec.n;
      const last = slots[slots.length - 1], u0 = 0.09;
      const y0 = Math.max(under(side, u0) + 0.02, last.y + 0.05);
      slots.push({ kind: 'title', section: si, stage: 'gold', side, h: th, w: tw, y: y0 + th / 2, u0 });
      return;
    }
    const T = ST[sec.stage], q = R.slots;
    const rAtGoal = (i) => lerp(T.trunk[0], T.trunk[1], sec.n > 1 ? i / (sec.n - 1) : 0.5);
    // the title, under the limb above it on its side; its side's next goal under it
    {
      const u0 = rAtGoal(0) + 0.028, first = !slots.length;
      const y0 = Math.max(first ? yFirst - th / 2 : y + 0.03, under(side, u0) + 0.012);
      slots.push({ kind: 'title', section: si, stage: sec.stage, side, h: th, w: tw, y: y0 + th / 2, u0 });
      roof[side] = { flat: y0 + th + 0.016 };
      read = y0 + th * 0.5;
      flip();
    }
    for (let i = 0; i < sec.n; i++) {
      const t = sec.n > 1 ? i / (sec.n - 1) : 0.5, h = heights[goal] ?? 0.03, w = widths[goal] || T.lab;
      const rt = rAtGoal(i), rb = lerp(T.rb[0], T.rb[1], t) * q.range(0.92, 1.08), elev = lerp(T.elev[0], T.elev[1], t) + q.sym(narrow ? 1.6 : 2.6);
      const tan = Math.tan(elev * RAD), u0 = rt + 0.024 + q.range(0, narrow ? 0.02 : 0.018);
      const above = T.leaf * 0.84 + rb * 0.7 + 0.002, hang = T.leaf * 0.9 + rb;
      const top = Math.max(under(side, u0), read), fit = top + h + above + (u0 + w - rt) * tan;
      y = Math.max((slots.length > 1 ? y : yFirst + 0.05) + T.slot * q.range(0.97, 1.05), fit);
      read = y - (u0 + w - rt) * tan - above - h + 0.034;
      slots.push({ kind: 'goal', section: si, goal, stage: sec.stage, side, h, w, y, u0, elev, tan, rb, rt, above, top, T, ripe: t, index: i });
      roof[side] = { y, tan, r: rt, hang };
      goal++; flip();
    }
  });
  const goals = slots.filter((o) => o.kind === 'goal');
  const yLast = goals[goals.length - 1].y, endSlot = slots[slots.length - 1];
  const yG = Math.max(yLast + P.toGround, endSlot.kind === 'title' ? endSlot.y + endSlot.h / 2 + 0.15 : 0);

  // ------------------------------------------------ the trunk: its radius rises through each
  // stage's own, smoothly (no step anywhere), and flares at the foot
  const keys = [[yTop, 0.0011], [goals[0].y - 0.05, 0.0036]];
  spec.sections.forEach((sec, si) => {
    const gs = goals.filter((o) => o.section === si);
    if (!gs.length) return;
    const T = ST[sec.stage].trunk;
    if (gs.length === 1) keys.push([gs[0].y, (T[0] + T[1]) / 2]);
    else keys.push([gs[0].y, T[0]], [gs[gs.length - 1].y, T[1]]);
  });
  keys.push([yG - 0.13, P.base * 0.93], [yG, P.base]);
  const r0 = pchip(keys.map((k) => k[0]), keys.map((k) => k[1]));
  const rAt = (yy) => r0(yy) * (1 + 0.3 * smoothstep(yG - 0.2, yG + 0.02, yy) ** 2);
  // it stands straight, as a ginkgo's does: it wanders a little, and gives way a little where
  // a limb leaves it, while it is thin
  const jogs = goals.map((o) => ({ y: o.y, k: -o.side * o.rb * 0.5 * (1 - smoothstep(0.006, 0.026, o.rt)) }));
  const xAt = (yy) => {
    let x = X0 + lerp(0.0052, 0.0022, smoothstep(0.004, 0.045, r0(yy))) * swayN(yy * 1.3);
    for (const j of jogs) { const d = (yy - j.y) / 0.04; if (d * d < 9) x += j.k * Math.exp(-d * d); }
    return x;
  };
  const yEnd = yG + 0.05, tpts = [];
  for (let yy = yTop; yy < yEnd; yy += P.step) tpts.push([xAt(yy), yy]);
  tpts.push([xAt(yEnd), yEnd]);
  const trunk = tube(tpts, P.step, () => 0, 'trunk', SEED ^ 0x7e1);
  trunk.r = trunk.pts.map((p) => rAt(p[1]));
  const tr = { xAt, rAt, top: yTop };

  // ------------------------------------------------ the labels, the limbs and their shoots
  const labels = [], titles = [], limbs = [], boxes = [];
  let seen = -Infinity;
  const box = (b, m) => boxes.push({ x0: b.x0 - m, x1: b.x1 + m, y0: b.y0 - m, y1: b.y1 + m });
  for (const o of slots) {
    const xc = xAt(o.y), x0 = o.side > 0 ? xc + o.u0 : xc - o.u0 - o.w;
    if (o.kind === 'title') {
      const b = { section: o.section, side: o.side, x0, x1: x0 + o.w, y0: o.y - o.h / 2, y1: o.y + o.h / 2, align: o.side > 0 ? 'left' : 'right' };
      titles.push(b); box(b, clear * 1.3); seen = b.y0;
      continue;
    }
    const q = rng((Math.imul(o.goal + 1, 0x9e3779b1) ^ SEED) >>> 0);
    const b = limb(o, tr, q, limbs.length);
    limbs.push(b);
    // the label rests over the limb, in the middle of the room there is
    let low = Infinity;
    for (let i = 0; i < b.main.pts.length; i++) {
      const u = o.side * (b.main.pts[i][0] - xc);
      if (u > o.u0 - 0.004 && u < o.u0 + o.w + 0.004) low = Math.min(low, b.main.pts[i][1] - b.main.r[i]);
    }
    const y1 = Math.min(low === Infinity ? o.y : low, o.y - (o.u0 + o.w - o.rt) * o.tan + 0.01) - (o.above - o.rb * 0.7);
    const slack = Math.max(0, Math.min(0.09, y1 - o.h - o.top));
    const up = Math.min(slack * 0.42, Math.max(0, y1 - o.h - seen - 0.02));   // (still under the one before it)
    const L = { goal: o.goal, side: o.side, x0, x1: x0 + o.w, y0: y1 - o.h - up, y1: y1 - up, w: o.w };
    seen = L.y0;
    labels[o.goal] = L; box(L, clear);
  }

  const wood = new Grid(0.02);                                   // the wood, to keep the shoots apart
  for (const b of limbs) b.main.pts.forEach((p, i) => { if (i % 3 === 0) wood.add(p[0], p[1], { x: p[0], y: p[1], r: b.main.r[i], b: b.id }); });
  for (const b of limbs) sideShoots(b, { wood, boxes, tr });

  // ------------------------------------------------ the foot: the ground, the roots and the core
  const foot = growRoots(R.roots, { x: xAt(yG), y: yG, r: rAt(yG), rAt, narrow });

  return {
    trunk, limbs, labels, titles, slots, core, xAt, rAt, yG, foot, H: foot.bottom, boxes, narrow, X0,
    growth: foliage({ limbs, trunk, boxes, ST, q: R.leader, goals }),
  };
}

// the tree where it crosses the page from y0 to y1, part by part: the trunk, and each limb there:
// { limb (none for the trunk), knobs, back, front (its leaves and fruit, behind the wood and in
// front) }, in the order they are painted
export const grown = (g, y0, y1) => g.growth(y0, y1);

// ---------------------------------------------------------------- a goal's limb
// It leaves the trunk at the goal's angle and runs out nearly straight: it sags a little
// under its own weight, its tip turns up to the light, and it gives a little, this way and
// that, at each knob, as ginkgo wood does. The limbs near the top of the tree are short, so
// the crown is a cone
function limb(o, tr, q, id) {
  const s = o.side, xc = tr.xAt(o.y), rt = tr.rAt(o.y), T = o.T;
  const edge = (s > 0 ? 1 - xc : xc) - P.margin - T.leaf * 0.72;
  const crown = 0.075 + 0.66 * (o.y - tr.top);
  const far = Math.min(edge * (q.chance(0.3) ? q.range(0.8, 0.9) : q.range(0.9, 1)), crown * q.range(0.9, 1.08));
  const sag = q.range(1.5, 4), lift = q.range(5, 12), wob = fbm1(q.fork(), 2), kink = lerp(3.4, 1.2, smoothstep(0.003, 0.012, o.rb));
  const pts = [], cos = Math.cos(o.elev * RAD);
  let u = 0.1 * rt, v = 0.9 * rt * o.tan, d = 0;               // from inside the trunk, through (rt, 0)
  while (u < far && d < 0.8) {
    pts.push([xc + s * u, o.y + v]);
    const t = clamp01((u - rt) / Math.max(0.01, far - rt));
    const a = (o.elev + (t > 0 ? sag * (0.35 - Math.sin(Math.PI * Math.min(1, t * 1.25))) + lift * smoothstep(0.62, 1, t) + kink * wob(d * 30) : 0)) * RAD;
    u += Math.cos(a) * P.seg; v -= Math.sin(a) * P.seg; d += P.seg;
  }
  const out = 0.9 * rt / cos;                                  // where it comes out of the trunk
  const main = tube(pts, P.seg, () => 0, 'branch', seedOf(q));
  const rf = (ss) => {
    const t = clamp01((ss - out) / Math.max(0.01, main.L - out));
    // slender to its tip, and wider at its foot, in a collar where it meets the trunk
    return Math.min(rt * 0.86, (T.rTip + (o.rb - T.rTip) * (0.82 * (1 - t) + 0.18 * (1 - t) ** 3)) * (1 + 0.7 * Math.exp(-Math.max(0, ss - out) / (1.5 * o.rb + 0.002))));
  };
  main.r = main.s.map(rf);
  // some grow a little toward the viewer, so they come out of the trunk's face, not its edge
  return { id, goal: o.goal, stage: o.stage, T, side: s, y: o.y, ripe: o.ripe, elev: o.elev, main, shoots: [], rt, out, toward: q.range(-0.15, 0.5) * smoothstep(0.004, 0.02, rt), seed: seedOf(q), q };
}

// the shoots along a limb, straight as it is, now above it and now below, further out than the
// label, none across another limb, shoot or label
function sideShoots(b, { wood, boxes, tr }) {
  const { q, T, main, side: s } = b, n = q.int(...T.shoots), xc = tr.xAt(b.y);
  let up = q.chance(0.5) ? 1 : -1;
  for (let k = 0; k < n; k++) {
    const f = lerp(0.3, 0.9, (k + q.range(0.1, 0.9)) / n), s0 = f * main.L, [px, py, dx, dy, pr] = along(main, s0);
    up = -up;
    const rise = Math.atan2(-dy, dx * s) / RAD;                 // the limb's own angle here
    const a0 = rise + up * q.range(27, 41), want = clamp(q.range(0.5, 0.85) * (main.L - s0) + 0.024, T.leaf * 1.3, T.leaf * 4.2);
    const bend = q.range(6, 16), wob = fbm1(q.fork(), 2), pts = [];
    let x = px, y = py, d = 0;
    while (d < want) {
      pts.push([x, y]);
      const a = (a0 + (up < 0 ? bend : bend * 0.3) * smoothstep(0.1, 1, d / want) + 2.6 * wob(d * 34)) * RAD;
      x += s * Math.cos(a) * P.seg; y -= Math.sin(a) * P.seg; d += P.seg;
      if (d < T.leaf * 0.5) continue;
      const m = T.leaf * 0.5;
      if (x < P.margin + m || x > 1 - P.margin - m || Math.abs(x - xc) < b.rt + m) break;
      if (boxes.some((c) => x > c.x0 - m * 0.7 && x < c.x1 + m * 0.7 && y > c.y0 - m * 0.7 && y < c.y1 + m * 0.7)) break;
      if (wood.any(x, y, m * 0.8, (w) => (w.b !== b.id || d > T.leaf * 1.1) && Math.hypot(w.x - x, w.y - y) < m * (w.b === b.id ? 0.6 : 0.8))) break;
    }
    if (d < T.leaf * 0.9) continue;
    const r0 = Math.min(pr * 0.72, lerp(0.0016, 0.0062, smoothstep(0.003, 0.018, pr)) + 0.02 * (d - T.leaf));
    const t = tube(pts, P.seg, (ss, L) => (T.rTip * 0.9 + (r0 - T.rTip * 0.9) * (1 - ss / L)) * (1 + 0.3 * Math.exp(-ss / (1.6 * r0 + 0.001))), 'twig', seedOf(q));
    t.at = s0; t.up = up; t.pr = pr;
    b.shoots.push(t);
    t.pts.forEach((p, i) => { if (i % 3 === 0) wood.add(p[0], p[1], { x: p[0], y: p[1], r: t.r[i], b: b.id }); });
  }
}

const seedOf = (q) => (q.u() * 4294967295) >>> 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// things by where they are, to find what is near a point
class Grid {
  constructor(cell) { this.c = cell; this.m = new Map(); }
  add(x, y, v) {
    const k = Math.floor(x / this.c) * 65536 + Math.floor(y / this.c), l = this.m.get(k);
    if (l) l.push(v); else this.m.set(k, [v]);
  }
  // is there one, within about `d`, that fn says yes to?
  any(x, y, d, fn) {
    const i1 = Math.floor((x + d) / this.c), j1 = Math.floor((y + d) / this.c);
    for (let i = Math.floor((x - d) / this.c); i <= i1; i++) for (let j = Math.floor((y - d) / this.c); j <= j1; j++) {
      const l = this.m.get(i * 65536 + j);
      if (l) for (const v of l) if (fn(v)) return true;
    }
    return false;
  }
  // all within `d` (by their own mx, my), into `out`
  near(x, y, d, out) {
    const i1 = Math.floor((x + d) / this.c), j1 = Math.floor((y + d) / this.c), d2 = d * d;
    for (let i = Math.floor((x - d) / this.c); i <= i1; i++) for (let j = Math.floor((y - d) / this.c); j <= j1; j++) {
      const l = this.m.get(i * 65536 + j);
      if (l) for (const v of l) { const dx = v.mx - x, dy = v.my - y; if (dx * dx + dy * dy < d2) out.push(v); }
    }
    return out;
  }
}

// ---------------------------------------------------------------- the leaves
// Knobs all along the wood, in a spiral (so they point up, to the viewer, down and away in
// turn), each with a few leaves whose stalks arch out and whose blades hang a little; those
// on the far side are painted before the wood, the rest after it. A leaf only grows where it
// can be seen to come from the wood: no blade may lie over a knob, nor over the foot of
// another leaf's stalk with the rest of it in sight (it would seem to grow out of the blade);
// no stalk runs over another blade on its own side of the wood; and enough of each blade
// stays in sight. Nor may any come near a label
const TH = 68 * RAD, COS2 = Math.cos(TH) ** 2;                   // a blade: a fan this wide to each side
const FAN = [[0.3, 0], [0.62, -0.72], [0.62, 0], [0.62, 0.72], [0.94, -0.94], [0.94, -0.5], [0.94, 0], [0.94, 0.5], [0.94, 0.94]]
  .map(([d, a]) => [d * Math.cos(a * TH), d * Math.sin(a * TH)]);
const NF = FAN.length;
// is the point in the leaf's blade (its fan k times as large; k2: k squared)?
const hit = (l, x, y, k2) => {
  const dx = x - l.bx, dy = y - l.by, al = (dx * l.ux + dy * l.uy) * l.ia;
  if (al <= 0) return false;
  const ac = (dy * l.ux - dx * l.uy) * l.ic, d2 = al * al + ac * ac;
  return d2 < l.R * l.R * k2 && al * al > d2 * l.c2;
};
const AT = [0, 0.2, 0.42, 0.66, 0.9];                            // where along a stalk it is looked at
const bits = (v) => { let n = 0; while (v) { v &= v - 1; n++; } return n; };

// Each limb's leaves only mind the trunk's and those of the limb above it and below it on its
// side: of every two limbs on a side the first is grown without a look at its neighbours, the
// second fits its leaves in between. So any limb can be grown on its own, and comes out the
// same, whatever has grown before it: a worker grows only the limbs it paints
function foliage({ limbs, trunk, boxes, ST, q: qTrunk, goals }) {
  const sides = { '-1': [], 1: [] }, reach = (T) => T.leaf * 1.7;
  for (const b of limbs) {
    b.place = sides[b.side].push(b) - 1;
    const T = [b.main, ...b.shoots], m = reach(b.T);
    b.box = { y0: Math.min(...T.map((t) => Math.min(...t.pts.map((p) => p[1])))) - m, y1: Math.max(...T.map((t) => Math.max(...t.pts.map((p) => p[1])))) + m * 1.25 };
  }

  // the knobs of one piece of wood, from s0 to s1 along it, into `all`
  const along1 = (all, t, o) => {
    const { q, T, s0, s1 } = o, ell = T.leaf * (o.size || 1);
    let ss = s0 + ell * T.every * q.range(0.1, 0.7), turn = q.range(0, 360);
    while (ss < s1) {
      const tipward = o.tip ? smoothstep(t.L - ell * 2.6, t.L - ell * 0.3, ss) : 0;
      const [x, y, dx, dy, rr] = along(t, ss);
      turn = o.sides ? (q.chance(0.5) ? 0 : 180) + q.range(-14, 34) : turn + 137.5 + q.sym(16);
      const cu = Math.cos(turn * RAD), sn = Math.sin(turn * RAD);  // up (across the wood), and to the viewer
      // up, across the wood; and it leans toward the wood's tip
      let nx = -dy, ny = dx; if (ny > 0 || (Math.abs(ny) < 0.12 && nx * (o.lean || 1) < 0)) { nx = -nx; ny = -ny; }
      const lean = lerp(0.42, 0.85, tipward);
      const ex = nx * cu + dx * lean, ey = ny * cu + dy * lean, m = Math.hypot(ex, ey), k = Math.min(1, m);
      const out = lerp(q.range(...T.knob), T.knob[0] * 0.4, tipward) * (o.young ? 0.8 : 1);
      const len = rr * Math.max(0.25, Math.abs(cu)) + out * Math.max(0.35, k);
      all.push({ x, y, ax: ex / m, ay: ey / m, len, out, w: T.knobW * lerp(1, 0.5, tipward) * q.range(0.86, 1.14), z: sn, rr,
        ox: x + ex / m * len, oy: y + ey / m * len, dx, dy, seed: seedOf(q), q: q.fork(), T, ell, stage: o.stage, ripe: o.ripe, tipward, young: o.young, side: o.lean || 0, t, s: ss });
      ss += ell * T.every * lerp(1, 0.62, tipward) * q.range(0.72, 1.28) * (o.thin ? o.thin(ss) : 1);
    }
    // and at the tip a last few, close together
    if (o.tip) {
      const [x, y, dx, dy] = along(t, t.L);
      all.push({ x, y, ax: dx, ay: dy, len: 0.0008, out: 0.0008, w: T.knobW * 0.5, z: 0.35, rr: t.r[t.r.length - 1], ox: x + dx * 0.0008, oy: y + dy * 0.0008, dx, dy,
        seed: seedOf(q), q: q.fork(), T, ell, stage: o.stage, ripe: o.ripe, tipward: 1, young: o.young, side: o.lean || 0, t, s: t.L, end: true });
    }
  };

  // the leader and the thin top of the trunk; further down, a tuft on the bark now and then
  const trunkKnobs = () => {
    const all = [], q = qTrunk, first = goals[0].y, yThin = goals.find((o) => o.rt > 0.0078)?.y ?? first + 1, T0 = ST[goals[0].stage];
    const sOf = (yy) => { let i = trunk.pts.findIndex((p) => p[1] > yy); if (i < 0) i = trunk.pts.length - 1; return trunk.s[i]; };
    const up = { ...trunk, pts: [...trunk.pts].reverse(), r: [...trunk.r].reverse(), s: trunk.s.map((v) => trunk.L - v).reverse() };
    const back0 = (yy) => trunk.L - sOf(yy);
    along1(all, up, { q: q.fork(), T: T0, s0: back0(yThin), s1: trunk.L, tip: true, young: true, stage: 'bud', ripe: 0, thin: (ss) => (ss < back0(first) ? 2.3 : 1) });
    for (const sec of new Set(goals.map((o) => o.stage))) {
      if (sec === 'bud' || sec === 'gold') continue;
      const gs = goals.filter((o) => o.stage === sec), T = ST[sec];
      along1(all, up, { q: q.fork(), T, s0: back0(gs[gs.length - 1].y), s1: back0(gs[0].y), stage: sec, ripe: 0.5, thin: () => q.range(5, 10), size: 0.92, sides: true });
    }
    return all;
  };
  const limbKnobs = (b) => {
    const all = [], T = b.T, young = b.stage === 'bud', o = { q: b.q.fork(), T, stage: b.stage, ripe: b.ripe, young, tip: true, lean: b.side };
    // near the trunk an old limb bears fewer
    along1(all, b.main, { ...o, s0: b.out + b.main.r[0] * 0.3 + 0.006, s1: b.main.L - T.leaf * 0.12, thin: (ss) => 1 + 0.7 * (1 - smoothstep(0, 0.07, ss - b.out)) });
    for (const t of b.shoots) along1(all, t, { ...o, q: b.q.fork(), s0: T.leaf * 0.3, s1: t.L - T.leaf * 0.12, size: 0.94 });
    return all;
  };

  // ---------------------------------------------- growing one: `mind`, what grows near it already
  let back, front, blades, stalks, items, minds;
  const make = (knobs, mind, limb) => {
    back = []; front = []; items = []; blades = new Grid(0.06); stalks = new Grid(0.06); minds = mind;
    // (each of those as it stood when it had grown itself)
    for (const m of mind) for (const o of m.items) o.hid = o.hid0;
    // no knob under a leaf that is there already; and no blade over a knob that is seen
    knobs = knobs.filter((k) => k.z <= -0.3 || !near('blades', k.ox, k.oy, k.ell * 1.2, nb).some((o) => o.layer > 0 && hit(o, k.ox, k.oy, 1.1)));
    for (const k of knobs) if (k.z > -0.3) mark(k.ox, k.oy);
    // the far side first (painted behind the wood), then round to the near side
    knobs.sort((a, b) => a.z - b.z);
    for (const k of knobs) if (k.z <= -0.3) k.borne = bear(k, -1);
    for (const k of knobs) fruitOn(k);
    for (const k of knobs) if (k.z > -0.3) k.borne = bear(k, 1);
    for (const o of items) o.hid0 = o.hid;
    return { limb, knobs: knobs.filter((k) => !k.end), back, front, blades, stalks, items };
  };
  let own = null;
  const onTrunk = () => (own ||= make(trunkKnobs(), []));
  const onLimb = (b) => {
    if (b.part) return b.part;
    const mind = [onTrunk()], side = sides[b.side];
    if (b.place % 2) for (const o of [side[b.place - 1], side[b.place + 1]]) if (o) mind.push(onLimb(o));
    return (b.part = make(limbKnobs(b), mind, b));
  };
  const near = (grid, x, y, d, out) => {
    out.length = 0;
    (grid === 'blades' ? blades : stalks).near(x, y, d, out);
    for (const m of minds) m[grid].near(x, y, d, out);
    return out;
  };

  // what stands near the knob in hand, looked up once for all its leaves: the blades, and what
  // no blade may cover (knobs and fruit: hard) or only from its far end on (stalks); the labels
  const nb = [], ns = [];
  let bs = [];
  const mark = (x, y, fruit = false) => stalks.add(x, y, { mx: x, my: y, r: 0, n: 1, px: [x], py: [y], hid: 0, hard: true, fruit });
  const xt = trunk.pts.map((p) => p[0]), yt0 = trunk.pts[0][1], dyt = (trunk.pts[trunk.pts.length - 1][1] - yt0) / (trunk.pts.length - 1);
  const row = (y) => Math.max(0, Math.min(xt.length - 1, Math.round((y - yt0) / dyt)));
  const atTrunk = (x, y, m) => { const i = row(y); return y > yt0 && Math.abs(x - xt[i]) < trunk.r[i] + m; };

  // ---------------------------------------------- fruit, on some, hanging straight down; where
  // it hangs no blade may cover it
  const fruitOn = (k) => {
    const { q, T, ell } = k;
    if (!T.fruit || k.tipward > 0.3 || k.z < -0.35 || !q.chance(T.fruitP / 100)) return;
    const n = q.int(...T.fruitN), rad = ell * q.range(0.158, 0.176), f = hang(q, n, rad, ell);
    const list = f.map((p) => ({ x: k.ox + p.x, y: k.oy + p.y, r: rad * q.range(0.93, 1.06) }));
    const bad = (x, y, m) => boxes.some((b) => x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m);
    near('stalks', k.ox, k.oy, ell * 1.5, ns);
    for (const p of list) {
      if (bad(p.x, p.y, rad) || p.x < P.margin || p.x > 1 - P.margin || atTrunk(p.x, p.y, rad * 1.6)) return;
      for (const o of ns) if (o.hard && Math.hypot(o.mx - p.x, o.my - p.y) < p.r + (o.fruit ? rad * 1.1 : rad * 0.25)) return;
    }
    const F = { kind: 'fruit', which: T.fruit, stage: k.stage, ox: k.ox, oy: k.oy, list, ell, seed: seedOf(q) };
    F.x0 = Math.min(k.ox, ...list.map((p) => p.x)) - rad * 1.6; F.x1 = Math.max(k.ox, ...list.map((p) => p.x)) + rad * 1.6;
    F.y0 = k.oy - rad; F.y1 = Math.max(...list.map((p) => p.y)) + rad * 1.7;
    front.push(F);
    k.fruit = true;
    for (const p of list) for (const [i, j] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.65], [0, -0.65]]) mark(p.x + i * p.r, p.y + j * p.r, true);
  };

  // ---------------------------------------------- a leaf, if there is room for it
  // (a blade reaches a little further than the points it is looked at: the larger, the more)
  const xMin = ST.gold.leaf / 8, xMax = 1 - xMin, PT = new Float64Array(2 * NF), SX = [0, 0, 0], SY = [0, 0, 0], hides = [];
  const tryLeaf = (l, k, layer) => {
    const { R } = l, at = row(l.my);
    for (let i = 0; i < NF; i++) {
      const al = FAN[i][0] * l.fa * R, ac = FAN[i][1] * l.fc * R, x = l.bx + l.ux * al - l.uy * ac;
      // (within the page, and on its own side of the trunk)
      if (x < xMin || x > xMax || (k.side && k.side * (x - xt[at]) < 0)) return false;
      PT[2 * i] = x; PT[2 * i + 1] = l.by + l.uy * al + l.ux * ac;
    }
    for (let j = 0; j < 3; j++) {
      const t = j === 0 ? 0.34 : j === 1 ? 0.66 : 0.9, u = 1 - t;
      SX[j] = u * u * l.ox + 2 * u * t * l.cx + t * t * l.bx; SY[j] = u * u * l.oy + 2 * u * t * l.cy + t * t * l.by;
    }
    for (const b of bs) {
      for (let i = 0; i < NF; i++) if (PT[2 * i] > b.x0 && PT[2 * i] < b.x1 && PT[2 * i + 1] > b.y0 && PT[2 * i + 1] < b.y1) return false;
      for (let j = 0; j < 3; j++) if (SX[j] > b.x0 && SX[j] < b.x1 && SY[j] > b.y0 && SY[j] < b.y1) return false;
    }
    if (layer < 0 && atTrunk(l.mx, l.my, 0)) return false;       // behind the trunk it would be lost
    hides.length = 0;
    // what it would cover: no knob, no fruit; a stalk only from some point on to its end
    for (const o of ns) {
      const dx = o.mx - l.mx, dy = o.my - l.my, d = R + o.r;
      if (dx * dx + dy * dy > d * d) continue;
      let m = o.hid;
      for (let i = 0; i < o.n; i++) if (!(m >> i & 1) && hit(l, o.px[i], o.py[i], 1.06)) m |= 1 << i;
      if (m === o.hid) continue;
      if (o.hard || m + (m & -m) !== 32) return false;
      hides.push(o, m);
    }
    // its own stalk runs over no blade on its side of the wood; and it hides, and is hidden, only so much
    let over = 0, casts = layer > 0;
    for (const o of nb) {
      const same = o.layer === layer;
      if (same && (hit(o, l.ox, l.oy, 1.05) || hit(o, SX[0], SY[0], 1) || hit(o, SX[1], SY[1], 1) || hit(o, SX[2], SY[2], 1))) return false;
      const dx = o.mx - l.mx, dy = o.my - l.my, d = 0.95 * (R + o.R);
      if (dx * dx + dy * dy > d * d) continue;
      if (same) for (let i = 0; i < NF; i++) if (hit(o, PT[2 * i], PT[2 * i + 1], 0.94)) over |= 1 << i;
      let m = o.hid;
      for (let i = 0; i < NF; i++) if (!(m >> i & 1) && hit(l, o.pts[2 * i], o.pts[2 * i + 1], 0.94)) m |= 1 << i;
      if (m === o.hid) continue;
      casts = true;
      if (bits(m) > (same ? 4 : 6)) return false;
      hides.push(o, m);
    }
    if (bits(over) > 5) return false;
    for (let i = 0; i < hides.length; i += 2) hides[i].hid = hides[i + 1];
    l.pts = PT.slice(); l.hid = 0; l.casts = casts || over > 0;
    blades.add(l.mx, l.my, l); nb.push(l);
    const px = [], py = [];
    for (const t of AT) { const u = 1 - t; px.push(u * u * l.ox + 2 * u * t * l.cx + t * t * l.bx); py.push(u * u * l.oy + 2 * u * t * l.cy + t * t * l.by); }
    const st = { mx: px[2], my: py[2], r: Math.hypot(px[2] - l.ox, py[2] - l.oy) * 1.4, n: 5, px, py, hid: 0, hid0: 0, hard: false };
    stalks.add(st.mx, st.my, st); ns.push(st); items.push(l, st);
    (layer < 0 ? back : front).push(l);
    return true;
  };

  // the leaves of a knob: their stalks spread from its end, arching over as they go out
  const bear = (k, layer) => {
    const { q, T, ell } = k, young = k.young;
    near('blades', k.ox, k.oy, ell * 2.75, nb); near('stalks', k.ox, k.oy, ell * 2.3, ns);
    bs = boxes.filter((b) => b.x1 > k.ox - ell * 1.5 && b.x0 < k.ox + ell * 1.5 && b.y1 > k.oy - ell * 1.5 && b.y0 < k.oy + ell * 1.5);
    const n = k.end ? q.int(3, 5) : k.tipward > 0.45 ? q.int(1, 2) : q.int(...T.n) - (k.fruit ? 1 : 0);
    const facing = Math.abs(k.z), wide = young ? 46 + 22 * facing : lerp(62, 128, facing ** 1.4) * lerp(1, 0.72, k.tipward);
    // young shoots turn to the light
    const at = young ? Math.atan2(k.ay - 0.75, k.ax) : Math.atan2(k.ay - 0.12, k.ax);
    let borne = 0;
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 6; tries++) {
        const slot = n > 1 ? ((i + (tries ? q.range(-1, 1) * tries * 0.45 : 0)) / (n - 1) - 0.5) * 2 : q.sym(0.5);
        const a0 = at + (clamp(slot, -1.25, 1.25) * wide + q.sym(15)) * RAD;
        const level = Math.cos(a0), way = level > 0 ? 1 : -1;     // it falls over to its own side
        const g = young ? 0.25 : 1, arch = way * g * (q.range(10, 36) * Math.abs(level) + q.range(0, 10) * (Math.sin(a0) < 0 ? 1 : 0)) * RAD;
        const size = q.range(0.8, 1.08) * (k.end ? 0.88 : lerp(1, 0.82, k.tipward)) * (tries > 3 ? 0.84 : 1);
        const long = ell * (young ? q.range(0.34, 0.56) : q.range(0.36, 0.64)) * size * (1 - 0.45 * facing * q.u()) * (tries > 3 ? 0.8 : 1);
        const a1 = a0 + arch, fall = a1 + way * g * (q.range(0, 30) * Math.abs(Math.cos(a1)) * RAD) + q.sym(13) * RAD;
        const cx = k.ox + Math.cos(a0) * long * 0.52, cy = k.oy + Math.sin(a0) * long * 0.52;
        const bx = cx + Math.cos(a1) * long * 0.5, by = cy + Math.sin(a1) * long * 0.5;
        const pose = Math.floor(q.u() * POSES.length), p = POSES[pose], ux = Math.cos(fall), uy = Math.sin(fall);
        const Rb = ell * (young ? q.range(0.42, 0.54) : q.range(0.54, 0.66)) * size;
        const l = { kind: 'leaf', ell0: ell0(T, young), stage: k.stage, ox: k.ox, oy: k.oy, cx, cy, bx, by, ux, uy, a: fall, R: Rb, fa: p.fa, fc: p.fc, ia: 1 / p.fa, ic: 1 / p.fc, c2: young ? COS2 * 2.56 : COS2, pose, young, layer,
          mx: bx + ux * Rb * 0.55 * p.fa, my: by + uy * Rb * 0.55 * p.fa, w: ell * (young ? 0.034 : 0.026) * q.range(0.9, 1.1), v: q.u(), ripe: k.ripe, x0: 0, x1: 0, y0: 0, y1: 0, pts: null, hid: 0, hid0: 0, casts: false };
        if (!tryLeaf(l, k, layer)) continue;
        l.x0 = Math.min(l.ox, l.mx - Rb * 1.15); l.x1 = Math.max(l.ox, l.mx + Rb * 1.25);
        l.y0 = Math.min(l.oy, l.my - Rb * 1.15); l.y1 = Math.max(l.oy, l.my + Rb * 1.3);
        borne++;
        break;
      }
    }
    return borne;
  };

  return (y0, y1) => {
    const there = limbs.filter((b) => b.box.y1 > y0 && b.box.y0 < y1);
    return [onTrunk(), ...there.filter((b) => b.place % 2 === 0).map(onLimb), ...there.filter((b) => b.place % 2 === 1).map(onLimb)];
  };
}

// the longest a stage's blades are
const ell0 = (T, young) => T.leaf * (young ? 0.56 : 0.69);

// n fruit hanging together from a knob: where each hangs, touching, the lower ones in front
function hang(q, n, rad, ell) {
  const f = [];
  for (let i = 0; i < n; i++) f.push({ x: (n > 1 ? (i % 3) / 2 - 0.5 : 0) * ell * 0.5 + q.sym(0.08) * ell, y: ell * (0.42 + 0.17 * Math.floor(i / 2) + q.range(0, 0.12)) });
  for (let pass = 0; pass < 50; pass++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = f[j].x - f[i].x || 1e-5, dy = f[j].y - f[i].y, d = Math.hypot(dx, dy), min = rad * 1.66;
      if (d < min) { const m = (min - d) / d * 0.5; f[i].x -= dx * m; f[i].y -= dy * m; f[j].x += dx * m; f[j].y += dy * m; }
    }
    for (const a of f) { a.x *= 0.985; a.y = clamp(a.y + (0.4 * ell - a.y) * 0.012, 0.32 * ell, 0.98 * ell); }
  }
  return f.sort((a, b) => a.y - b.y);
}
