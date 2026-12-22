/*
 * leaves.js: the leaves, buds and fruit of the ginkgo of "Things to do in life", put on the
 * tree where tree.js says they grow. A few dozen blades are drawn once for each stage
 * (ginkgo.js), each held its own way and turned to each of six directions, so the light
 * falls right on it; every leaf on the tree is a print of one of them, turned a little more
 * and scaled, on a stalk of its own, with its shade on what lies behind it. So thousands of
 * leaves take a fraction of a second.
 */

import { rng } from './ink.js?v=3';
import { lerp } from './geom.js?v=3';
import { leafShape, drawBlade, palette, between, newCanvas, bitmapOf, rgba } from './ginkgo.js?v=3';
import { fruitSprite } from './fruit.js?v=3';
import { POSES } from './tree.js?v=3';

const TURNS = 6;                                              // the directions a blade is drawn in
const prints = new Map(), shapes = new Map();                  // what has been drawn, by name; and the shapes it was drawn from
let printed = 0;

// how a stage's leaves are colored: a young leaf greens as the next stage nears; a turning
// one is green further out the higher it grows
const LEVELS = { bud: 3, green: 1, turning: 4, gold: 1 };
function colorsOf(stage, level) {
  const P = palette();
  if (stage === 'bud') return { C: between(P.bud, P.green, [0, 0.16, 0.36][level]), green: -2 };
  if (stage === 'turning') return { C: P.turning, green: [1.02, 0.78, 0.55, 0.32][level] };
  return { C: P[stage], green: -2 };
}
// (a blade held one way comes in every other of the colors only: half as many to draw)
const levelOf = (l) => {
  const n = LEVELS[l.stage];
  if (n === 1) return 0;
  const t = l.stage === 'bud' ? Math.max(0, l.ripe * 1.5 - 0.6) : l.ripe;
  const k = Math.max(0, Math.min(n - 1, Math.floor(t * n * 0.86 + l.v * 0.9 + (l.stage === 'bud' ? -0.35 : -0.05))));
  return (k + l.pose) % 2 ? (k + 1 < n && (k === 0 || l.v > 0.5) ? k + 1 : k - 1) : k;
};

// the print for a leaf: { img, ox, oy (its foot), turn (the direction it was drawn in), size (px
// long), shade (its shadow, a soft copy) }
function printOf(l, size) {
  const turn = ((Math.round(l.a / (2 * Math.PI) * TURNS) % TURNS) + TURNS) % TURNS, level = levelOf(l), name = `${l.stage},${l.pose},${turn},${level},${size}`;
  let p = prints.get(name);
  if (p) return p;
  if (printed > 4e7) { for (const q of prints.values()) for (const b of [q.img, q.shade.img]) if (b.close) b.close(); prints.clear(); printed = 0; }   // (never more than some 40 million pixels kept)
  const { C, green } = colorsOf(l.stage, level), young = l.stage === 'bud';
  const own = `${young},${l.pose},${level}`;                 // (its shape: the same one, whichever way it points)
  let s = shapes.get(own);
  if (!s) shapes.set(own, (s = leafShape(rng((0x51f1 + l.pose * 7919 + (young ? 31 : 0) + level * 577) >>> 0), young ? { open: 0.76, notch: 0.45 } : {})));
  const pose = young ? { ...POSES[l.pose], fold: POSES[l.pose].fold * 0.8 + 0.3 } : POSES[l.pose], a = turn / TURNS * 2 * Math.PI;
  const d = drawBlade(s, pose, a, size, C, { green: green + 0.1 * s.green });
  p = { ox: d.ox, oy: d.oy, turn: a, size, shade: shadeOf(d, size * 0.075), img: bitmapOf(d.canvas) };
  printed += d.w * d.h * 2;
  prints.set(name, p);
  return p;
}
// a leaf's shadow: its outline, soft (drawn far off the canvas, only its shadow falling on it)
function shadeOf(d, soft) {
  const m = Math.ceil(soft * 2), canvas = newCanvas(d.w + 2 * m, d.h + 2 * m), ctx = canvas.getContext('2d', { willReadFrequently: true }), far = canvas.width + 50;
  ctx.shadowColor = 'rgba(0,0,0,1)'; ctx.shadowBlur = soft * 1.5; ctx.shadowOffsetX = far;
  ctx.drawImage(d.canvas, m - far, m);
  return { img: bitmapOf(canvas), ox: d.ox + m, oy: d.oy + m };
}

