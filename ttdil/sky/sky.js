/*
 * sky.js: the sky behind the ginkgo, day in the light theme and night in the dark one. The switch in
 * the navbar changes from one to the other (ttdil_style.css, under THE SKY, fades them).
 *
 * The day is a picture (day-*.avif, day-*.webp), computed, not photographed: sunlight followed
 * through the air and through the clouds. The sun stands at the upper left, where the tree has its
 * light from. (To make another one: ttdil/sky_source/README.md, on the computer it was made on.)
 *
 * The night is painted here, on the screen's own pixels, from the real stars (stars.js): each where
 * it stands, as bright and in the color it is. It is the view to the south in the north of the
 * Netherlands on a clear evening late in January, shortly after eleven: Orion at the right, Procyon
 * in the middle, and between them, lower, Sirius. It is as dark as the eye sees it, not as a camera
 * that gathers light for half a minute: nearly black, and of the Milky Way no more than a breath.
 *
 * The sky stands still while the page is scrolled. Where the soil begins it ends: there its horizon
 * comes up together with the ground. Its upper part is there once more, behind the navbar, and so is
 * the soil: the tree that scrolls up disappears behind them, instead of showing between the lines of the bar.
 * And the whole sky is there once more in the phone menu, behind the drawing.
 */

import { STARS, GLOW } from './stars.js?v=1';
import { paintGround } from '../ginkgo/ground.js?v=4';

const OVERHEAD = [3, 6, 13], HORIZON = [11, 19, 31];   // TUNE: the dark at the top of the window, and at its foot (red, green, blue: 0 to 255)
const MILKY = [6, 6.6, 8.4];                           // TUNE: what the Milky Way adds to it where it is brightest
const BRIGHT = 0.11, STEP = 1.85, FAINTEST = 7.2;      // TUNE: how bright a star of magnitude 6 is (0 to 1), how much brighter each magnitude above it, and where they end
const COLOR = 0.75;                                    // TUNE: how much color the bright ones show (0: none)

