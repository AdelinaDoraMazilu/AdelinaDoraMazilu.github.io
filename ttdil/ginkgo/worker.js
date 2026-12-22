/*
 * worker.js: one of the crew that paints the ginkgo of "Things to do in life" (crew.js,
 * garden.js): it lays out the same tree as the page, from the same labels, says that it is ready,
 * and paints the tiles it is given, each on an OffscreenCanvas, handing back the finished picture
 * (an ImageBitmap).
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

import { plant } from './tree.js?v=2';
import { paintBand } from './band.js?v=2';

let g = null;                                                // the tree
self.onmessage = ({ data: { spec, id, rect, w, h, unit } }) => {
  try {
    if (spec) { g = plant(spec); self.postMessage({ ready: true }); return; }
    const canvas = new OffscreenCanvas(w, h), ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no 2d context on OffscreenCanvas');
    paintBand(ctx, { g, rect, unit });
    const bmp = canvas.transferToImageBitmap();
    self.postMessage({ id, bmp }, [bmp]);
  } catch (err) {
    self.postMessage({ id, error: String((err && err.stack) || err) });
  }
};
