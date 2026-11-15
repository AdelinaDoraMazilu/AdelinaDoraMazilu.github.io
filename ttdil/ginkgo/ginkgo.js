/*
 * ginkgo.js: the ginkgo branch on "Things to do in life": the fan-shaped,
 * two-lobed leaf, the cluster of leaves on each spur shoot, the young leaves
 * at the tip, and the colors (the branch itself is in branch.js).
 *
 * florilegium (https://github.com/kevinraymond/florilegium) has no ginkgo; this
 * one is drawn in its hand, with steps ported from florilegium-native.lua's petal
 * and leaflet (the wash, mottle, darker brush strokes from the base, the pooled
 * rim, white streaks lifted out, fine dark veins, levels of detail by size). The
 * ginkgo's own parts (the fan, its notch, the forking veins, the spur clusters)
 * and the realistic leaf the page uses are new.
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
 * Lengths are in the leaf's own units (a leaf, stalk and blade, is 1 long),
 * angles in degrees, +y up (the caller flips the canvas once at the root). A
 * brush `b` is { p: Pen, r: rng, ramp: Ramp }: colors are tones of b.ramp.
 */

import { rng, Ramp, Pen, WHITE, blob, oklchClamped, CM } from './ink.js';

const RAD = Math.PI / 180;
const sin = (a) => Math.sin(a * RAD);
const cos = (a) => Math.cos(a * RAD);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const tone = (b, t) => b.ramp.tone(t);

// ---------------------------------------------------------------- mottle
// blotches and specks over (x0,y0)-(x1,y1), inside the clip; with `drift` the x
// range moves, as florilegium's does (florilegium-native.lua's \flo@vmottle)
function mottle(b, x0, y0, x1, y1, n, size, dark, light, nspk, drift) {
  const { p, r } = b;
  let xa = x0, xb = x1;
  for (let k = 0; k < n; k++) {
    const mx = r.range(xa, xb), my = r.range(y0, y1);
    const mr = size * r.range(0.5, 1.4);
    const ms = mr * r.range(0.5, 1);
    const pts = blob(r, mx, my, mr, ms, 0.35, 7);
    if (drift) { xa = pts[5][0]; xb = pts[0][0]; }
    if (r.chance(0.6)) {
      const c = tone(b, dark + r.sym(0.06));
      p.smooth(pts, true); p.fill(c, r.range(0.10, 0.22), true);
    } else {
      const c = tone(b, light + r.sym(0.06));
      p.smooth(pts, true); p.fill(c, r.range(0.12, 0.26), false);
    }
  }
  if (nspk > 0) {
    for (let k = 0; k < nspk; k++) {
      const mx = r.range(xa, xb), my = r.range(y0, y1);
      const mr = size * r.range(0.03, 0.08);
      const ma = r.range(0, 180);
      const sc = mr * cos(ma), ss = mr * sin(ma);
      p.moveto(mx + sc, my + ss); p.lineto(mx - 0.6 * ss, my + 0.6 * sc);
      p.lineto(mx - sc, my - ss); p.lineto(mx + 0.6 * ss, my - 0.6 * sc); p.close();
      if (drift) { xa = mx + sc; xb = mx - 0.6 * ss; }
    }
    p.fill(tone(b, dark - 0.08), r.range(0.3, 0.5), true);
  }
}

// three tables of 256 noise gradients, and their sum at x (florilegium's \flo@vfbm, \flo@vwave)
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