// ---------------------------------------------------------------- the night
// what stars.js covers: the sky laid out flat, x to the right, y up (1: about 57 degrees)
const FIELD = { x0: -1.7, x1: 1.3, y0: -0.5, y1: 1, nx: 90, ny: 45 };
// a star's color, by its color index: red, green, blue
const HUES = [[-0.4, 0.61, 0.70, 1], [0, 0.79, 0.85, 1], [0.3, 0.92, 0.94, 1], [0.6, 1, 0.96, 0.92], [1, 1, 0.85, 0.70], [1.5, 1, 0.74, 0.50], [2.1, 1, 0.60, 0.33]];

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toLight = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const toPixel = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function paintNight(canvas, w, h) {
  const k = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(9e6 / (w * h)));       // (no more than nine million pixels)
  const W = Math.round(w * k), H = Math.round(h * k), c = canvas.getContext('2d', { alpha: false }), img = c.createImageData(W, H), px = img.data;
  const { x0, x1, y0, y1, nx, ny } = FIELD;
  // the part of the sky in the window: from the horizon to 55 degrees up, and as wide as that makes it, Orion toward the right
  const left = 0.577 - (0.64 + 0.18 * clamp((w / h - 0.5) / 1.1, 0, 1)) * W / H, low = -0.41;

  // the dark, and the Milky Way. A little chance in every pixel, or there would be steps to see
  const glow = bytes(GLOW), at = (i, j) => glow[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)], soft = (t) => t * t * (3 - 2 * t);
  const chance = Float32Array.from({ length: 8192 }, Math.random), first = (left - x0) / (x1 - x0) * nx - 0.5, each = nx / ((x1 - x0) * H);
  for (let y = 0, i = 0; y < H; y++) {
    const d = (y / H) ** 1.7, v = (low + (H - y) / H - y0) / (y1 - y0) * ny - 0.5, j = Math.floor(v), f = soft(v - j), r = Math.floor(Math.random() * 8192);
    let col = NaN, a = 0, b = 0;
    for (let x = 0; x < W; x++, i += 4) {
      const u = first + x * each, e = Math.floor(u);
      if (e !== col) { col = e; a = at(e, j) * (1 - f) + at(e, j + 1) * f; b = at(e + 1, j) * (1 - f) + at(e + 1, j + 1) * f; }
      const m = (a + (b - a) * soft(u - e)) / 255;
      px[i] = OVERHEAD[0] + (HORIZON[0] - OVERHEAD[0]) * d + MILKY[0] * m + chance[(r + x) & 8191];
      px[i + 1] = OVERHEAD[1] + (HORIZON[1] - OVERHEAD[1]) * d + MILKY[1] * m + chance[(r + x * 3 + 77) & 8191];
      px[i + 2] = OVERHEAD[2] + (HORIZON[2] - OVERHEAD[2]) * d + MILKY[2] * m + chance[(r + x * 5 + 991) & 8191];
      px[i + 3] = 255;
    }
  }

  // the stars: points of light, added to the dark as light adds up. The brighter, the wider they look;
  // the brightest shine a little into the dark around them. Color shows in bright ones only, as for the eye
  const S = bytes(STARS);
  for (let p = 0; p < S.length; p += 6) {
    const x = (x0 + (S[p] * 256 + S[p + 1]) / 65535 * (x1 - x0) - left) * H, y = H - (y0 + (S[p + 2] * 256 + S[p + 3]) / 65535 * (y1 - y0) - low) * H, mag = S[p + 4] / 25 - 2, bv = S[p + 5] / 100 - 0.4;
    if (mag > FAINTEST) break;                         // (the brightest are first)
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    let q = 1; while (q < HUES.length - 1 && HUES[q][0] < bv) q++;
    const A = HUES[q - 1], B = HUES[q], t = (bv - A[0]) / (B[0] - A[0]), much = COLOR * clamp((4.6 - mag) / 3.6, 0.12, 1), hue = [1, 2, 3].map((e) => 1 + (A[e] + (B[e] - A[e]) * t - 1) * much);
    const wide = (0.5 + 0.125 * Math.max(0, 4 - mag)) * Math.max(k, 1.05), R = Math.ceil(3.2 * wide), dot = (dx, dy) => Math.exp(-(dx * dx + dy * dy) / (2 * wide * wide));
    const shine = 0.033 * Math.max(0, 2.4 - mag), reach = (1.7 + 0.8 * Math.max(0, 2.4 - mag)) * k, far = shine ? reach * 5 : 0, Q = Math.max(R, Math.ceil(far)), cx = Math.floor(x), cy = Math.floor(y);
    let sum = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) sum += dot(cx + a + 0.5 - x, cy + b + 0.5 - y);
    const peak = Math.min(1.25, BRIGHT * STEP ** (6 - mag)) * 2 * Math.PI * wide * wide / sum;                        // (the same light, wherever between the pixels it stands)
    for (let b = Math.max(-Q, -cy); b <= Q && cy + b < H; b++) for (let a = Math.max(-Q, -cx); a <= Q && cx + a < W; a++) {
      const dx = cx + a + 0.5 - x, dy = cy + b + 0.5 - y, d = Math.hypot(dx, dy);
      const v = (Math.abs(a) <= R && Math.abs(b) <= R ? peak * dot(dx, dy) : 0) + (d < far ? shine * Math.exp(-d / reach) * (1 - d / far) ** 2 : 0);
      if (v < 1e-5) continue;
      const i = ((cy + b) * W + cx + a) * 4;
      for (let g = 0; g < 3; g++) px[i + g] = toPixel(Math.min(1, toLight[px[i + g]] + v * hue[g])) + 0.5;
    }
  }
  canvas.width = W; canvas.height = H;
  c.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------- the sky on the page
const page = document.documentElement, sky = document.getElementById('sky'), view = sky.querySelector('.sky-view'), canvas = sky.querySelector('.sky-night'), stack = document.getElementById('stemStack');

// painted for the window as it is; again when the window has another size, or is zoomed
let size = '';
function night() {
  const w = view.clientWidth, h = view.clientHeight, now = `${w} ${h} ${window.devicePixelRatio}`;
  if (now === size || !w || !h) return;
  size = now;
  paintNight(canvas, w, h);
  behindBar(); behindMenu();
}

// ---------------------------------------------------------------- sky and soil once more, behind the navbar
// (their place there: ttdil_navbar.css, BEHIND THE BAR). They are exactly where the sky and the soil of the
// page are, so nobody sees that they are there; only the tree, its roots and the words are missing
const bar = document.querySelector('.nav-behind'), twin = bar && view.cloneNode(true), soil = document.createElement('canvas');
if (bar) bar.append(twin, soil);

// the night of it: a copy of the stars, as much of them as can come behind the bar
function behindBar() {
  if (!bar || !size) return;
  const rise = Math.max(0, page.scrollHeight - sky.getBoundingClientRect().bottom - window.scrollY);          // how far the sky has gone up at the end of the page
  const part = Math.min(1, (bar.offsetHeight + rise) / view.clientHeight), c = twin.querySelector('.sky-night');
  c.width = canvas.width; c.height = Math.ceil(canvas.height * part); c.style.height = c.height / canvas.height * 100 + '%';
  c.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0);
}

