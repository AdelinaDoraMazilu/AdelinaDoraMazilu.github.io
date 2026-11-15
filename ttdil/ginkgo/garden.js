/*
 * garden.js: the ginkgo branch of "Things to do in life", laid out down the page
 * and grown as the page is scrolled: one spur shoot of leaves per goal, each
 * label beside its own leaves.
 *
 * The growth is ported from florilegium (https://github.com/kevinraymond/florilegium),
 * florilegium-grow.lua: a stem grows with a pointed tip, and a motif opens by
 * scaling through BLOOM (quick, then settling) to its full size. Here the branch's
 * drawn length follows the scroll instead of a timeline.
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
 *   mulberry32 (the plant's every random draw): Tommy Ettinger, 2017, public domain.
 *   Oklab / OKLCH (its colors): Björn Ottosson, 2020, public domain.
 *
 * How it is built: the whole plant (branch.js) is computed in units of the
 * column's width, so it is the same branch at every width, only scaled. The bark
 * is painted in tiles down the page and each spur's leaves in their own canvas,
 * all lazily (near the viewport), in a worker where possible (worker.js), and
 * freed far from the viewport. The branch grows by revealing its tiles under a
 * clip with a pointed end. A theme change repaints the colors only; a resize lays
 * the same branch out again.
 */

import { palette, paintMotif } from './ginkgo.js';
import { P, plant, paintBark, stemW, pointAt, sAtY } from './branch.js';

const BLOOM = [0.25, 0.45, 0.62, 0.76, 0.87, 0.95, 1];   // florilegium-grow.lua

// the column and the labels, between a 406 px and a 1707 px wide window
// (the proportions of the page's earlier layout)
const ANCHORS = {
  406:  { colPct: 80, shiftPct: 2.5, boxPct: 35, labelLeft: 0.205, fontSize: 10 },
  1707: { colPct: 57, shiftPct: 2.5, boxPct: 25, labelLeft: 0.245, fontSize: 15 },
};
const OPEN_DELAY = 120, BLOOM_MS = 900, YOUNG_MS = 650, LABEL_DELAY = 520;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

