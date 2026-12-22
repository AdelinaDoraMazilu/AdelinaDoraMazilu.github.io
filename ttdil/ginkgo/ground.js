/*
 * ground.js: the soil the ginkgo of "Things to do in life" stands in, seen from a little
 * above: dark, crumbly earth, paler toward its far edge, which rises a little behind the
 * trunk; stones and moss on it, and grass along its far edge. Its grain is worked out once,
 * as a tile that repeats without a seam; the rest is painted cell by cell from fixed seeds:
 * so the bands of the page (band.js) meet, and it is the same on every load.
 *
 * Built on code ported from florilegium (https://github.com/kevinraymond/florilegium):
 * the random generator, noise and OKLCH colors (ink.js).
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
 * Lengths in units of the page's width, y down.
 */

import { rng, oklchClamped } from './ink.js?v=3';
import { newCanvas, rgba } from './ginkgo.js?v=3';
import { lerp, clamp01 } from './geom.js?v=3';

const ok = oklchClamped;
const C = {
  dark: ok(0.13, 0.018, 48), mid: ok(0.285, 0.034, 56), light: ok(0.47, 0.042, 66),
  far: ok(0.45, 0.035, 70), near: ok(0.2, 0.03, 50),
  pebble: ok(0.62, 0.02, 70), pebbleDark: ok(0.3, 0.02, 62),
  moss: ok(0.45, 0.095, 128), mossLight: ok(0.62, 0.115, 122),
  grass: ok(0.6, 0.13, 124), grassDark: ok(0.42, 0.1, 130), dry: ok(0.7, 0.085, 96),
};
const CELL = 0.05, FLAT = 0.6;

// ---------------------------------------------------------------- the earth's grain
// a square of crumbly earth, lit from the upper left, that repeats without a seam: lumps of
// three sizes on uneven ground
const TILE = 384, GRAIN = 0.17;                                    // px, and units across
let earth = null;
function grain() {
  if (earth) return earth;
  const n = TILE, H = new Float32Array(n * n), r = rng(0x50117);
  // uneven ground: smooth noise, wrapped round
  for (const [cells, amp] of [[5, 1], [11, 0.55], [23, 0.3], [64, 0.16]]) {
    const g = Float32Array.from({ length: cells * cells }, () => r.sym(1)), k = cells / n;
    for (let y = 0; y < n; y++) {
      const fy = y * k, j = Math.floor(fy), v = fy - j, sv = v * v * (3 - 2 * v), a = j * cells, b = ((j + 1) % cells) * cells;
      for (let x = 0; x < n; x++) {
        const fx = x * k, i = Math.floor(fx), u = fx - i, su = u * u * (3 - 2 * u), i1 = (i + 1) % cells;
        H[y * n + x] += amp * ((g[a + i] * (1 - su) + g[a + i1] * su) * (1 - sv) + (g[b + i] * (1 - su) + g[b + i1] * su) * sv);
      }
    }
  }
  // lumps: round ones, half sunk, wherever they fall
  for (const [count, r0, r1] of [[110, 7, 14], [520, 3, 6.5], [1900, 1.3, 2.8]]) for (let k = 0; k < count; k++) {
    const cx = r.range(0, n), cy = r.range(0, n), rr = r.range(r0, r1), ry = rr * r.range(0.6, 0.9), up = rr * r.range(0.16, 0.34);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
      const dx = (x - cx) / rr, dy = (y - cy) / ry, d = dx * dx + dy * dy;
      if (d >= 1) continue;
      const o = ((y + n) % n) * n + ((x + n) % n);
      H[o] += up * Math.sqrt(1 - d);
    }
  }
  const c = newCanvas(n, n), ctx = c.getContext('2d', { willReadFrequently: true }), img = ctx.createImageData(n, n), px = img.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x];
    const l = 1 / Math.sqrt(1 + 0.36 * (dx * dx + dy * dy)), lit = (0.3 * dx + 0.34 * dy) * l + 0.72 * l, v = clamp01(0.5 + 1.05 * (lit - 0.66) + 0.06 * H[o]);
    const a = v < 0.5 ? C.dark : C.mid, b = v < 0.5 ? C.mid : C.light, t = v < 0.5 ? v * 2 : v * 2 - 1;
    px[o * 4] = lerp(a[0], b[0], t) * 255; px[o * 4 + 1] = lerp(a[1], b[1], t) * 255; px[o * 4 + 2] = lerp(a[2], b[2], t) * 255; px[o * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return (earth = c);
}

