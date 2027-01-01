/*
 * garden.js: the ginkgo of "Things to do in life" on its page: a limb for every goal, its label
 * over it (a few words that lead to the goal, and under them the goal), and the core written by
 * the roots. The whole tree is painted at once, and shown at once: nothing moves, and nothing is
 * left to be painted as the page is scrolled.
 *
 * Built on code ported from florilegium (https://github.com/kevinraymond/florilegium):
 * see the other files here.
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
 *   mulberry32 (the tree's every random draw): Tommy Ettinger, 2017, public domain.
 *   Oklab / OKLCH (its colors): Björn Ottosson, 2020, public domain.
 *
 * How it is built: the labels are measured first, at the page's width and font size, and the
 * tree (tree.js) is laid out round them, in units of the page's width; the same labels give
 * the same tree, in both themes. The page is divided into tiles, bands across it from the
 * tree's tip to the soil's end, and all of them are painted side by side by a crew of workers
 * (crew.js, worker.js; band.js paints a tile), then shown together, with the labels. Where that
 * takes too long, what is on the screen, and a screen further, shows first, and the rest as it
 * is painted, wherever the page is scrolled to before anything else. Where there can be no
 * workers the tiles are painted here. A change of the window's width lays it all out again; the
 * tree that is there stays until the new one shows.
 */

import { plant, STAGES, NARROW } from './tree.js?v=4';
import { paintBand } from './band.js?v=4';
import { call, first } from './crew.js?v=4';

const TALL = 450;              // a tile's height (device px), near enough
const PIXELS = 75e6;           // the whole tree is painted in no more pixels than this
const PATIENCE = 1500;         // the tree shows as a whole, or this long after the click that opened the page (ms), as soon as what is on the screen is painted

let waiting = first;           // the crew, called while the page was still loading

// how much work there is at the height y (seconds for a square as wide as the page, measured on
// one laptop): more, the thicker the wood and the larger the leaves; at the foot most where the
// roots are
const WORK = { bud: 0.24, green: 0.34, turning: 0.47, gold: 0.62 };
function workAt(g, y, foot) {
  if (foot) return 0.55 + 1.35 * Math.exp(-(((y - g.foot.y - 0.07) / 0.14) ** 2));
  return WORK[g.slots.filter((o) => o.kind === 'goal').reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)).stage];
}