// ---------------------------------------------------------------- the garden
export function growGarden(stack, goals) {
  if (!stack) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const theme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  const g = plant(goals.length);
  let pal = palette(theme());
  let L = null;                              // the layout in px (rebuilt on resize)
  let grown = 0, target = 0;                 // the branch's drawn length and where it is going (units)
  let raf = 0, last = 0;
  const state = new Map();                   // node -> { t0, done }
  const queue = new Set();
  let paintVersion = 0;

  // ------------------------------------------------ layout
  function config() {
    const w = window.innerWidth;
    const t = clamp01((w - 406) / (1707 - 406));
    const out = {};
    for (const k of Object.keys(ANCHORS[406])) out[k] = lerp(ANCHORS[406][k], ANCHORS[1707][k], t);
    return out;
  }

  function canvasAt(cls, x, y, w, h, z) {
    const c = document.createElement('canvas');
    c.className = cls;
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, {
      position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px',
      zIndex: String(z), pointerEvents: 'none', display: 'block',
    });
    stack.appendChild(c);
    return c;
  }

  function build() {
    const cfg = config();
    const vw = stack.clientWidth;
    const W = vw * cfg.colPct / 100;
    const left = (vw - W) / 2 - vw * cfg.shiftPct / 100;
    const H = (g.pts[g.pts.length - 1][1] + 0.08) * W;
    const X = (x) => left + x * W, Y = (y) => y * W;

    gen++;
    stack.innerHTML = '';
    stack.style.position = 'relative';
    stack.style.height = H + 'px';
    L = { cfg, vw, W, left, H, X, Y, tiles: [], nodes: [], items: [] };

    // the bark, in tiles (below every leaf)
    g.tiles.forEach((t, k) => {
      const c = canvasAt('ginkgo-bark', X(t.x0), Y(t.y0), (t.x1 - t.x0) * W, (t.y1 - t.y0) * W, 0);
      c.style.visibility = 'hidden';
      const v = { tile: k, t, canvas: c, wrap: c, painted: -1, cy: (t.y0 + t.y1) / 2, clip: 'hide' };
      c.__item = v;
      L.tiles.push(v);
    });
    // the leaves (above the bark; the lower clusters in front, by document order)
    // and the labels (above every leaf)
    for (const n of g.nodes) {
      const b = n.box;
      const wrap = document.createElement('div');
      wrap.className = 'ginkgo-leaves';
      wrap.setAttribute('aria-hidden', 'true');
      Object.assign(wrap.style, {
        position: 'absolute', left: X(n.ox + b.left) + 'px', top: Y(n.oy + b.top) + 'px',
        width: (b.right - b.left) * W + 'px', height: (b.bottom - b.top) * W + 'px', zIndex: '1', pointerEvents: 'none',
      });
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      Object.assign(c.style, {
        width: '100%', height: '100%', display: 'block', opacity: '0',
        transformOrigin: `${(-b.left / (b.right - b.left) * 100).toFixed(2)}% ${(-b.top / (b.bottom - b.top) * 100).toFixed(2)}%`,
      });
      wrap.appendChild(c);
      stack.appendChild(wrap);
      const v = { n, canvas: c, wrap, painted: -1, cy: n.oy };
      wrap.__item = v;
      if (n.goal !== undefined && goals[n.goal]) v.label = makeLabel(n, goals[n.goal], cfg);
      L.nodes.push(v);
    }
    L.items = [...L.tiles, ...L.nodes];
    observe();
    reveal();
    // what had grown before (a resize) stands at once
    for (const v of L.nodes) {
      const st = state.get(v.n);
      if (st && st.done) showFinal(v);
    }
  }

  function makeLabel(n, goal, cfg) {
    const { W, X, Y } = L;
    const boxW = W * cfg.boxPct / 100;
    const fx = n.x + n.side * P.labelDx;
    const x = n.side > 0 ? X(fx) - P.labelRight * W : X(fx) - cfg.labelLeft * W;
    const overlay = document.createElement('div');
    overlay.className = 'goal-overlay is-waiting';
    overlay.style.position = 'absolute';
    overlay.style.top = Y(n.y + P.labelDy) + 'px';
    overlay.style.left = x + 'px';
    overlay.style.width = boxW + 'px';
    overlay.style.fontSize = cfg.fontSize + 'px';
    const checkbox = document.createElement('div');
    checkbox.className = 'goal-checkbox' + (goal.checked ? ' checked' : '');
    const desc = document.createElement('div');
    desc.className = 'goal-desc';
    desc.textContent = goal.desc;
    overlay.appendChild(checkbox);
    overlay.appendChild(desc);
    stack.appendChild(overlay);
    return overlay;
  }

  // ------------------------------------------------ the branch growing
  // Every tile is painted whole; what has grown shows under a clip: all of a tile
  // above the growing end, which is rounded, as a shoot's is, nothing below it.
  function reveal() {
    if (!L) return;
    const full = grown >= g.Ltot - 1e-9;
    const R = stemW(grown, g.Ltot) / 2 * 1.15;
    const [cx, cy, dx, dy] = pointAt(g, Math.max(0, grown - R));   // the rounded end's center
    const nx = -dy, ny = dx;                                          // across the branch
    const yt = cy + R;
    for (const v of L.tiles) {
      const t = v.t;
      let clip;
      if (full || t.y1 <= cy - R) clip = 'none';
      else if (t.y0 >= yt + 0.002) clip = 'hide';
      else {
        // in the tile's px: everything above the end's center, then round its end
        const W = L.W, px = (x, y) => `${((x - t.x0) * W).toFixed(1)}px ${((y - t.y0) * W).toFixed(1)}px`;
        const arc = [];
        for (let k = 0; k <= 10; k++) {
          const a = Math.PI * (1 - k / 10);
          arc.push(px(cx + (nx * Math.cos(a) + dx * Math.sin(a)) * R, cy + (ny * Math.cos(a) + dy * Math.sin(a)) * R));
        }
        const yL = Math.min(cy - ny * R, cy + ny * R);       // where the arc meets the sides
        clip = `polygon(${px(t.x0, t.y0 - 1)}, ${px(t.x1, t.y0 - 1)}, ${px(t.x1, yL)}, ${arc.join(', ')}, ${px(t.x0, yL)})`;
      }
      if (clip === v.clip) continue;
      v.clip = clip;
      v.canvas.style.visibility = clip === 'hide' ? 'hidden' : 'visible';
      v.canvas.style.clipPath = clip === 'none' || clip === 'hide' ? '' : clip;
    }
  }

  // ------------------------------------------------ painting
  // Bark and leaves are painted in a worker (worker.js, on an OffscreenCanvas)
  // where they can be: the main thread only draws the finished picture.
  // Elsewhere they are painted here, a few milliseconds a frame.
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  let worker = null, jobId = 0, gen = 0;
  const pending = new Map();                 // job id -> { v, version, gen }
  try {
    if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => painted(e.data);
      worker.onerror = () => noWorker();
    }
  } catch (e) { worker = null; }
  function noWorker() {
    if (!worker) return;
    worker.terminate();
    worker = null;
    for (const { v } of pending.values()) { v.inflight = 0; enqueue(v); }
    pending.clear();
  }
  function job(v) {
    const d = dpr(), W = L.W;
    if (v.t) {
      const t = v.t;
      return { kind: 'bark', tile: v.tile, nGoals: goals.length, unit: W * d,
        w: Math.max(1, Math.round((t.x1 - t.x0) * W * d)), h: Math.max(1, Math.round((t.y1 - t.y0) * W * d)) };
    }
    const n = v.n, b = n.box;
    return {
      w: Math.max(1, Math.round((b.right - b.left) * W * d)), h: Math.max(1, Math.round((b.bottom - b.top) * W * d)),
      kind: n.kind, seed: n.seed, ox: -b.left * W * d, oy: -b.top * W * d, unit: n.unit * W * d, side: n.side, turn: n.turn,
    };
  }
  function show(v, w, h, draw) {
    const c = v.canvas;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
  }
  // here, now
  function paint(v) {
    const j = job(v);
    show(v, j.w, j.h, (ctx) => {
      if (j.kind === 'bark') paintBark(ctx, { g, k: j.tile, pal, unit: j.unit });
      else paintMotif(ctx, { ...j, pal });
    });
    v.painted = paintVersion;
    v.inflight = 0;
    queue.delete(v);
  }
  // in the worker
  function send(v) {
    const id = ++jobId;
    pending.set(id, { v, version: paintVersion, gen });
    v.inflight = id;
    queue.delete(v);
    worker.postMessage({ id, theme: theme(), ...job(v) });
  }
  function painted({ id, bmp, error }) {
    const p = pending.get(id);
    pending.delete(id);
    if (error) { if (bmp) bmp.close(); noWorker(); return; }
    if (!p || p.gen !== gen || p.v.inflight !== id) { if (bmp) bmp.close(); schedule(); return; }
    const v = p.v;
    v.inflight = 0;
    show(v, bmp.width, bmp.height, (ctx) => ctx.drawImage(bmp, 0, 0));
    bmp.close();
    v.painted = p.version;
    if (p.version !== paintVersion) queue.add(v);   // the theme changed meanwhile
    schedule();
  }
  function free(v) {
    v.canvas.width = 0; v.canvas.height = 0;
    v.painted = -1;
    v.inflight = 0;
    queue.delete(v);
  }
  // paint what is queued, nearest the viewport first: in the worker a few at a
  // time (so the nearest always go first), here a few milliseconds a frame
  let painting = 0;
  function schedule() { if (!painting && queue.size) painting = requestAnimationFrame(pump); }
  function pump() {
    painting = 0;
    if (!queue.size || !L) return;
    const t0 = performance.now();
    const mid = window.scrollY + innerHeight / 2 - stackTop();
    const list = [...queue].sort((a, b) => Math.abs(L.Y(a.cy) - mid) - Math.abs(L.Y(b.cy) - mid));
    for (const v of list) {
      if (worker) {
        if (pending.size >= 3) break;
        send(v);
      } else {
        paint(v);
        if (performance.now() - t0 > 6) break;
      }
    }
    if (!worker) schedule();
  }
  function enqueue(v) {
    if (v.painted === paintVersion) return;
    if (v.inflight && pending.get(v.inflight)?.version === paintVersion) return;
    queue.add(v);
    schedule();
  }

  let near = null, far = null;
  function observe() {
    if (near) near.disconnect();
    if (far) far.disconnect();
    near = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) enqueue(e.target.__item);
    }, { rootMargin: '100% 0px' });
    far = new IntersectionObserver((es) => {
      for (const e of es) {
        const v = e.target.__item;
        if (!e.isIntersecting && (v.painted !== -1 || v.inflight)) free(v);
      }
    }, { rootMargin: '300% 0px' });
    for (const v of L.items) { near.observe(v.wrap); far.observe(v.wrap); }
  }

  // ------------------------------------------------ growth
  const stackTop = () => stack.getBoundingClientRect().top + window.scrollY;
  function aim() {
    if (!L) return;
    const bottom = window.scrollY + innerHeight * 1.12 - stackTop();
    target = Math.max(target, sAtY(g, bottom / L.W));
    kick();
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  const opens = (n) => (n.kind === 'cluster' ? BLOOM_MS : YOUNG_MS);
  function trigger(v, now) {
    const n = v.n;
    const st = { t0: now, done: false, delay: OPEN_DELAY };
    state.set(n, st);
    const turn0 = (n.kind === 'cluster' ? 14 : 8) * (n.side || 1);
    v.canvas.style.opacity = '1';
    v.anim = v.canvas.animate(BLOOM.map((s, k) => ({
      transform: `rotate(${(turn0 * (1 - (s - 0.25) / 0.75)).toFixed(2)}deg) scale(${s})`,
      opacity: k === 0 ? 0 : 1,
    })), { duration: opens(n), delay: st.delay, easing: 'linear', fill: 'backwards' });
    if (v.label) setTimeout(() => v.label.classList.remove('is-waiting'), st.delay + LABEL_DELAY);
  }
  function showFinal(v) {
    state.set(v.n, { t0: 0, done: true });
    if (v.anim) { v.anim.cancel(); v.anim = null; }
    v.canvas.style.opacity = '1';
    if (v.label) v.label.classList.remove('is-waiting');
    enqueue(v);
  }

  function frame(now) {
    raf = 0;
    if (!L) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let busy = false;
    if (grown < target) {
      // about a screen a second, faster when far behind
      const speed = Math.max(innerHeight / L.W * 0.9, (target - grown) * 3.5);
      grown = Math.min(target, grown + speed * dt);
      reveal();
      busy = true;
    }
    // a spur's leaves open once the branch has reached it and they are in view
    const viewBottom = window.scrollY + innerHeight * 0.95 - stackTop();
    const viewTop = window.scrollY - stackTop();
    for (const v of L.nodes) {
      const n = v.n;
      let st = state.get(n);
      if (!st) {
        if (grown < n.s) continue;
        if (L.Y(n.oy) > viewBottom) continue;
        if (L.Y(n.oy + n.box.bottom) < viewTop) { showFinal(v); continue; }   // passed while out of sight
        // it opens once painted: the paint queue's few milliseconds a frame, never a long frame here
        if (v.painted !== paintVersion) { enqueue(v); busy = true; continue; }
        trigger(v, now);
        st = state.get(n);
      }
      if (!st.done) {
        if (now - st.t0 > st.delay + opens(n)) { st.done = true; v.anim = null; } else busy = true;
      }
    }
    if (busy || grown < target) raf = requestAnimationFrame(frame);
  }

  // ------------------------------------------------ everything at once (reduced motion)
  function finish() {
    grown = target = g.Ltot;
    reveal();
    for (const v of L.nodes) showFinal(v);
  }

  // ------------------------------------------------ events
  let resizeT = 0, lastW = window.innerWidth;
  function onResize() {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      if (window.innerWidth === lastW && L) { aim(); return; }
      lastW = window.innerWidth;
      queue.clear();
      build();
      if (reduced.matches) finish(); else aim();
    }, 180);
  }
  function onTheme() {
    pal = palette(theme());
    paintVersion++;
    if (!L) return;
    // repaint what is painted, the nearest first (in the worker, or here: what is
    // on screen at once, the rest as the queue gets to it)
    for (const v of L.items) {
      if (v.painted === -1 && !v.inflight) continue;
      const r = v.wrap.getBoundingClientRect();
      if (!worker && r.bottom > 0 && r.top < innerHeight) paint(v);
      else enqueue(v);
    }
  }

  function start() {
    pal = palette(theme());
    build();
    if (reduced.matches) finish(); else aim();
    window.addEventListener('scroll', aim, { passive: true });
    window.addEventListener('resize', onResize);
    new MutationObserver((ms) => { if (ms.some((m) => m.attributeName === 'data-theme')) onTheme(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    reduced.addEventListener?.('change', () => { if (reduced.matches) finish(); });
  }
  // after /scripts.js has set the theme (it does so on DOMContentLoaded)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(start));
  else requestAnimationFrame(start);
}