// ---------------------------------------------------------------- the leaf
// a ginkgo leaf along +y, length 1: a thin stalk, then the blade, a fan opening
// from the stalk's end to a broad wavy margin, split by a notch into two lobes.
// o: tone, u (cm per unit: the level of detail), open (1 a grown fan, less a young
// one still half folded), notch (its depth's scale), veins ([min, max] primary
// veins), veinOp (their opacity's scale)
export function leaf(b, o) {
  const { p, r } = b;
  const tz = o.tone, u = o.u, open = o.open ?? 1;
  const fine = u > 0.45, tiny = u < 0.12;
  const pl = r.range(0.34, 0.42) * (open < 1 ? 0.8 : 1);   // the stalk
  const R = 1 - pl;                                         // the blade, from the stalk's end
  const th = open * r.range(66, 78);                        // the fan's half-angle
  const notchD = (r.chance(0.8) ? r.range(0.14, 0.34) : r.range(0.03, 0.08)) * (o.notch ?? 1);
  const notchW = r.range(4, 8) / Math.max(0.5, open);
  const lobes = [1 + r.sym(0.05), 1 + r.sym(0.05)];        // the two halves, never quite equal
  const skew = r.sym(5);                                    // nor the notch quite central
  const g = fbm(r);
  const bend = r.sym(0.05);

  // the stalk, a little curved
  p.taper(0, 0, bend * 0.4, pl * 0.35, bend * 0.6, pl * 0.7, 0, pl + 0.03, 0.022, 0.014);
  p.fill(tone(b, tz - 0.1), 1);

  // the blade's radius at angle phi from its axis, as a fraction of R
  const margin = (phi) => {
    const a = Math.abs(phi);
    const sh = Math.max(0, Math.sin(90 * clamp01((th - a) / (0.3 * th)) * RAD)) ** 0.6;  // a rounded shoulder
    let m = (0.72 + 0.28 * sh) * (phi < skew ? lobes[0] : lobes[1]);
    m *= 1 + 0.035 * wave(g, phi / 10 + 50) + 0.015 * wave(g, phi / 3 + 90);        // wavy, crenate
    const dn = Math.abs(phi - skew) / notchW;
    if (dn < 1) m -= notchD * (1 - dn) ** 1.4;
    return m;
  };
  const at = (phi, rr) => [rr * sin(phi), pl + rr * cos(phi)];
  const sideAngle = (q) => th * (0.88 + 0.12 * q);           // the sides flare a little
  const out = [[0, pl - 0.005]];
  const sideEnd = margin(-th) * R;
  for (let k = 1; k <= 5; k++) { const q = k / 5; out.push(at(-sideAngle(q), 0.06 * R + q * (sideEnd - 0.06 * R))); }
  const steps = Math.max(24, Math.round(2 * th / (fine ? 2.2 : 4)));
  for (let k = 1; k < steps; k++) { const phi = -th + 2 * th * k / steps; out.push(at(phi, margin(phi) * R)); }
  for (let k = 5; k >= 1; k--) { const q = k / 5; out.push(at(sideAngle(q), 0.06 * R + q * (margin(th) * R - 0.06 * R))); }

  p.smooth(out, true); p.clip();
  p.poly([[-1.2, pl - 0.1], [1.2, pl - 0.1], [1.2, 1.3], [-1.2, 1.3]], true); p.fill(tone(b, tz), 1);
  // the heart: paler toward the stalk (florilegium's petal heart, white blobs)
  if (!tiny) {
    for (let k = 1; k <= 6; k++) {
      p.smooth(blob(r, 0, pl, R * (0.08 + 0.05 * k), R * (0.05 + 0.045 * k), 0.28, 9), true); p.fill(WHITE, 0.045);
    }
  }
  if (fine) mottle(b, -R, pl + 0.15 * R, R, pl + R, 15, 0.075, tz - 0.16, tz + 0.2, 12, true);
  else if (!tiny) mottle(b, -R, pl + 0.15 * R, R, pl + R, 6, 0.075, tz - 0.16, tz + 0.2, 0, true);
  // darker brush strokes running out from the base, along the fan
  if (fine) {
    const n = r.int(5, 8);
    for (let k = 0; k < n; k++) {
      const phi = r.sym(th * 0.9), ra = r.range(0.15, 0.4) * R, rb = r.range(0.7, 1.0) * R;
      const [xa, ya] = at(phi * 0.9, ra), [xb, yb] = at(phi, rb);
      const tw = r.range(0.03, 0.07);
      p.taper(xa, ya, xa + (xb - xa) * 0.3, ya + (yb - ya) * 0.35, xb * 0.97, ya + (yb - ya) * 0.7, xb, yb, tw, 0.005);
      p.fill(tone(b, tz - 0.25), r.range(0.12, 0.25), true);
    }
  }
  // pooling: the outline restroked wide and soft (as wide as on a petal the blade's size)
  if (!tiny) { p.smooth(out, true); p.stroke(tone(b, 0.08), 1.6 * u * R * 0.75, 0.3, true); }
  // white streaks lifted out, fanning from the stalk
  const ns = tiny ? 3 : r.int(4, 6);
  for (let k = 1; k <= ns; k++) {
    const f = (k - 0.5) / ns * 2 - 1 + r.sym(0.06);
    const phi = f * th * 0.85;
    const len = r.range(0.35, 0.75) * R * (1 - 0.3 * f * f);
    const [xb, yb] = at(phi, len), [xm, ym] = at(phi * 0.7 + r.sym(2), len * 0.55);
    p.taper(0, pl, xm * 0.5, pl + (ym - pl) * 0.5, xm, ym, xb, yb, r.range(0.016, 0.03), 0.002);
    p.fill(WHITE, r.range(0.3, 0.5));
  }
  // the veins: fine, forking again and again, fanning from the stalk to the margin
  if (!tiny) {
    const [v0, v1] = o.veins || [14, 18];
    const nv = Math.max(4, Math.round(r.int(v0, v1) * (fine ? 1 : 0.6)));
    const span = th * 0.96, c = tone(b, 0.1), w = fine ? 0.15 : 0.12;
    const vein = (pts) => { p.smooth(pts, false); p.stroke(c, w, r.range(0.16, 0.28) * (o.veinOp ?? 1), true); };
    for (let i = 0; i < nv; i++) {
      const phi = -span + (i + 0.5) / nv * 2 * span;
      const d = span / nv * 0.5;
      const rf = r.range(0.22, 0.42) * R;
      const fork = at(phi, rf);
      for (const sg of [-1, 1]) {
        const p2 = phi + sg * d;
        if (r.chance(0.4)) {                               // forks once more toward the margin
          const r2 = r.range(0.55, 0.78) * R, f2 = at(p2, r2);
          for (const s2 of [-1, 1]) {
            const p3 = p2 + s2 * d * 0.5;
            vein([[0, pl], at(phi, rf * 0.5), fork, at(p2, (rf + r2) / 2), f2, at(p3, margin(p3) * R * 1.05)]);
          }
        } else {
          vein([[0, pl], at(phi, rf * 0.5), fork, at(p2, (rf + R) / 2), at(p2, margin(p2) * R * 1.05)]);
        }
      }
    }
  }
  p.unclip();
}