// ---------------------------------------------------------------- the garden
// sections: [{ stage, lead, checkboxes, goals: [{ desc, checked, lead }] }], down the page; lead:
// the words over every goal of the section, or over the one goal that has its own; a stage is one
// of tree.js's STAGES, or 'root' for the last (the core, which the roots write: it has a title)
export function growGarden(stack, sections) {
  if (!stack) return;
  const goals = sections.flatMap((s) => s.goals.map((goal) => ({ lead: s.lead, ...goal, box: s.checkboxes, stage: s.stage })));
  const stages = sections.map((s) => ({ stage: s.stage, n: s.goals.length }));
  let shown = null, coming = null;                               // the layout on the page, and the one being painted

  function config() {
    const vw = stack.clientWidth, W = Math.min(vw, 2400), narrow = W < 720;
    // TUNE: the goals' size (the words over them go with it: .goal-lead in ttdil_style.css)
    return { vw, W, left: (vw - W) / 2, narrow, font: narrow ? 16 : Math.max(14.5, Math.min(21, W * 0.0115)) };
  }
  function el(tag, cls, parent, style = {}) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    Object.assign(e.style, style);
    parent.appendChild(e);
    return e;
  }

  function build() {
    if (coming) coming.leave();
    const t0 = shown ? performance.now() : 0, cfg = config(), W = cfg.W, layer = el('div', 'ginkgo is-growing', stack);
    const crew = (waiting || call()).filter((w) => !w.lost); waiting = null;

    // ------------------------------------------------ the labels first, and the core's title,
    // measured where they will stand: the tree grows round them
    const wide = (stage) => (cfg.narrow ? NARROW : STAGES)[stage === 'root' ? 'gold' : stage].lab * W + 'px';
    const labels = goals.map((goal) => {
      if (goal.stage === 'root') return null;
      const e = el('div', 'goal-overlay' + (goal.box ? ' has-checkbox' : ''), layer, { width: 'max-content', maxWidth: wide(goal.stage), fontSize: cfg.font + 'px', left: '0px', top: '0px' });
      if (goal.lead) el('div', 'goal-lead', e).textContent = goal.lead;
      const line = el('div', 'goal-line', e);
      if (goal.box) el('div', 'goal-checkbox' + (goal.checked ? ' checked' : ''), line);
      el('div', 'goal-desc', line).textContent = goal.desc;
      return e;
    });
    // the core: the roots write it, so it is read from the wood (and here, for a screen reader)
    const root = sections.find((s) => s.stage === 'root'), core = root && el('div', 'ginkgo-core', layer, { width: 'max-content', maxWidth: wide('root'), left: '0px', top: '0px' });
    if (core) {
      el('h2', '', core).textContent = root.title;
      el('p', 'visually-hidden', core).textContent = root.goals.map((q) => q.desc).join(' ');
    }
    // each as wide as its words (up to its stage's width, its lines balanced), and no wider after
    const units = (px) => Math.round(px / W * 1e4) / 1e4, range = document.createRange();
    const wordsOf = (text) => { range.selectNodeContents(text); return range.getBoundingClientRect().width; };
    const widthOf = (e, ...texts) => units(Math.ceil(parseFloat(getComputedStyle(e).paddingLeft) + Math.max(...texts.map(wordsOf))) + 2);
    const widths = labels.map((e) => (e ? widthOf(e, ...e.querySelectorAll('.goal-lead, .goal-desc')) : 0)), coreW = core ? widthOf(core, core.firstChild) : 0;
    labels.forEach((e, i) => { if (e) Object.assign(e.style, { width: widths[i] * W + 'px', maxWidth: '' }); });
    if (core) Object.assign(core.style, { width: coreW * W + 'px', maxWidth: '' });
    const heights = labels.map((e) => (e ? units(e.offsetHeight + 2) : 0)), coreH = core ? units(core.offsetHeight) : 0;
    const spec = { sections: stages, heights, widths, coreH, coreW, narrow: cfg.narrow };
    for (const w of crew) w.postMessage({ spec });                // (they lay it out as well, meanwhile)
    const g = plant(spec);

    // ------------------------------------------------ the page: as tall as the tree; the tree
    // on the screen's own pixels, so it is as sharp as it is painted
    if (!shown) stack.style.height = Math.ceil(g.H * W) + 'px';
    const box = stack.getBoundingClientRect(), page = document.documentElement, rim = box.left + scrollX;
    Object.assign(layer.style, { left: -rim + 'px', right: box.right - page.clientWidth + 'px' });     // as wide as the window, and cut off there (.ginkgo in ttdil_style.css)
    const below = Math.max(0, page.scrollHeight - (box.bottom + scrollY)) / W;     // (the soil goes on to the page's end)
    const unit = Math.min(W * Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(PIXELS / (g.H + below))), k = unit / W;
    const snap = (v) => Math.ceil(v * k - 1e-3) / k - v, left = rim + cfg.left + snap(box.left + scrollX + cfg.left), top = snap(box.top + scrollY);
    const place = (e, b) => Object.assign(e.style, { left: left + b.x0 * W + 'px', top: top + b.y0 * W + 'px' });
    for (const b of g.labels) if (b) place(labels[b.goal], b);
    if (core) { place(core, g.core); core.style.textAlign = g.core.align; }

    // ------------------------------------------------ the tiles, in device pixels: bands across
    // the tree, and a little past its sides, where a leaf may reach; at its foot, where there is
    // more to paint, two side by side, across the window
    const tiles = [], tall = Math.ceil((g.H + below) * unit), n = Math.max(1, Math.round(tall / TALL)), ground = (g.foot.y - 0.2) * unit;
    const x0 = Math.floor((-cfg.left - box.left) / W * unit), x1 = Math.ceil((cfg.vw - cfg.left + page.clientWidth - box.right) / W * unit), mid = Math.round(unit / 2), past = Math.round(0.03 * unit);
    for (let i = 0; i < n; i++) {
      const y = Math.round(i * tall / n), h = Math.round((i + 1) * tall / n) - y, foot = y + h > ground;
      for (const [a, b] of foot ? [[x0, mid], [mid, x1]] : [[Math.max(x0, -past), Math.min(x1, Math.ceil(unit) + past)]]) tiles.push({ id: tiles.length, x: a, y, w: b - a, h, work: workAt(g, (y + h / 2) / unit, foot) * (b - a) * h / unit ** 2, last: i === n - 1 });
    }
    for (const t of tiles) {
      t.rect = { x0: t.x / unit, x1: (t.x + t.w) / unit, y0: t.y / unit, y1: (t.y + t.h) / unit };
      t.canvas = el('canvas', 'ginkgo-tile', layer, { left: left + t.x / k + 'px', top: top + t.y / k + 'px', width: t.w / k + 'px', height: t.h / k + 'px', zIndex: t.last ? '0' : '1' });
      t.canvas.setAttribute('aria-hidden', 'true');
    }

    // ------------------------------------------------ and when they are painted, all of it shows
    const job = { g, spec, cfg, unit, tiles, ms: {} }, now = () => Math.round(performance.now() - t0);
    // how far off the screen a tile is (px): of each worker's, the nearest is painted first
    const off = (t) => { const y = stack.getBoundingClientRect().top + top + t.y / k; return Math.max(0, y - innerHeight, -y - t.h / k); };
    const show = () => {
      if (coming !== job) return;
      coming = null;
      stack.style.height = Math.ceil(g.H * W) + 'px';
      layer.classList.remove('is-growing');
      if (shown) shown.leave();
      shown = job; job.ms.shown = now();
      stack.__ginkgo = job;                                      // (for a look from the console)
    };
    const check = (left) => {
      if (!left || (now() > PATIENCE && tiles.every((t) => t.done || off(t) > innerHeight))) show();
      if (!left) { clearTimeout(late); job.ms.painted = now(); stack.dataset.painted = 'whole'; }
    };
    const late = setTimeout(() => check(tiles.length), Math.max(0, PATIENCE - now()) + 1);
    const stop = paint(job, crew, off, check);
    job.leave = () => { clearTimeout(late); stop(); layer.remove(); if (coming === job) coming = null; };
    job.ms.laid = now();
    coming = job;
    delete stack.dataset.painted;
  }

  // ------------------------------------------------ painting
  // A worker asks for a tile when it is ready, and again each time it has painted one. What is on
  // the screen comes first, and a screen further; then each has its own run of neighbouring
  // tiles (they have leaves in common, which it draws once), and when it is through with it, takes
  // over from the one with the most still to do.
  // off(tile): how far away it is; done(left): called for every tile, with how many are left.
  // Returns how to stop it.
  function paint({ g, unit, tiles }, crew, off, done) {
    let left = tiles.length, gone = false;
    const dismiss = () => { for (const w of crew.splice(0)) w.terminate(); };
    const put = (t, bmp) => {
      const { canvas } = t;
      canvas.width = t.w; canvas.height = t.h;
      const c = canvas.getContext('bitmaprenderer');
      if (c) c.transferFromImageBitmap(bmp); else { canvas.getContext('2d').drawImage(bmp, 0, 0); bmp.close(); }
      finished(t);
    };
    const finished = (t) => { t.done = true; if (!--left) dismiss(); done(left); };

    // here, one after the other, the page kept awake in between
    const here = () => {
      const t = tiles.filter((q) => !q.done).sort((a, b) => off(a) - off(b))[0];
      if (gone || !t) return;
      t.canvas.width = t.w; t.canvas.height = t.h;
      paintBand(t.canvas.getContext('2d', { willReadFrequently: true }), { g, rect: t.rect, unit });
      finished(t);
      setTimeout(here);
    };

    // each worker: its run of tiles still to do, and the one it is at (what is near is done by all
    // of them, and counts in no one's share)
    const hands = crew.map((w) => ({ w, run: [], at: null, ready: false })), toDo = (h) => h.run.reduce((a, t) => a + t.work, 0);
    const near = (t) => off(t) <= innerHeight, share = tiles.map((t) => (near(t) ? 0 : t.work)), total = share.reduce((a, b) => a + b, 0) || 1;
    let sum = 0;
    tiles.forEach((t, i) => { hands[Math.min(hands.length - 1, Math.floor((sum + share[i] / 2) / total * hands.length))]?.run.push(t); sum += share[i]; });
    const next = (h) => {
      const [t, o] = hands.flatMap((q) => q.run.filter(near).map((v) => [v, q])).sort(([a], [b]) => off(a) - off(b))[0] || [];
      if (t) o.run.splice(o.run.indexOf(t), 1);
      h.at = t || h.run.shift() || hands.reduce((a, b) => (toDo(b) > toDo(a) ? b : a)).run.pop();
      if (h.at) h.w.postMessage({ id: h.at.id, rect: h.at.rect, w: h.at.w, h: h.at.h, unit });
    };
    // one that fails is sent off, and the others do what it had to; if none is left, the rest is
    // painted here
    const lose = (h, why) => {
      if (!crew.includes(h.w)) return;
      console.warn('ginkgo: a worker failed: ' + why);
      h.w.terminate(); crew.splice(crew.indexOf(h.w), 1);
      if (h.at) h.run.unshift(h.at);
      h.at = null;
      if (!crew.length) here(); else for (const o of hands) if (o.ready && !o.at && crew.includes(o.w)) next(o);
    };
    for (const h of hands) {
      const far = new Map(h.run.map((t) => [t, off(t)]));
      h.run.sort((a, b) => far.get(a) - far.get(b));
      h.w.onmessage = ({ data: { id, bmp, error } }) => {
        if (!crew.includes(h.w)) return;                         // (sent off meanwhile)
        if (error) { lose(h, error); return; }
        h.ready = true;
        if (bmp) put(tiles[id], bmp);
        next(h);
      };
      h.w.onerror = (e) => lose(h, e.message || 'it could not start');
    }
    if (!crew.length) setTimeout(here);
    return () => { gone = true; dismiss(); };
  }

  // ------------------------------------------------ events
  let resizing = 0, was = '';
  const size = () => stack.clientWidth + ' ' + window.devicePixelRatio;
  const start = () => {
    was = size(); build();
    window.addEventListener('resize', () => {
      clearTimeout(resizing);
      resizing = setTimeout(() => { if (size() !== was) { was = size(); build(); } }, 180);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
}