// the whole sky in the phone menu: the stars are copied when it is opened
const menu = document.getElementById('navMobileMenu'), sheet = menu && view.cloneNode(true), isPhone = matchMedia('(max-width: 680px), (max-height: 480px) and (max-width: 1024px)');
let inMenu = '';
if (menu) menu.append(sheet);
function behindMenu() {
  if (!menu || !size || inMenu === size || !menu.classList.contains('open')) return;
  inMenu = size;
  const c = sheet.querySelector('.sky-night');
  c.width = canvas.width; c.height = canvas.height;
  c.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0);
}
if (menu) new MutationObserver(behindMenu).observe(menu, { attributeFilter: ['class'] });

// the soil of it: as much as can come behind the bar, painted from the same seeds as the soil of the page (ground.js)
let ground = NaN;                                      // where it begins (px from the top of the page)
// and the parts of the bar that get light colors as soon as soil is behind them (ttdil_navbar.css: on-soil): the name, the drawing, and on phones the line in its place and the menu button.
// middle: what is measured of it, at: where the edge of the soil is right below that (px from the top of the page), y: how far down it stands in the bar
const parts = bar ? [['.nav-brand', 'span'], ['.nav-shape', '.nav-lines path'], ['.nav-thread', 'path'], ['.nav-hamburger', 'span']].map(([name, middle]) => {
  const e = bar.parentNode.querySelector(name);
  return { e, middle: e.querySelector(middle), at: NaN, y: 0 };
}) : [];
function soilBehindBar() {
  const tree = stack.__ginkgo;
  if (!bar || !tree) return;
  const { g, unit, tiles } = tree, k = unit / tree.cfg.W, feet = tiles.filter((t) => t.rect.y1 > g.foot.yH - 0.06), a = feet[0], b = feet.reduce((p, t) => (t.x > p.x ? t : p));
  const at = a.canvas.getBoundingClientRect(), y = Math.round((g.foot.yH - 0.06) * unit), h = Math.ceil(bar.offsetHeight * k + (page.scrollHeight - window.innerHeight - (at.top + window.scrollY + (y - a.y) / k)) * k);
  ground = at.top + window.scrollY + (y - a.y) / k;
  for (const p of parts) {
    const r = p.middle.getBoundingClientRect(), x = ((r.left + r.right) / 2 - at.left) * k + a.x;
    p.at = at.top + window.scrollY + (g.foot.horizon(x / unit) * unit - a.y) / k; p.y = (r.top + r.bottom) / 2;
    if (isPhone.matches && p.e.matches('.nav-shape')) p.at = Infinity;          // (on phones the drawing is in the menu: there is only sky behind it)
  }
  if (h < 1) return;                                   // (it never gets there)
  soil.width = b.x + b.w - a.x; soil.height = h;
  Object.assign(soil.style, { position: 'absolute', top: '0', left: at.left + 'px', width: soil.width / k + 'px', height: h / k + 'px' });
  paintGround(soil.getContext('2d'), { g, rect: { x0: a.x / unit, x1: (a.x + soil.width) / unit, y0: y / unit, y1: (y + h) / unit }, unit });
}

// at the end of the page the sky goes up with the ground, and these with them
let up = 0;
function follow() {
  if (!bar) return;
  const y = view.getBoundingClientRect().top, from = ground - window.scrollY;
  if (y !== up) { up = y; twin.style.transform = y ? `translateY(${y}px)` : ''; }
  soil.style.visibility = from < bar.offsetHeight ? 'visible' : 'hidden';
  soil.style.transform = `translateY(${from}px)`;
  for (const p of parts) p.e.classList.toggle('on-soil', p.at - window.scrollY < p.y);
}
window.addEventListener('scroll', follow, { passive: true });

// the sky that shows comes first; the other one is made ready when there is time, so that the switch
// finds it there (the picture of the day is fetched as soon as the sky is-ready: see ttdil_style.css)
const isNight = () => page.getAttribute('data-theme') !== 'light', idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
const both = () => [sky, bar, menu].forEach((e) => { if (e) e.classList.add('is-ready'); }), ready = () => idle(() => { night(); both(); });
if (isNight()) night();
new MutationObserver(() => { if (isNight()) night(); both(); }).observe(page, { attributes: true, attributeFilter: ['data-theme'] });     // (the switch: both are wanted, to fade)

let resizing = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => { if (size) night(); behindBar(); soilBehindBar(); follow(); }, 200);
});

// the ginkgo shows (garden.js), or shows anew for a window of another width: the sky ends where its
// soil begins (a little lower: the ground rises toward the trunk)
new MutationObserver(() => {
  const tree = stack.__ginkgo;
  if (!tree) return;
  sky.style.height = stack.getBoundingClientRect().top + window.scrollY + (tree.g.foot.yH + 0.055) * tree.cfg.W + 'px';
  sky.classList.add('has-ground');
  idle(() => { behindBar(); soilBehindBar(); follow(); });
  ready();
}).observe(stack, { subtree: true, attributes: true, attributeFilter: ['class'] });
window.addEventListener('load', () => setTimeout(ready, 5000));     // (should there be no tree)