// ---------------------------------------------------------------- the realistic leaf
// The page's leaf: drawn for realism rather than in florilegium's hand (no lifted
// streaks, pooled rim or mottle), from the same core (rng, noise, OKLCH, the pen).
// A ginkgo leaf: the stalk; a fan whose width varies from leaf to leaf; an
// irregularly wavy, finely scalloped margin, split by a notch that is deep on some
// leaves, moderate or barely there on most (a spur shoot's leaves are rarely the
// deeply two-lobed ones); dense veins that enter from the stalk and fork again and
// again, running out to the margin. The blade is gently pleated along its veins
// and cupped, lit from the upper left; the gold has green left along it, browned
// edges and spots; a faint sheen; overlapping leaves shade the ones behind.

const LIGHT = [-0.55, 0.83];                     // the light, on the page (y up): from the upper left
const rgba = (c, a) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

// the leaf's shape: its numbers and outline (made first, so a leaf in front can
// shade the ones behind before it is painted)
export function leafShape(r, o = {}) {
  const open = o.open ?? 1;
  const pl = r.range(0.36, 0.46) * (open < 1 ? 0.85 : 1);
  const R = 1 - pl;
  const th = open * r.range(52, 82);
  const k = r.u(), deep = o.deep ?? 0.35;
  let notchD = k < deep ? r.range(0.18, 0.36) : k < 0.8 ? r.range(0.06, 0.15) : r.range(0, 0.035);
  notchD *= o.notch ?? 1;
  const notchW = r.range(3, 7) / Math.max(0.5, open);
  const extra = r.chance(0.3) ? { at: (r.chance(0.5) ? -1 : 1) * th * r.range(0.4, 0.62), d: r.range(0.03, 0.08), w: r.range(3, 6) } : null;
  const lobes = [1 + r.sym(0.06), 1 + r.sym(0.06)];
  const skew = r.sym(5);
  const g = fbm(r);
  const margin = (phi) => {
    const a = Math.abs(phi);
    const sh = Math.max(0, Math.sin(90 * clamp01((th - a) / (0.28 * th)) * RAD)) ** 0.55;   // a rounded shoulder
    let m = (0.7 + 0.3 * sh) * (phi < skew ? lobes[0] : lobes[1]);
    m *= 1 + 0.04 * wave(g, phi / 11 + 50) + 0.014 * wave(g, phi / 2.5 + 90) + 0.006 * wave(g, phi / 0.9 + 140);
    const dn = Math.abs(phi - skew) / notchW;
    if (dn < 1) m -= notchD * (1 - dn) ** 1.4;
    if (extra) { const de = Math.abs(phi - extra.at) / extra.w; if (de < 1) m -= extra.d * (1 - de) ** 1.5; }
    return Math.max(0.05, m);
  };
  const at = (phi, rr) => [rr * sin(phi), pl + rr * cos(phi)];
  const side = (q) => th * (0.86 + 0.14 * q);       // the wedge's sides flare a little
  const outline = [[0, pl - 0.004]];
  const e0 = margin(-th) * R, e1 = margin(th) * R;
  for (let i = 1; i <= 6; i++) { const q = i / 6; outline.push(at(-side(q), 0.03 * R + q * (e0 - 0.03 * R))); }
  const steps = Math.max(30, Math.round(2 * th / 1.2));
  for (let i = 1; i < steps; i++) { const phi = -th + 2 * th * i / steps; outline.push(at(phi, margin(phi) * R)); }
  for (let i = 6; i >= 1; i--) { const q = i / 6; outline.push(at(side(q), 0.03 * R + q * (e1 - 0.03 * R))); }
  const folds = [0, 1, 2].map(() => ({ l: r.range(20, 40), ph: r.range(0, 360), a: r.range(0.5, 1) }));
  return { pl, R, th, margin, at, outline, g, folds, cup: r.sym(1), bend: r.sym(0.05) };
}