// paint the soil over the rectangle `rect` (units), `unit` device px per unit
export function paintGround(ctx, { g, rect, unit }) {
  const f = g.foot, px = 1 / unit;
  ctx.setTransform(unit, 0, 0, unit, -rect.x0 * unit, -rect.y0 * unit);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const x0 = rect.x0 - 0.03, x1 = rect.x1 + 0.03, yB = Math.max(f.bottom, rect.y1) + 0.2;
  const edge = f.horizon, depth = (y) => clamp01((y - f.yH) / (f.bottom - f.yH));       // 0 far, 1 near
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x0, yB);
  for (let x = Math.floor(x0 / 0.004) * 0.004; x <= x1 + 0.004; x += 0.004) ctx.lineTo(x, edge(x));
  ctx.lineTo(x1, yB); ctx.closePath(); ctx.clip();
  // the earth: its grain, paler and hazier far off, darker and richer near
  const pat = ctx.createPattern(grain(), 'repeat'), k = GRAIN / TILE;
  pat.setTransform(new DOMMatrix([k, 0, 0, k * 0.8, 0, f.yH]));
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = pat; ctx.fillRect(x0, f.yH - 0.2, x1 - x0, yB - f.yH + 0.2);
  const gr = ctx.createLinearGradient(0, f.yH - 0.02, 0, f.bottom);
  gr.addColorStop(0, rgba(C.far, 0.5)); gr.addColorStop(0.16, rgba(C.far, 0.2)); gr.addColorStop(0.4, rgba(C.near, 0.06)); gr.addColorStop(1, rgba(C.near, 0.34));
  ctx.fillStyle = gr; ctx.fillRect(x0, f.yH - 0.2, x1 - x0, yB - f.yH + 0.2);
  // cell by cell, each from its own seed: so whatever band paints a cell paints it alike
  const cells = [];
  for (let cy = Math.floor((f.yH - 0.06) / CELL); cy * CELL < Math.max(f.bottom, rect.y1) + CELL; cy++) {
    for (let cx = Math.floor((rect.x0 - 0.08) / CELL); cx * CELL < rect.x1 + 0.08; cx++) {
      if ((cy + 1) * CELL < rect.y0 - 0.08 || cy * CELL > rect.y1 + 0.08) continue;
      cells.push([cx, cy, rng((Math.imul(cx + 7919, 0x9e3779b1) ^ Math.imul(cy + 104729, 0x85ebca6b) ^ 0x5011) >>> 0)]);
    }
  }
  const pass = (key, fn) => { for (const [cx, cy, r0] of cells) fn(cx * CELL, cy * CELL, rng((r0.save() ^ key) >>> 0)); };
  const blot = (x, y, rx, ry, a, c, al, mid) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.rotate(a);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, rgba(c, al)); if (mid) rg.addColorStop(0.6, rgba(c, mid)); rg.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = rg; ctx.fillRect(-rx, -rx, 2 * rx, 2 * rx); ctx.restore();
  };
  // soft patches, lighter and darker, drier and damper
  pass(0x11, (x, y, r) => {
    for (let i = 0; i < 2; i++) {
      const light = r.chance(0.45), rr = r.range(0.02, 0.055);
      blot(x + r.range(0, CELL), y + r.range(0, CELL), rr, rr * FLAT * r.range(0.6, 1), r.range(0, 3.1), light ? C.light : C.dark, r.range(0.1, light ? 0.2 : 0.38));
    }
  });
  // moss, in patches
  pass(0x33, (x, y, r) => {
    if (!r.chance(0.13)) return;
    const mx = x + r.range(0, CELL), my = y + r.range(0, CELL), sc = lerp(0.6, 1.1, depth(my));
    for (let i = r.int(4, 8); i--;) blot(mx + r.sym(0.017) * sc, my + r.sym(0.008) * sc, r.range(0.004, 0.012) * sc, r.range(0.003, 0.006) * sc, r.range(0, 3), C.moss, r.range(0.3, 0.5), 0.22);
    ctx.beginPath();
    for (let i = r.int(40, 90); i--;) {
      const a = r.range(0, 6.283), d = r.u() ** 0.8 * 0.019 * sc, rr = r.range(0.0004, 0.0009) * sc, cx = mx + Math.cos(a) * d, cy = my + Math.sin(a) * d * 0.5;
      ctx.moveTo(cx + rr, cy); ctx.arc(cx, cy, rr, 0, 6.283);
    }
    ctx.fillStyle = rgba(C.mossLight, 0.4); ctx.fill();
  });
  // stones: half sunk, lit from the upper left
  pass(0x44, (x, y, r) => {
    for (let i = r.chance(0.42) ? r.int(1, 2) : 0; i--;) {
      const cx = x + r.range(0, CELL), cy = y + r.range(0, CELL), rr = (r.chance(0.12) ? r.range(0.004, 0.0068) : r.range(0.0014, 0.0034)) * lerp(0.6, 1.05, depth(cy)), n = 8, a0 = r.range(0, 6), P = [];
      for (let j = 0; j < n; j++) { const a = a0 + j / n * 6.283, q = rr * r.range(0.8, 1.12); P.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.72]); }
      const path = (dx, dy, m) => {
        ctx.beginPath();
        for (let j = 0; j < n; j++) {
          const a = P[j], b = P[(j + 1) % n], q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], at = (p) => [cx + (p[0] - cx) * m + dx, cy + (p[1] - cy) * m + dy];
          if (!j) { const z = P[n - 1]; ctx.moveTo(...at([(z[0] + a[0]) / 2, (z[1] + a[1]) / 2])); }
          ctx.quadraticCurveTo(...at(a), ...at(q));
        }
        ctx.closePath();
      };
      path(rr * 0.3, rr * 0.34, 1.08); ctx.fillStyle = 'rgba(8,4,0,0.45)'; ctx.fill();
      const pg = ctx.createRadialGradient(cx - rr * 0.4, cy - rr * 0.4, rr * 0.1, cx, cy, rr * 1.2);
      pg.addColorStop(0, rgba(C.pebble)); pg.addColorStop(1, rgba(C.pebbleDark));
      path(0, 0, 1); ctx.fillStyle = pg; ctx.fill();
    }
  });
  ctx.restore();

  // grass along the far edge, thicker here and there
  pass(0x66, (x, y, r) => {
    for (let i = 0; i < 9; i++) {
      const gx = x + r.range(0, CELL), back = r.u(), gy = edge(gx) + lerp(-0.001, 0.02, back * back);
      if (gy < y || gy > y + CELL) continue;
      const n = r.int(4, 10), h = r.range(0.007, 0.019) * (r.chance(0.2) ? 1.5 : 1);
      for (let b = 0; b < n; b++) {
        const lean = r.sym(0.62), bh = h * r.range(0.5, 1.1), bx = gx + r.sym(0.006), c = r.chance(0.2) ? C.dry : r.chance(0.5) ? C.grass : C.grassDark, w = Math.max(0.00055, 0.5 * px);
        ctx.beginPath(); ctx.moveTo(bx - w, gy + 0.001);
        ctx.quadraticCurveTo(bx + lean * bh * 0.3 - w * 0.6, gy - bh * 0.6, bx + lean * bh, gy - bh);
        ctx.quadraticCurveTo(bx + lean * bh * 0.3 + w * 0.6, gy - bh * 0.6, bx + w, gy + 0.001);
        ctx.closePath(); ctx.fillStyle = rgba(c); ctx.fill();
      }
    }
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
