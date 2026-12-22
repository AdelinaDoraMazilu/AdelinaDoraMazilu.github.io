/*
 * band.js: one band of the ginkgo of "Things to do in life", painted whole, from the back to
 * the front: the soil (ground.js), the leaves behind the wood, the wood (wood.js), the leaves
 * and fruit in front of it (leaves.js). The page is a stack of such bands (garden.js), each
 * painted on its own, in any order, by any worker; they meet without a seam.
 */

import { grown } from './tree.js?v=3';
import { paintLeaves, paintScales, paintFallen, shadeFar } from './leaves.js?v=3';
import { paintWood, woodOf } from './wood.js?v=3';
import { paintGround } from './ground.js?v=3';
import { newCanvas } from './ginkgo.js?v=3';

// paint the band over `rect` (units of the page's width) onto ctx, an empty canvas, `unit` device
// px a unit
export function paintBand(ctx, { g, rect, unit }) {
  const at = { rect, unit }, parts = grown(g, rect.y0, rect.y1), f = g.foot, from = f.y - 0.2, foot = rect.y1 > from;
  for (const p of parts) paintLeaves(ctx, p.back, at);
  shadeFar(ctx, g, parts, at);
  if (foot) {
    const ground = newCanvas(ctx.canvas.width, ctx.canvas.height), c2 = ground.getContext('2d', { willReadFrequently: true });
    paintGround(c2, { g, ...at }); paintFallen(c2, f.grown().under, at);
    ctx.globalCompositeOperation = 'destination-over'; ctx.drawImage(ground, 0, 0); ctx.globalCompositeOperation = 'source-over';
  }
  paintWood(ctx, { ...at, tubes: woodOf(g, parts, foot), ground: foot ? { at: f.at, edge: f.horizon, from, to: f.y - 0.12 } : null });
  if (foot) paintFallen(ctx, f.grown().fallen, at);
  for (const p of parts) { paintScales(ctx, p.knobs, at); paintLeaves(ctx, p.front, at); }
}