// a soft elliptical spot: rx along the angle `rot` (degrees), ry across
function softDot(ctx, x, y, rx, ry, rot, c, a, comp = 'source-over') {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot * RAD); ctx.scale(rx, ry);
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = comp; ctx.fillStyle = gr;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// the shadow a leaf casts on what is already painted (the leaves behind it), soft,
// down and to the right: the shape is drawn far off the canvas and only its shadow
// brought back
export function castShadow(p, s) {
  const ctx = p.ctx, upx = p.unit(), m = ctx.getTransform(), BIG = 30000;
  ctx.save();
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e + BIG, m.f);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 1;
  ctx.shadowColor = 'rgba(0,0,0,0.34)';
  ctx.shadowBlur = Math.max(2, 0.035 * upx);
  ctx.shadowOffsetX = -BIG + 0.02 * upx;
  ctx.shadowOffsetY = 0.03 * upx;
  ctx.fillStyle = '#000';
  p.smooth(s.outline, true);
  ctx.fill();
  p.discard();
  ctx.restore();
}

// paint the leaf s (from leafShape). o: colors (see palette), rot (the rotation, in
// degrees, from the leaf's frame to the motif's) and mirror (the motif mirrored),
// so the light falls from the same side on every leaf
export function paintLeaf(b, s, o) {
  const { p, r } = b;
  const ctx = p.ctx, C = o.colors, upx = p.unit();
  const { pl, R, th, at, outline, g } = s;
  // the light in the leaf's own frame (the mirror and rotation undone)
  const lx = o.mirror ? -LIGHT[0] : LIGHT[0], ly = LIGHT[1], ar = -(o.rot || 0) * RAD;
  const L = [lx * Math.cos(ar) - ly * Math.sin(ar), lx * Math.sin(ar) + ly * Math.cos(ar)];
  const fill = (style, a = 1, comp = 'source-over') => {
    ctx.globalAlpha = a; ctx.globalCompositeOperation = comp; ctx.fillStyle = style;
    ctx.fillRect(-1.3, pl - 0.15, 2.6, 1.5);
  };
  const line = (style, w, a = 1, comp = 'source-over') => {
    ctx.globalAlpha = a; ctx.globalCompositeOperation = comp; ctx.strokeStyle = style;
    ctx.lineWidth = Math.max(w, 0.6 / upx); ctx.stroke();
  };

  // the stalk, round: a shadow down one side, the light down the other
  const bd = s.bend, ls = L[0] >= 0 ? 1 : -1;
  p.taper(0, 0, bd * 0.4, pl * 0.35, bd * 0.6, pl * 0.7, 0, pl + 0.03, 0.02, 0.013); p.fill(C.petiole, 1);
  p.taper(-ls * 0.005, 0.01, bd * 0.4 - ls * 0.005, pl * 0.35, bd * 0.6 - ls * 0.004, pl * 0.7, -ls * 0.003, pl, 0.007, 0.004);
  p.fill(C.shadow, 0.5, true);
  p.taper(ls * 0.004, 0.01, bd * 0.4 + ls * 0.004, pl * 0.35, bd * 0.6 + ls * 0.003, pl * 0.7, ls * 0.003, pl, 0.004, 0.0025);
  p.fill(WHITE, 0.4);

  p.smooth(outline, true); p.clip();
  // the color: paler and yellower toward the stalk
  const rg = ctx.createRadialGradient(0, pl, 0, 0, pl, R * 1.05);
  rg.addColorStop(0, rgba(C.inner, 1)); rg.addColorStop(0.5, rgba(C.mid, 1)); rg.addColorStop(1, rgba(C.outer, 1));
  fill(rg);
  // patches: green left along the gold, or paler, yellower streaks in the green
  for (let k = 0, n = r.int(C.patches[0], C.patches[1]); k < n; k++) {
    const phi = r.sym(th * 0.8), rho = r.range(0.15, 0.7) * R;
    const [x, y] = at(phi, rho);
    softDot(ctx, x, y, r.range(0.12, 0.3) * R, r.range(0.04, 0.09) * R, 90 - phi, C.patch, r.range(0.35, 0.6));
  }
  // the folds: the blade pleated along its veins and cupped, lit from one side
  if (ctx.createConicGradient) {
    const slope = (phi) => s.folds.reduce((v, f) => v + f.a * Math.cos((360 * phi / f.l + f.ph) * RAD), 0) * 0.6 + s.cup * phi / th;
    const hi = ctx.createConicGradient(0, 0, pl), lo = ctx.createConicGradient(0, 0, pl);
    hi.addColorStop(0, rgba(WHITE, 0)); lo.addColorStop(0, rgba(C.shadow, 0));
    const N = 56;
    for (let k = 0; k <= N; k++) {
      const phi = th * 1.06 - 2.12 * th * k / N;
      const t = [cos(phi), -sin(phi)];                 // across the fan, at phi
      const v = -slope(phi) * (t[0] * L[0] + t[1] * L[1]) + 0.25 * wave(g, phi / 6 + 200);
      const off = (90 - phi) / 360;
      hi.addColorStop(off, rgba(WHITE, Math.max(0, v) * C.foldLight));
      lo.addColorStop(off, rgba(C.shadow, Math.max(0, -v) * C.foldDark));
    }
    hi.addColorStop(1, rgba(WHITE, 0)); lo.addColorStop(1, rgba(C.shadow, 0));
    fill(lo, 1, 'multiply');
    fill(hi);
  }
  // the veins: two enter from the stalk and fork again and again, to the margin,
  // never closer there than about 3 device px
  const sp = Math.max(C.veinSpace, 3 / upx);
  const tiers = [[], [], []];
  const grow = (phi0, rho0, lo, hi, depth) => {
    const c = (lo + hi) / 2;
    const rf = 2 * sp / ((hi - lo) * RAD) * r.range(0.85, 1.35);
    const rmax = R * 1.12;
    const end = Math.min(Math.max(rf, rho0 + sp), rmax);
    const n = Math.max(2, Math.ceil((end - rho0) / 0.03));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const rho = rho0 + (end - rho0) * i / n;
      const q = clamp01((rho - rho0) / Math.max(1e-6, (end - rho0) * 0.7));
      pts.push(at(phi0 + (c - phi0) * q * q * (3 - 2 * q), rho));
    }
    tiers[Math.min(2, depth >> 1)].push(pts);
    if (end < rmax && depth < 9) { grow(c, end, lo, c, depth + 1); grow(c, end, c, hi, depth + 1); }
  };
  grow(0, 0, -th * 1.02, 0, 0); grow(0, 0, 0, th * 1.02, 0);
  const strokeTier = (list, dx, dy) => {
    ctx.beginPath();
    for (const pts of list) {
      ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
    }
  };
  const widths = [0.0046, 0.0034, 0.0025];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  tiers.forEach((list, k) => { strokeTier(list, 0, 0); line(rgba(C.vein, 1), widths[k], C.veinDark, 'multiply'); });
  const ox = L[0] * 0.0028, oy = L[1] * 0.0028;      // raised: lit on the side toward the light
  tiers.forEach((list, k) => { strokeTier(list, ox, oy); line(rgba(WHITE, 1), widths[k] * 0.6, C.veinLight); });
  // calmer toward the stalk, where the veins crowd
  const cb = ctx.createRadialGradient(0, pl, 0, 0, pl, R * 0.32);
  cb.addColorStop(0, rgba(C.inner, 0.75)); cb.addColorStop(1, rgba(C.inner, 0));
  fill(cb);
  // spots
  for (let k = 0, n = r.int(C.spots[0], C.spots[1]); k < n; k++) {
    const phi = r.sym(th * 0.9), rho = r.range(0.35, 0.95) * R, rr = r.range(0.01, 0.028);
    const [x, y] = at(phi, rho);
    softDot(ctx, x, y, rr, rr * r.range(0.6, 1), r.range(0, 180), C.spot, r.range(0.5, 0.8), 'multiply');
    softDot(ctx, x, y, rr * 0.4, rr * 0.35, r.range(0, 180), C.spot, 0.6, 'multiply');
  }
  // the margin browned (or yellowed) in places, unevenly
  if (C.edgeTint > 0 && ctx.createConicGradient) {
    const cg = ctx.createConicGradient(0, 0, pl);
    cg.addColorStop(0, rgba(C.edgeColor, 0));
    for (let k = 0; k <= 40; k++) {
      const phi = th * 1.05 - 2.1 * th * k / 40;
      cg.addColorStop((90 - phi) / 360, rgba(C.edgeColor, C.edgeTint * clamp01(-0.15 + 1.3 * wave(g, phi / 9 + 300))));
    }
    cg.addColorStop(1, rgba(C.edgeColor, 0));
    p.smooth(outline, true); line(cg, 0.05, 1, 'multiply'); p.discard();
    p.smooth(outline, true); line(cg, 0.022, 1, 'multiply'); p.discard();
  }
  // a faint sheen where the blade faces the light
  const phiL = Math.max(-th * 0.7, Math.min(th * 0.7, Math.atan2(L[0], L[1]) / RAD));
  const [sx, sy] = at(phiL, 0.55 * R);
  const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 0.5 * R);
  sg.addColorStop(0, rgba(WHITE, C.gloss)); sg.addColorStop(1, rgba(WHITE, 0));
  fill(sg);
  // the edge: a fine darker line, the blade's thickness
  p.smooth(outline, true); line(rgba(C.edge, 1), 0.012, 0.55); p.discard();
  p.unclip();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- clusters