// ---------------------------------------------------------------- painting
// paint the leaves and fruit of `list` that cross `rect` (units), in order, `unit` px a unit
export function paintLeaves(ctx, list, { rect, unit }) {
  const pal = palette(), sizes = new Map();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  for (const l of list) {
    if (l.y1 + PAD < rect.y0 || l.y0 - PAD > rect.y1 || l.x1 + PAD < rect.x0 || l.x0 - PAD > rect.x1) continue;
    if (l.kind === 'fruit') { paintFruit(ctx, l, rect, unit, pal); continue; }
    // (the prints are drawn nearly as large as the largest leaf)
    let size = sizes.get(l.stage);
    if (!size) { size = Math.max(6, Math.round(l.ell0 * unit * 0.88)); sizes.set(l.stage, size); }
    const p = printOf(l, size), k = l.R * unit / p.size, da = l.a - p.turn, c = Math.cos(da) * k, s = Math.sin(da) * k;
    const bx = (l.bx - rect.x0) * unit, by = (l.by - rect.y0) * unit;
    // its shade, on the leaves and the wood behind it (soft as it is, it needs no smoothing)
    if (l.casts) {
      const q = p.shade;
      ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = l.layer < 0 ? 0.3 : 0.4; ctx.imageSmoothingEnabled = false;
      ctx.setTransform(c, s, -s, c, bx + 0.05 * l.R * unit, by + 0.085 * l.R * unit);
      ctx.drawImage(q.img, -q.ox, -q.oy);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
    }
    stalk(ctx, l, rect, unit, pal[l.stage]);
    ctx.setTransform(c, s, -s, c, bx, by);
    ctx.drawImage(p.img, -p.ox, -p.oy);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// the leaves on the far side of the wood are in the shade of the rest: all that is on the canvas
// so far, each stage's in its own shadow's color, those between two stages in between. (Row by
// row, each in one color, and only where there are such leaves)
const ROW = 0.025, PAD = 0.006;
export function shadeFar(ctx, g, parts, { rect, unit }) {
  const pal = palette(), goals = g.slots.filter((o) => o.kind === 'goal'), px = (v, o) => Math.round((v - o) * unit), n0 = Math.floor(rect.y0 / ROW);
  const rows = Array.from({ length: Math.floor(rect.y1 / ROW) - n0 + 1 }, () => [[1e9, -1e9], [1e9, -1e9]]);      // from where to where, left and right of the trunk
  for (const p of parts) for (const l of p.back) {
    const side = l.x0 + l.x1 > 1 ? 1 : 0, last = Math.min(rows.length - 1, Math.floor((l.y1 + PAD) / ROW) - n0);
    for (let i = Math.max(0, Math.floor((l.y0 - PAD) / ROW) - n0); i <= last; i++) { const r = rows[i][side]; r[0] = Math.min(r[0], l.x0 - PAD); r[1] = Math.max(r[1], l.x1 + PAD); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop';
  rows.forEach(([L, R], i) => {
    if (L[1] > R[0]) { R[0] = Math.min(L[0], R[0]); R[1] = Math.max(L[1], R[1]); L[1] = -1e9; }                  // (where the two meet)
    const y = (n0 + i + 0.5) * ROW, k = goals.findIndex((o) => o.y > y), b = goals[k < 0 ? goals.length - 1 : k], a = k > 0 ? goals[k - 1] : b, t = a === b ? 0 : (y - a.y) / (b.y - a.y);
    const A = pal[a.stage].shadow, B = pal[b.stage].shadow, much = (o) => (o.stage === 'bud' ? 0.2 : 0.27), top = px((n0 + i) * ROW, rect.y0), h = px((n0 + i + 1) * ROW, rect.y0) - top;
    ctx.fillStyle = rgba(A.map((v, c) => lerp(v, B[c], t)), lerp(much(a), much(b), t));
    for (const [u, v] of [L, R]) if (v > u) ctx.fillRect(px(u, rect.x0), top, px(v, rect.x0) - px(u, rect.x0), h);
  });
  ctx.globalCompositeOperation = 'source-over';
}

// a leaf's stalk, from the knob to the blade's foot: round, a little thicker where it starts,
// shaded on one side and lit on the other
function stalk(ctx, l, rect, unit, C) {
  ctx.setTransform(unit, 0, 0, unit, -rect.x0 * unit, -rect.y0 * unit);
  const { ox, oy, cx, cy } = l, bx = l.bx + l.ux * l.R * 0.05, by = l.by + l.uy * l.R * 0.05, w = Math.max(l.w, 1.5 / unit);
  band(ctx, ox, oy, cx, cy, bx, by, w * 0.66, w * 0.42, 0);
  ctx.fillStyle = rgba(C.petioleDark); ctx.fill();
  band(ctx, ox, oy, cx, cy, bx, by, w * 0.4, w * 0.27, -w * 0.17);
  ctx.fillStyle = rgba(C.petiole); ctx.fill();
}
// a band along a curve, its half-width from wa to wb, moved toward the light by `off`
function band(ctx, x0, y0, x1, y1, x2, y2, wa, wb, off) {
  const n = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  const [ax, ay] = n(x1 - x0, y1 - y0), [mx, my] = n(x2 - x0, y2 - y0), [cx, cy] = n(x2 - x1, y2 - y1), wm = (wa + wb) / 2;
  const ex = off * 0.62, ey = off * 0.78;
  ctx.beginPath();
  ctx.moveTo(x0 + ax * wa + ex, y0 + ay * wa + ey);
  ctx.quadraticCurveTo(x1 + mx * wm + ex, y1 + my * wm + ey, x2 + cx * wb + ex, y2 + cy * wb + ey);
  ctx.lineTo(x2 - cx * wb + ex, y2 - cy * wb + ey);
  ctx.quadraticCurveTo(x1 - mx * wm + ex, y1 - my * wm + ey, x0 - ax * wa + ex, y0 - ay * wa + ey);
  ctx.closePath();
}

// fruit: each on its own stalk, hanging from the knob, the lower ones in front
function paintFruit(ctx, f, rect, unit, pal) {
  const r = rng(f.seed), C = pal[f.stage], w = f.ell * 0.03;
  for (const p of f.list) {
    const top = p.y - p.r * 0.93, mx = lerp(f.ox, p.x, 0.75), my = lerp(f.oy, top, 0.25);
    ctx.setTransform(unit, 0, 0, unit, -rect.x0 * unit, -rect.y0 * unit);
    band(ctx, f.ox, f.oy, mx, my, p.x, top, w * 0.5, w * 0.62, 0); ctx.fillStyle = rgba(C.petioleDark); ctx.fill();
    band(ctx, f.ox, f.oy, mx, my, p.x, top, w * 0.3, w * 0.38, -w * 0.13); ctx.fillStyle = rgba(C.petiole); ctx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const X = (p.x - rect.x0) * unit, Y = (p.y - rect.y0) * unit, R = p.r * unit;
    ctx.globalCompositeOperation = 'source-atop';
    const sh = ctx.createRadialGradient(X + R * 0.16, Y + R * 0.24, R * 0.75, X + R * 0.16, Y + R * 0.24, R * 1.35);
    sh.addColorStop(0, 'rgba(20,12,0,0.42)'); sh.addColorStop(1, 'rgba(20,12,0,0)');
    ctx.fillStyle = sh; ctx.fillRect(X - 2 * R, Y - 2 * R, 4 * R, 4 * R);
    ctx.globalCompositeOperation = 'source-over';
    const img = fruitSprite(f.which, Math.floor(r.u() * 4294967295), R);
    ctx.drawImage(img, X - img.width / 2, Y - img.height / 2);
    // the little collar its stalk ends in
    ctx.setTransform(unit, 0, 0, unit, -rect.x0 * unit, -rect.y0 * unit);
    const cap = (dy, a, b, c, al) => { ctx.beginPath(); ctx.ellipse(p.x, top - dy * p.r, p.r * a, p.r * b, 0, 0, 7); ctx.fillStyle = rgba(c, al); ctx.fill(); };
    cap(-0.05, 0.27, 0.11, C.petioleDark, 0.5); cap(0, 0.21, 0.09, C.petiole, 1);
  }
}

// the leaves lying on the ground: seen from above at a slant, so flatter than they are wide,
// each on its shadow, its stalk beside it
export function paintFallen(ctx, list, { rect, unit }) {
  const pal = palette();
  for (const l of list) {
    const m = l.R * 2.2;
    if (l.y + m < rect.y0 || l.y - m > rect.y1 || l.x + m < rect.x0 || l.x - m > rect.x1) continue;
    const size = Math.max(6, Math.round(0.0295 * unit * (l.R > 0.031 ? 1.7 : 1))), p = printOf({ stage: l.stage, pose: l.pose, a: l.a, v: l.v, ripe: l.ripe, layer: 1 }, size), k = l.R * unit / p.size, da = l.a - p.turn;
    // turned on the ground, then flattened by the slant; its middle at (x, y)
    const c = Math.cos(da) * k, s = Math.sin(da) * k, f = l.flat, mx = Math.cos(l.a) * l.R * 0.5, my = Math.sin(l.a) * l.R * 0.5 * f;
    const X = (l.x - rect.x0 - mx) * unit, Y = (l.y - rect.y0 - my) * unit, sh = 0.05 * l.R * unit;
    ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.62;
    const q = p.shade; ctx.setTransform(c, s * f, -s, c * f, X + sh, Y + sh * 1.2); ctx.drawImage(q.img, -q.ox, -q.oy);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // its stalk
    ctx.setTransform(unit, 0, 0, unit * f, (l.x - rect.x0 - mx) * unit, (l.y - rect.y0 - my) * unit);
    const a = l.a + Math.PI + l.turn, ex = Math.cos(a + l.bend) * l.long, ey = Math.sin(a + l.bend) * l.long, qx = Math.cos(a) * l.long * 0.55, qy = Math.sin(a) * l.long * 0.55, C = pal[l.stage];
    band(ctx, ex, ey, qx, qy, 0, 0, l.w * 0.75, l.w * 0.5, 0); ctx.fillStyle = rgba(C.petioleDark); ctx.fill();
    band(ctx, ex, ey, qx, qy, 0, 0, l.w * 0.42, l.w * 0.3, -l.w * 0.2); ctx.fillStyle = rgba(C.petiole); ctx.fill();
    ctx.setTransform(c, s * f, -s, c * f, X, Y); ctx.drawImage(p.img, -p.ox, -p.oy);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------------------------------------------------------------- buds
// at every knob's end the brown scales its leaves came out of; on the young shoots the green
// and cream ones of a bud just opened round the leaves' feet
export function paintScales(ctx, knobs, { rect, unit }) {
  const K = palette().scale, px = 1 / unit;
  ctx.setTransform(unit, 0, 0, unit, -rect.x0 * unit, -rect.y0 * unit);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const k of knobs) {
    if (k.z < -0.2) continue;
    const x = k.x + k.ax * k.len, y = k.y + k.ay * k.len, m = k.w * 4;
    if (x + m < rect.x0 || x - m > rect.x1 || y + m < rect.y0 || y - m > rect.y1) continue;
    const r = rng(k.seed ^ 0x2f6a3b1d), at = Math.atan2(k.ay, k.ax);
    if (k.young) {
      const n = r.int(2, 3) + (k.borne ? 0 : 1);
      for (let i = 0; i < n; i++) scale(ctx, x, y, at + (n > 1 ? (i / (n - 1) - 0.5) * (k.borne ? 2.3 : 0.9) : 0) + r.sym(0.25), k.w * r.range(1.3, 1.9), k.w * r.range(0.4, 0.55), [K.green, K.pale, K.cream], K.shade, px);
    }
    const size = k.w * 0.5;
    for (let i = 0; i < 4; i++) scale(ctx, x - k.ax * size * 0.7, y - k.ay * size * 0.7, at + (i / 3 - 0.5) * 2.2 + r.sym(0.15), size * r.range(0.9, 1.4), size * r.range(0.35, 0.5), null, null, px);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
const BROWN = 'rgb(112,82,58)', BROWN2 = 'rgb(84,58,40)', DARK = 'rgba(48,30,20,0.6)';
function scale(ctx, x, y, a, l, w, col, edge, px) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
  ctx.beginPath(); ctx.moveTo(...P(0, -w * 0.7));
  ctx.quadraticCurveTo(...P(l * 0.6, -w * 1.25), ...P(l, 0)); ctx.quadraticCurveTo(...P(l * 0.6, w * 1.25), ...P(0, w * 0.7)); ctx.closePath();
  if (col) {
    const g = ctx.createLinearGradient(x, y, x + c * l, y + s * l);
    g.addColorStop(0, rgba(col[0])); g.addColorStop(0.55, rgba(col[1])); g.addColorStop(1, rgba(col[2]));
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = rgba(edge, 0.55);
  } else { ctx.fillStyle = c * -0.6 + s * -0.8 > 0 ? BROWN : BROWN2; ctx.fill(); ctx.strokeStyle = DARK; }
  ctx.lineWidth = Math.max(px * 0.7, l * 0.05); ctx.stroke();
}
