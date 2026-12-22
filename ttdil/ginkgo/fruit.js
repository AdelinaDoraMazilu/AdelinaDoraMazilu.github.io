/*
 * fruit.js: the fruit of the ginkgo of "Things to do in life", drawn pixel by pixel as
 * lit spheres: 'green' (young, pale and dusty with bloom), 'ripe' (smooth, peach-orange,
 * mottled with bloom) and 'old' (golden, its skin wrinkled). tree.js and ginkgo.js say
 * where they hang.
 */

import { rng, oklchClamped } from './ink.js?v=3';

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// 3-D value noise in [-1, 1]: sampled on the sphere itself, so the skin has no seams
const T = (() => { const r = rng(0x3c71), t = new Float32Array(4096); for (let i = 0; i < 4096; i++) t[i] = r.sym(1); return t; })();
const at = (x, y, z) => T[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0 & 4095];
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); x -= i; y -= j; z -= k;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(at(i, j, k), at(i + 1, j, k), u), L(at(i, j + 1, k), at(i + 1, j + 1, k), u), v),
    L(L(at(i, j, k + 1), at(i + 1, j, k + 1), u), L(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w);
}

const ok = oklchClamped;
const SKIN = {
  green: { base: ok(0.795, 0.088, 122), bloom: ok(0.87, 0.06, 124), dark: ok(0.46, 0.085, 130), warm: ok(0.82, 0.115, 114), bloomAt: [-1.1, 1], bloomMax: 0.9 },
  ripe: { base: ok(0.73, 0.145, 60), bloom: ok(0.87, 0.07, 68), dark: ok(0.48, 0.125, 46), warm: ok(0.8, 0.14, 76), bloomAt: [-0.6, 1], bloomMax: 0.65 },
  old: { base: ok(0.79, 0.125, 74), bloom: ok(0.9, 0.075, 84), dark: ok(0.54, 0.115, 58), warm: ok(0.84, 0.13, 82), bloomAt: [0, 0.9], bloomMax: 0.5 },
};

// the wrinkles of an old fruit's skin: long soft folds, running into each other
function folds(x, y, z) {
  const a = x + 0.35 * noise3(x * 1.7 + 9, y * 1.7, z * 1.7), b = y + 0.35 * noise3(x * 1.7, y * 1.7 + 5, z * 1.7);
  const n = noise3(a * 2.5, b * 2.5, z * 2.5), m = noise3(a * 5.2 + 3, b * 5.2, z * 5.2 + 8);
  return -(1 - smooth(0, 0.34, Math.abs(n))) - 0.34 * (1 - smooth(0, 0.4, Math.abs(m)));
}

// a canvas 2.3 R across with the fruit at its middle, radius R px
export function fruitSprite(kind, seed, R) {
  const size = Math.max(4, Math.ceil(R * 2.3)), c = size / 2, r = rng(seed), K = SKIN[kind];
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = cv.getContext('2d', { willReadFrequently: true }), img = ctx.createImageData(size, size), px = img.data;
  const ox = r.range(0, 90), oy = r.range(0, 90), oz = r.range(0, 90), long = r.range(1.02, 1.09), lump = kind === 'old' ? 0.045 : 0.008;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let x = (i + 0.5 - c) / R, y = (j + 0.5 - c) / (R * long);
    const d0 = Math.hypot(x, y) || 1e-6, edge = 1 + lump * noise3(x / d0 * 2.2 + ox, y / d0 * 2.2 + oy, oz);
    const d = d0 / edge, cov = clamp01((1 - d) * R + 0.5);
    if (cov <= 0) continue;
    const q = Math.min(d, 0.996) / d0; x *= q; y *= q;
    const z = Math.sqrt(1 - Math.min(0.995, x * x + y * y));
    let nx = x, ny = y, nz = z, sunk = 0;
    if (kind === 'old') {
      const e = 0.03, f = folds(x + ox, y + oy, z + oz);
      const gx = (folds(x + e + ox, y + oy, z + oz) - f) / e, gy = (folds(x + ox, y + e + oy, z + oz) - f) / e, gz = (folds(x + ox, y + oy, z + e + oz) - f) / e;
      const g = gx * x + gy * y + gz * z, k = 0.068;
      nx -= k * (gx - g * x); ny -= k * (gy - g * y); nz -= k * (gz - g * z);
      const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l; sunk = -f;
    }
    const lit = Math.max(0, -0.5 * nx - 0.56 * ny + 0.66 * nz), back = Math.max(0, 0.6 * nx + 0.55 * ny + 0.25 * nz);
    const bn = noise3(x * 2 + ox, y * 2 + oy, z * 2 + oz) * 0.7 + noise3(x * 6 + oy, y * 6 + oz, z * 6 + ox) * 0.45 + noise3(x * 17 + oz, y * 17 + ox, z * 17 + oy) * 0.22;
    let bloom = smooth(K.bloomAt[0], K.bloomAt[1], bn) * K.bloomMax;
    if (noise3(x * 26 + oy, y * 26 + ox, z * 26 + oz) > 0.62) bloom = Math.min(1, bloom + 0.16);       // fine pale dots
    const v = clamp01((0.24 + 0.84 * lit + 0.16 * back) * (1 - 0.2 * Math.min(1, sunk)));
    const out = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      let s = K.base[k] + (K.bloom[k] - K.base[k]) * bloom;
      s += (K.warm[k] - s) * 0.3 * smooth(0.2, -0.9, y);      // warmer by the stalk
      let col = v < 0.62 ? K.dark[k] + (s - K.dark[k]) * (v / 0.62) : s + (1 - s) * 0.34 * ((v - 0.62) / 0.38);
      out[k] = col;
    }
    const sheen = Math.pow(Math.max(0, -0.36 * nx - 0.42 * ny + 0.83 * nz), kind === 'old' ? 16 : 22) * (kind === 'ripe' ? 0.2 : 0.16);
    const o = (j * size + i) * 4;
    for (let k = 0; k < 3; k++) px[o + k] = 255 * clamp01(out[k] + (1 - out[k]) * sheen);
    px[o + 3] = 255 * cov;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