// U: a leaf's cm per unit (the florilegium leaf's level of detail and stroke widths)
export const U_LEAF = 2.4;

// the bounds of a motif around its origin (the spur's tip), in leaf units, y up,
// drawn for a cluster on the right (a left one is mirrored): [x0, x1, y0, y1]
export const BOUNDS = {
  cluster: [-0.5, 1.2, -0.5, 1.2],
  young: [-0.6, 0.8, -0.3, 0.9],
  tip: [-0.65, 0.65, -0.2, 0.75],
};

// one leaf, of either style, its stalk's foot at (ox, oy) device px, pointing up
export function paintSingle(ctx, { style = 'real', seed, pal, ox, oy, unit }) {
  ctx.setTransform(unit, 0, 0, -unit, ox, oy);
  const pen = new Pen(ctx, unit / (U_LEAF * CM));
  const r = rng(seed);
  const b = { p: pen, r, ramp: pal.leaf };
  if (style === 'real') paintLeaf(b, leafShape(r, {}), { colors: pal.real.leaf, rot: 0 });
  else leaf(b, { tone: pal.q, u: U_LEAF, veins: pal.veins, veinOp: pal.veinOp });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// paint a motif into ctx with its origin at (ox, oy) device px and `unit` device px
// per leaf unit. kind: 'cluster' (a spur's 3 to 5 leaves, the largest the goal's),
// 'young' (two young leaves on the shoot's tip), 'tip' (the young leaves at the
// very end of the branch, around the direction `turn`, degrees, y up). side < 0
// mirrors it. style: 'real' (the page's) or 'florilegium'.
export function paintMotif(ctx, { kind, seed, pal, ox, oy, unit, side = 1, turn = 90, style = 'real' }) {
  ctx.setTransform(unit, 0, 0, -unit, ox, oy);        // the one flip: +y up
  const pen = new Pen(ctx, unit / (U_LEAF * CM));
  const r = rng(seed);
  const b = { p: pen, r, ramp: pal.leaf };
  const mirror = side < 0;
  if (mirror) { pen.scale(-1, 1); turn = 180 - turn; }
  const q = pal.q + r.sym(0.025);
  const leaves = [];
  if (kind === 'cluster') {
    const n = r.int(3, 5);
    const slots = [52, 78, 10, 66];
    for (let k = 0; k < n - 1; k++) leaves.push({ a: slots[k] + r.sym(6), s: r.range(0.58, 0.8), open: 1 });
    leaves.push({ a: 24 + r.sym(5), s: 1, open: 1 });           // the goal's leaf, in front
  } else if (kind === 'young') {
    leaves.push({ a: turn - 22 + r.sym(5), s: r.range(0.36, 0.42), open: r.range(0.5, 0.6), young: true });
    leaves.push({ a: turn + 18 + r.sym(5), s: r.range(0.3, 0.36), open: r.range(0.42, 0.5), young: true });
  } else {
    for (const [da, s, o] of [[-40, 0.42, 0.55], [38, 0.38, 0.5], [0, 0.32, 0.38]]) {
      leaves.push({ a: turn + da + r.sym(6), s: s * r.range(0.92, 1.06), open: o * r.range(0.9, 1.1), young: true });
    }
  }
  leaves.forEach((l, k) => {
    pen.push(); pen.rotate(l.a - 90); pen.scale(l.s);
    if (style === 'real') {
      const s = leafShape(r, { open: l.open, notch: l.young ? 1.2 : 1 });
      if (k > 0) castShadow(pen, s);
      paintLeaf(b, s, { colors: l.young ? pal.real.young : pal.real.leaf, rot: l.a - 90, mirror });
    } else {
      leaf(b, {
        tone: (l.young ? pal.young : q) + r.sym(0.03), u: U_LEAF * l.s, open: l.open,
        notch: l.young ? 1.3 : 1, veins: pal.veins, veinOp: pal.veinOp,
      });
    }
    pen.pop();
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- colors
// the leaves green on the dark page, autumn gold on the blue one; the wood
// grey-brown, light enough to read on the near-black page. `real` holds the
// realistic leaf's colors (OKLCH: lightness, chroma, hue); the rest is the
// florilegium style's ramp
const ok = (L, C, h) => oklchClamped(L, C, h);
export function palette(theme) {
  if (theme === 'light') {
    const leafC = {
      inner: ok(0.91, 0.14, 100), mid: ok(0.84, 0.16, 90), outer: ok(0.77, 0.16, 76),
      shadow: ok(0.55, 0.12, 70), petiole: ok(0.8, 0.13, 96), vein: ok(0.62, 0.12, 72), edge: ok(0.52, 0.11, 60),
      patch: ok(0.78, 0.15, 118), patches: [0, 3], spot: ok(0.5, 0.1, 55), spots: [1, 5],
      edgeColor: ok(0.55, 0.11, 58), edgeTint: 0.75,
      foldLight: 0.32, foldDark: 0.4, veinDark: 0.28, veinLight: 0.16, veinSpace: 0.0095, gloss: 0.16,
    };
    return {
      real: {
        leaf: leafC,
        young: { ...leafC, inner: ok(0.93, 0.14, 104), mid: ok(0.88, 0.15, 98), outer: ok(0.83, 0.15, 90), spots: [0, 1], edgeTint: 0.3 },
      },
      leaf: new Ramp('#e3a612', { chroma: 1.25, L: [0.5, 0.975] }),
      q: 0.5, young: 0.66,
      veins: [14, 18], veinOp: 1.5,
      // the bark, darker on the blue page so it stands against it
      wood: {
        lit: ok(0.56, 0.028, 68), shadow: ok(0.27, 0.02, 55), young: ok(0.52, 0.09, 108),
        fissure: ok(0.2, 0.02, 50), lenticel: ok(0.7, 0.03, 75), rim: ok(0.18, 0.02, 50),
        lichen: ok(0.62, 0.06, 128), pale: ok(0.66, 0.02, 80),
        youngLit: ok(0.6, 0.08, 108), youngShadow: ok(0.32, 0.05, 100),
        scale: ok(0.46, 0.07, 52), scaleDark: ok(0.24, 0.05, 45),
      },
    };
  }
  const leafC = {
    inner: ok(0.76, 0.15, 124), mid: ok(0.64, 0.15, 134), outer: ok(0.57, 0.14, 139),
    shadow: ok(0.38, 0.09, 142), petiole: ok(0.72, 0.13, 122), vein: ok(0.42, 0.1, 140), edge: ok(0.4, 0.09, 138),
    patch: ok(0.78, 0.15, 116), patches: [0, 2], spot: ok(0.45, 0.07, 95), spots: [0, 1],
    edgeColor: ok(0.62, 0.12, 108), edgeTint: 0.25,
    foldLight: 0.3, foldDark: 0.45, veinDark: 0.26, veinLight: 0.13, veinSpace: 0.0095, gloss: 0.14,
  };
  return {
    real: {
      leaf: leafC,
      young: { ...leafC, inner: ok(0.84, 0.15, 118), mid: ok(0.76, 0.16, 124), outer: ok(0.7, 0.16, 128), spots: [0, 0] },
    },
    leaf: new Ramp('#4c9a2a'),
    q: 0.5, young: 0.68,
    veins: [14, 18], veinOp: 1.5,
    // the bark, a light grey-brown so it reads on the near-black page
    wood: {
      lit: ok(0.72, 0.022, 75), shadow: ok(0.34, 0.018, 60), young: ok(0.62, 0.09, 110),
      fissure: ok(0.27, 0.02, 55), lenticel: ok(0.82, 0.03, 80), rim: ok(0.24, 0.02, 55),
      lichen: ok(0.74, 0.06, 128), pale: ok(0.8, 0.02, 85),
      youngLit: ok(0.72, 0.08, 110), youngShadow: ok(0.4, 0.05, 104),
      scale: ok(0.52, 0.07, 55), scaleDark: ok(0.3, 0.05, 48),
    },
  };
}
