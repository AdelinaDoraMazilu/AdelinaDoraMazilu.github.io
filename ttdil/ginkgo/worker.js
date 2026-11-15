/*
 * worker.js: paints the ginkgo's leaves and bark off the main thread, on an OffscreenCanvas,
 * and hands back the finished picture (an ImageBitmap), so painting never holds up
 * scrolling. garden.js falls back to painting on the main thread where this cannot run.
 *
 * Part of the ginkgo of "Things to do in life", built on code ported from
 * florilegium (https://github.com/kevinraymond/florilegium).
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
 */

import { palette, paintMotif } from './ginkgo.js';
import { plant, paintBark } from './branch.js';

const palettes = {}, plants = {};

self.onmessage = (e) => {
  const { id, theme, w, h, ...job } = e.data;
  try {
    const pal = palettes[theme] || (palettes[theme] = palette(theme));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d context on OffscreenCanvas');
    if (job.kind === 'bark') {
      const g = plants[job.nGoals] || (plants[job.nGoals] = plant(job.nGoals));   // the same branch as the page's
      paintBark(ctx, { g, k: job.tile, pal, unit: job.unit });
    } else paintMotif(ctx, { ...job, pal });
    const bmp = canvas.transferToImageBitmap();
    self.postMessage({ id, bmp }, [bmp]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
