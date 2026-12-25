/* ── THE RESOURCE CARDS AS LEAF CELLS ──
   Every .resources-grid becomes a piece of leaf tissue: each link is one cell, neighbours share their wall.
   Nothing here has to change when a resource is added or removed: the cells are worked out from the links in the page.
   1. tissue()  where the walls run (like real cells: walls pull like strings and meet at even angles)
      drift()   carries the chloroplasts along the walls, faster in the cell under the mouse
   2. SHADERS   how a cell looks: wall, clear middle, chloroplasts
   3. PAINT     calm() draws once what never moves, live() the rest again and again
── */
(() => {
'use strict';

/* ── WHAT CAN BE TUNED (sizes in pixels of the page) ── */
const WALL = 3.7;          // half the thickness of a wall
const ROOM = 26;           // room around the tissue for its shadow
const SHIFT = .055;        // how far every second row is moved sideways (part of the width), like bricks
const GREEN = { along: [9.5, 14], across: [7.2, 9.8], near: [-5, 1], far: [3, 17] };    // chloroplasts: half length, half width, space between two: in a group, between groups
const PACE = { calm: 2.6, lit: 15 };      // how far the chloroplasts drift in a second: normally, and in the cell under the mouse
const FPS = { calm: 20, lit: 40 };        // how often a second they are drawn

const COLS = 7, ROWS = 4, TILES = 26, EDGE = 1.3;      // the sheet with different chloroplasts: 26 kinds, then one out of focus
const still = matchMedia('(prefers-reduced-motion: reduce)');     // the visitor wants less motion: nothing drifts, cells only light up

const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (r, [a, b]) => a + (b - a) * r();

/* ── 1. TISSUE ── */
function tissue(grid, number) {
  const cards = [...grid.querySelectorAll('.resource-card')]; if (!cards.length) return null;
  const r = dice(977 * number + 13), box = grid.getBoundingClientRect(), W = box.width, H = box.height;
  const rows = [];                                       // cards that stand next to each other
  for (const card of cards) {
    const b = card.getBoundingClientRect(), c = { card, l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top }, last = rows[rows.length - 1];
    if (last && Math.abs(last[0].t - c.t) < 4) last.push(c); else rows.push([c]);
  }
  // corners (px, py; free or pulled back to where they started) and walls (chains of points between two corners)
  const px = [], py = [], ox = [], oy = [], stay = [], point = (x, y, s) => { px.push(x); py.push(y); ox.push(x); oy.push(y); stay.push(s); return px.length - 1; };
  const walls = [], chain = (a, b, out) => {
    const n = Math.max(4, Math.round(Math.hypot(px[a] - px[b], py[a] - py[b]) / 7)), ids = [a];
    for (let i = 1; i < n; i++) ids.push(point(px[a] + (px[b] - px[a]) * i / n, py[a] + (py[b] - py[a]) * i / n, .012));
    ids.push(b); const w = { ids, out }; walls.push(w); return w;
  };
  const M = 7, s = SHIFT * W, lines = [];                // lines[k]: the corners on the border above row k, from left to right
  for (let k = 0; k <= rows.length; k++) lines.push([]);
  rows.forEach((row, k) => {
    const slope = (r() - .5) * 5, move = (k % 2 ? 1 : -1) * s * .5 * (.75 + .5 * r()), top = k ? (rows[k - 1][0].b + row[0].t) / 2 : row[0].t, bottom = k < rows.length - 1 ? (row[0].b + rows[k + 1][0].t) / 2 : row[0].b;
    row.top = []; row.bottom = [];
    for (let i = 0; i <= row.length; i++) {
      const edge = i === 0 || i === row.length, x0 = i === 0 ? row[0].l + M + s * .5 : i === row.length ? row[i - 1].r - M - s * .5 : (row[i - 1].r + row[i].l) / 2;
      const x = x0 + move * (edge ? 1 : 1.7) + (r() - .5) * (edge ? 6 : 13), tilt = (r() - .5) * 13;
      const a = point(x + tilt / 2, top + (k ? 0 : (edge ? 9 : 3)) + slope * (i - row.length / 2), edge ? .05 : .03), b = point(x - tilt / 2, bottom - (k < rows.length - 1 ? 0 : (edge ? 9 : 3)) + slope * (i - row.length / 2), edge ? .05 : .03);
      row.top.push(a); row.bottom.push(b); lines[k].push(a); lines[k + 1].push(b);
    }
  });
  const upright = rows.map(row => row.top.map((a, i) => chain(a, row.bottom[i], i === 0 ? -1 : i === row.top.length - 1 ? 1 : 0)));
  const across = lines.map((l, k) => { l.sort((a, b) => px[a] - px[b]); const w = []; for (let i = 0; i + 1 < l.length; i++) { const c = chain(l[i], l[i + 1], 0); w.push(c); } return w; });
  // the cell around every link, as a closed row of points
  const cells = []; rows.forEach((row, k) => row.forEach((c, i) => {
    const part = (line, a, b) => { const p = lines[line].indexOf(a), q = lines[line].indexOf(b), ids = []; for (let j = p; j < q; j++) ids.push(...across[line][j].ids.slice(0, -1)); return [ids, across[line].slice(p, q)]; };
    const [up, w1] = part(k, row.top[i], row.top[i + 1]), [down, w2] = part(k + 1, row.bottom[i], row.bottom[i + 1]);
    const ring = [...up, ...upright[k][i + 1].ids.slice(0, -1), row.bottom[i + 1], ...down.slice().reverse(), ...upright[k][i].ids.slice(1, -1).reverse()];
    cells.push({ card: c.card, ring, walls: [...w1, ...w2, upright[k][i], upright[k][i + 1]] });
  }));
  for (const w of walls) w.of = cells.filter(c => c.walls.includes(w)).length;
  // pull: every point moves between its neighbours; walls on the outside are pushed out by the pressure in the cell
  const next = px.map(() => []); for (const w of walls) for (let i = 0; i + 1 < w.ids.length; i++) { next[w.ids[i]].push(w.ids[i + 1]); next[w.ids[i + 1]].push(w.ids[i]); }
  const push = px.map(() => null);
  for (const c of cells) for (const w of c.walls) if (w.of === 1) for (const i of w.ids) push[i] = c;
  for (let step = 0; step < 260; step++) for (let i = 0; i < px.length; i++) {
    const n = next[i]; if (!n.length) continue; let x = 0, y = 0; for (const j of n) { x += px[j]; y += py[j]; } x /= n.length; y /= n.length;
    if (push[i] && n.length === 2) { const c = push[i], tx = px[n[1]] - px[n[0]], ty = py[n[1]] - py[n[0]], l = Math.hypot(tx, ty) || 1; let nx = ty / l, ny = -tx / l; const m = c.ring[0]; c.cx ??= c.ring.reduce((a, q) => a + ox[q], 0) / c.ring.length; c.cy ??= c.ring.reduce((a, q) => a + oy[q], 0) / c.ring.length; if (nx * (px[i] - c.cx) + ny * (py[i] - c.cy) < 0) { nx = -nx; ny = -ny; } x += nx * .085; y += ny * .085; }
    const k = stay[i]; px[i] += .8 * ((1 - k) * x + k * ox[i] - px[i]); py[i] += .8 * ((1 - k) * y + k * oy[i] - py[i]);
  }
  for (const w of walls) { const f = r() * 6.3, a = .5 + r() * .9; w.ids.forEach((i, j) => { if (j && j < w.ids.length - 1) { const t = j / (w.ids.length - 1) * Math.PI, d = Math.sin(t) * Math.sin(t * 2.6 + f) * a; px[i] += d * .4; py[i] += d; } }); }

  // distance to the nearest wall and number of the cell, for every pixel of the page
  const w = Math.ceil(W + 2 * ROOM), h = Math.ceil(H + 2 * ROOM), dist = new Float32Array(w * h), one = new Float32Array(w * h).fill(99), R = 46, ROUND = 2.3;
  for (const q of walls) {                               // ROUND: how much the corners are filled where walls meet
    let X0 = w, X1 = 0, Y0 = h, Y1 = 0;
    for (let i = 0; i + 1 < q.ids.length; i++) {
      const ax = px[q.ids[i]] + ROOM, ay = py[q.ids[i]] + ROOM, bx = px[q.ids[i + 1]] + ROOM - ax, by = py[q.ids[i + 1]] + ROOM - ay, l = bx * bx + by * by || 1;
      const x0 = Math.max(0, Math.floor(Math.min(ax, ax + bx) - R)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, ax + bx) + R)), y0 = Math.max(0, Math.floor(Math.min(ay, ay + by) - R)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, ay + by) + R));
      X0 = Math.min(X0, x0); X1 = Math.max(X1, x1); Y0 = Math.min(Y0, y0); Y1 = Math.max(Y1, y1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x + .5 - ax, dy = y + .5 - ay, t = Math.max(0, Math.min(1, (dx * bx + dy * by) / l)), ex = dx - t * bx, ey = dy - t * by, d = ex * ex + ey * ey, k = y * w + x; if (d < one[k] * one[k]) one[k] = Math.sqrt(d); }
    }
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const k = y * w + x; if (one[k] < 99) { dist[k] += Math.exp(-one[k] / ROUND); one[k] = 99; } }
  }
  for (let k = 0; k < dist.length; k++) dist[k] = Math.min(60, -ROUND * Math.log(dist[k] + 1e-12));
  const flat = document.createElement('canvas'); flat.width = w; flat.height = h; const f2 = flat.getContext('2d', { willReadFrequently: true }); f2.translate(ROOM, ROOM);
  cells.forEach((c, n) => { f2.fillStyle = f2.strokeStyle = `rgb(${n + 1},0,0)`; f2.beginPath(); c.ring.forEach((i, j) => j ? f2.lineTo(px[i], py[i]) : f2.moveTo(px[i], py[i])); f2.closePath(); f2.fill(); });
  const rgba = f2.getImageData(0, 0, w, h).data, id = new Uint8Array(w * h); for (let i = 0; i < id.length; i++) id[i] = rgba[4 * i + 3] > 250 ? rgba[4 * i] : 0;

  const at = (x, y) => { x = Math.max(0, Math.min(w - 1.001, x + ROOM - .5)); y = Math.max(0, Math.min(h - 1.001, y + ROOM - .5)); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * w + i; return (dist[k] * (1 - u) + dist[k + 1] * u) * (1 - v) + (dist[k + w] * (1 - u) + dist[k + w + 1] * u) * v; };
  const slope = (x, y) => { const a = at(x + 1, y) - at(x - 1, y), b = at(x, y + 1) - at(x, y - 1), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
  const inward = (x, y, want) => { for (let i = 0; i < 5; i++) { const [a, b] = slope(x, y), d = want - at(x, y); x += a * d * .8; y += b * d * .8; } return [x, y]; };

  // chloroplasts: side by side along the inside of the wall, some behind them and out of focus.
  // A table for every cell says where the wall is and which way is inwards, so that they can be carried round without working it out again
  const all = [];
  cells.forEach((c, n) => {
    const ring = c.ring.map(i => [px[i], py[i]]), mx = ring.reduce((a, p) => a + p[0], 0) / ring.length, my = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    const path = ring.map(([x, y]) => { const l = Math.hypot(mx - x, my - y) || 1; return inward(x + (mx - x) / l * 5, y + (my - y) / l * 5, WALL + 8); });
    for (let k = 0; k < 3; k++) for (let i = 0; i < path.length; i++) { const a = path[(i + path.length - 1) % path.length], b = path[(i + 1) % path.length]; path[i] = [(a[0] + b[0] + 2 * path[i][0]) / 4, (a[1] + b[1] + 2 * path[i][1]) / 4]; }
    const long = [0]; for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length]; long.push(long[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = long[path.length], place = s => { s = ((s % total) + total) % total; let i = 0; while (i < path.length - 1 && long[i + 1] < s) i++; const a = path[i], b = path[(i + 1) % path.length], t = (s - long[i]) / (long[i + 1] - long[i] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const N = Math.max(24, Math.round(total / 4)), way = new Float32Array(N * 5), g = [];
    for (let j = 0; j < N; j++) { const p = place(j / N * total); way[5 * j] = p[0]; way[5 * j + 1] = p[1]; way[5 * j + 4] = at(...p); g.push(slope(...p)); }
    for (let k = 0; k < 2; k++) { const old = g.map(v => v.slice()); for (let j = 0; j < N; j++) { const a = old[(j + N - 1) % N], b = old[(j + 1) % N], x = a[0] + 2 * old[j][0] + b[0], y = a[1] + 2 * old[j][1] + b[1], l = Math.hypot(x, y) || 1; g[j] = [x / l, y / l]; } }
    for (let j = 0; j < N; j++) { way[5 * j + 2] = g[j][0]; way[5 * j + 3] = g[j][1]; }
    // the words stand in the middle of the clear part; chloroplasts that come by there dive under them
    const box2 = [Math.min(...path.map(p => p[0])), Math.min(...path.map(p => p[1])), Math.max(...path.map(p => p[0])), Math.max(...path.map(p => p[1]))], cx = (box2[0] + box2[2]) / 2, cy = (box2[1] + box2[3]) / 2;
    const b = c.card.getBoundingClientRect(), t = c.card.querySelector('span')?.getBoundingClientRect();
    c.card.style.setProperty('--dx', (cx - (b.left + b.width / 2 - box.left)).toFixed(1) + 'px'); c.card.style.setProperty('--dy', (cy - (b.top + b.height / 2 - box.top)).toFixed(1) + 'px');
    Object.assign(c, { way, N, total, words: t && t.width > 8 ? [cx, cy, t.width / 2, t.height / 2] : null, gone: 0, speed: 0, glow: 0, on: false, pace: (r() < .5 ? -1 : 1) * between(r, [.7, 1.3]) });
    for (let i = 0; i < total / 19; i++) { const a = 9 + r() * 8; all.push({ c, s: r() * total, deep: WALL + 2 + r() * 13, a, b: a * (.7 + .3 * r()), turn: r() * 6.3, tile: TILES, strong: .45 + .55 * r(), f: r() * 6.3, lag: .55 }); }
    let s = r() * 20, group = 1 + Math.floor(r() * 4); const end = s + total;
    while (true) {
      const a = between(r, GREEN.along) * (r() < .15 ? 1.22 : 1) * (r() < .16 ? .74 : 1), b = Math.min(a * .96, between(r, GREEN.across)); if (s + 2 * a > end + 3) break;
      s += a; all.push({ c, s, deep: WALL + .6 + b * (r() < .15 ? 1.75 : 1), a, b, turn: (r() - .5) * .55, tile: a > 14.2 ? Math.floor(r() * 4) : 4 + Math.floor(r() * (TILES - 4)), strong: 1, f: r() * 6.3, lag: 1 });
      s += a + (--group > 0 ? between(r, GREEN.near) : (group = 1 + Math.floor(r() * 4), between(r, GREEN.far)));
    }
  });
  all.sort((a, b) => b.tile - a.tile);
  return { grid, w, h, dist, id, cells, green: all, data: new Float32Array(all.length * 8), seed: number * 17.3, last: 0, time: r() * 100 };
}

/* where every chloroplast is now */
function drift(t, dt) {
  t.time += dt; const D = t.data; let o = 0;
  for (const c of t.cells) {
    const goal = still.matches ? 0 : c.on ? PACE.lit : PACE.calm; c.speed += (goal - c.speed) * (1 - Math.exp(-dt * 2.2)); c.gone += c.speed * c.pace * dt;
    c.glow += ((c.on ? 1 : 0) - c.glow) * (1 - Math.exp(-dt * 7)); if (Math.abs(c.glow - (c.on ? 1 : 0)) < .004) c.glow = c.on ? 1 : 0;
  }
  for (const g of t.green) {
    const c = g.c, W = c.way, N = c.N; let s = (g.s + c.gone * g.lag + Math.sin(t.time * .23 + g.f) * 2.2) / c.total; s = (s - Math.floor(s)) * N; const j = Math.min(N - 1, s | 0), k = (j + 1) % N, u = s - j, a = 5 * j, b = 5 * k;
    const gx = W[a + 2] + (W[b + 2] - W[a + 2]) * u, gy = W[a + 3] + (W[b + 3] - W[a + 3]) * u, d = g.deep + Math.sin(t.time * .31 + g.f * 2.3) * .7 - (W[a + 4] + (W[b + 4] - W[a + 4]) * u);
    const x = W[a] + (W[b] - W[a]) * u + gx * d, y = W[a + 1] + (W[b + 1] - W[a + 1]) * u + gy * d; let seen = g.strong;
    if (c.words) { const w = c.words, away = Math.max(Math.abs(x - w[0]) - w[2], Math.abs(y - w[1]) - w[3] * .92); let f = (away - (g.tile === TILES ? -5 : g.b - 5)) / 9; f = f < 0 ? 0 : f > 1 ? 1 : f; seen *= f * f * (3 - 2 * f); }
    D[o] = x; D[o + 1] = y; D[o + 2] = Math.atan2(gx, -gy) + g.turn + Math.sin(t.time * .19 + g.f * 3.1) * .10; D[o + 3] = g.a; D[o + 4] = g.b; D[o + 5] = g.tile; D[o + 6] = seen; D[o + 7] = 0; o += 8;
  }
}

/* ── 2. SHADERS ── */
const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec2 dir(vec2 i){ float a = hash(i)*6.2832; return vec2(cos(a), sin(a)); }
float wave(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.); return .5+.72*mix(mix(dot(dir(i), f), dot(dir(i+vec2(1,0)), f-vec2(1,0)), u.x), mix(dot(dir(i+vec2(0,1)), f-vec2(0,1)), dot(dir(i+vec2(1,1)), f-vec2(1,1)), u.x), u.y); }`;

/* once: a sheet of different chloroplasts, not as colours but as matter: r = how much green the light has to pass, g = how thick, a = covered.
   The first four are about to divide, the last one (b) is a chloroplast far out of focus */
const SHEET_V = `#version 300 es
in vec2 p; out vec2 at; void main(){ at = (p*.5+.5)*vec2(${COLS}., ${ROWS}.); gl_Position = vec4(p, 0, 1); }`;
const SHEET_F = `#version 300 es
precision highp float; in vec2 at; out vec4 matter;
${NOISE}
void main(){
  vec2 c = floor(at), u = (fract(at)-.5)*2.; float n = c.y*${COLS}.+c.x, rnd = hash(vec2(n*1.7+3., 5.3)), rn2 = hash(vec2(n*2.3+9., 1.1)); vec2 ab = vec2(11.8, 8.5);
  if(n > ${TILES}.-.5){ vec2 f = u*1.9; matter = vec4(0., 0., n > ${TILES}.+.5 ? 0. : max(0., exp(-dot(f,f)*1.9)-.001), 0.); return; }
  vec2 q = u*${EDGE}*ab, at2 = q+n*37.; float t = atan(q.y/ab.y, q.x/ab.x), l = length(q/ab), w = 1.+.060*sin(2.*t+rnd*40.)+.052*sin(3.*t+rnd*71.)+.018*sin(5.*t+rnd*23.);      // an oval, never quite regular
  if(n < 3.5) w *= 1.-.22*exp(-pow((q.x-ab.x*.16*(rnd-.5))/(ab.x*.24), 2.));
  float f = l/w, soft = rn2 > .78 ? .34 : .10;                                                       // some lie a little above or below the plane that is in focus
  float body = 1.-smoothstep(1.-soft, 1.+soft*.45, f), dome = body*pow(max(0., 1.-min(f,1.)*min(f,1.)*.94), .55);
  float grana = wave(at2*.62+rnd*90.)*.6+wave(at2*1.15+rnd*50.)*.4, patchy = wave(at2*.17+rnd*30.);
  matter = vec4(max(0., dome*(.70+.55*fract(rnd*7.3))*(1.+(grana-.5)*.78*(1.-soft*2.)+(patchy-.5)*.70)+body*.13), dome*(rn2 > .78 ? .55 : 1.)*(1.+(grana-.5)*.07), 0., body);
}`;
/* every chloroplast in its place; what lies on top of each other adds up */
const GREEN_V = `#version 300 es
in vec2 p, pos, half_; in float turn, tile, seen; uniform vec2 size; out vec2 uv; flat out float b, s;
void main(){ float m = tile > ${TILES}.-.5 ? 1.9 : ${EDGE}, c = cos(turn), n = sin(turn); vec2 at = pos+mat2(c,n,-n,c)*(p*half_*m*mix(.8, 1., seen)); uv = (vec2(mod(tile, ${COLS}.), floor(tile/${COLS}.))+p*.49+.5)/vec2(${COLS}., ${ROWS}.); b = half_.y; s = seen; vec2 g = (at+${ROOM.toFixed(1)})/size*2.-1.; gl_Position = vec4(g.x, -g.y, 0, 1); }`;
const GREEN_F = `#version 300 es
precision highp float; in vec2 uv; flat in float b, s; uniform sampler2D sheet; out vec4 matter; void main(){ matter = texture(sheet, uv)*s*vec4(1., b, 1., 1.); }`;

/* once for every piece of tissue: walls and clear middle, everything that never moves */
const BASE_V = `#version 300 es
in vec2 p; out vec2 at; uniform vec2 size; void main(){ at = (p*.5+.5)*size; gl_Position = vec4(p.x, -p.y, 0, 1); }`;
const STILL_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 at; layout(location=0) out vec4 color; layout(location=1) out vec4 about;     // about: wall, distance to it, -, number of the cell
uniform sampler2D walls, ids; uniform vec2 size; uniform float seed, night, wall;
${NOISE}
float D(vec2 q){ return texture(walls, q/size).r; }
float line(float d, float at, float w){ return exp(-pow((d-at)/w, 2.)); }
float thick(float d){ return smoothstep(wall+1.0, wall-1.3, d); }
const vec2 L = vec2(-.62, -.785);                                                                    // light from top left
float sheet(vec2 p, float k){                                                                        // thin folds: a few long, soft lines
  vec2 u = mat2(.82,.57,-.57,.82)*p, v = mat2(.42,.91,-.91,.42)*p; float n = wave(u*vec2(.011,.024)+k*5.3+20.), m = wave(v*vec2(.013,.028)+k*9.1+50.);
  return line(n, .55, .010)*smoothstep(.52,.66,wave(p*.021+k*2.))+.8*line(m, .47, .010)*smoothstep(.54,.68,wave(p*.019+k*4.+9.)); }
void main(){
  vec2 q = at+(vec2(wave(at*.035+seed), wave(at*.035+seed+40.))-.5)*2.6; float d = D(q), number = texelFetch(ids, ivec2(at), 0).r, id = floor(number*255.+.5), e = .75, k = wall;
  float gw = (thick(D(q-L*e))-thick(D(q+L*e)))/(2.*e), gf = (sheet(at-L*.7, id)-sheet(at+L*.7, id));   // relief: which side of a slope is turned to the light
  float r1 = hash(vec2(id, seed)), big = noise(at*.0065+seed), cloud = wave(at*.015+id*3.1)*.65+wave(at*.037+id*1.3)*.35, haze = wave(at*.045+id*1.7+9.)*.6+wave(at*.10+id)*.4, dust = noise(at*.42)*.5+noise(at*.9+5.)*.5;
  float in_ = max(d-k, 0.), edge = exp(-in_/8.), wide = exp(-in_/26.), body = thick(d), lines = line(d, k*.56, 1.0), seam = line(d, 0., .8), halo = line(d, k+2.2, 1.5), along = noise(at*.045+3.);
  vec3 c; float a; about = vec4(body, min(in_/60., 1.), 0., number);
  if(night < .5){
    vec3 clear = mix(vec3(.790,.832,.862), vec3(.690,.742,.785), .15+.60*cloud+.30*(r1-.5)+.25*(big-.5)); clear = mix(clear, vec3(.835,.868,.888), .55*smoothstep(16., 46., d)); clear *= 1.+(dust-.5)*.045;
    float green = edge*(.05+.20*haze)*(1.-body)+body*.26*(.75+.5*along); vec3 light = clear*exp(-green*vec3(1.02,.40,1.78));
    light *= 1.+gf*.20*(1.-body); light += halo*vec3(.065,.07,.05)*(.55+.45*along);
    light += body*(lines*vec3(.27,.23,.30)*(.72+.45*along)-seam*vec3(.045,.030,.055)); light *= 1.+gw*.62; c = light*(1.02+.10*(big-.5)); a = .972;
  } else {
    c = mix(vec3(.010,.030,.030), vec3(.018,.052,.045), .1+.8*cloud+.25*(r1-.5))*(1.+(dust-.5)*.25); c += vec3(.018,.130,.048)*(edge*(.25+.9*haze)+wide*.28*haze)*(1.-body)+clamp(gf,-.3,1.)*vec3(.05,.12,.09);
    float shine = .55+.65*along+gw*.35; c = mix(c, vec3(.060,.215,.105)*(.7+.5*along), body); c += lines*vec3(.40,.74,.44)*shine-seam*body*vec3(.03,.07,.04); c += halo*vec3(.035,.125,.055)*shine; a = .96;
  }
  c += (hash(at*3.1+seed)-.5)*(night < .5 ? .022 : .012);
  if(id < .5){                                                                                       // outside: the tissue is thick, so it throws a soft shadow
    float s = night < .5 ? .40*exp(-pow(in_/8.5, 1.15)) : .66*exp(-pow(in_/12., 1.2)); vec3 sh = night < .5 ? vec3(.06,.14,.02) : vec3(0.,.02,.01);
    color = vec4(mix(sh*s, c, body), mix(s, 1., body)); if(night > .5) color.rgb += halo*vec3(.03,.11,.05)*(1.-body); return; }
  color = vec4(c, mix(a, 1., body));
}`;
/* every time: light through the chloroplasts, in front of what stands still */
const LIVE_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 at; out vec4 color; uniform sampler2D matter, calm, about; uniform vec2 sheet; uniform float low, dpr, night; uniform float lit[64];
vec4 M(vec2 o){ return texture(matter, (gl_FragCoord.xy+vec2(o.x, -o.y)*dpr)/sheet); }
const vec2 L = vec2(-.62, -.785)*.75;
void main(){
  ivec2 i = ivec2(gl_FragCoord.xy-vec2(0., low)); vec4 s = texelFetch(calm, i, 0), k = texelFetch(about, i, 0); int id = int(k.a*255.+.5); if(id == 0){ color = s; return; }
  vec4 m = M(vec2(0.)); float on = lit[min(id, 63)], free = 1.-k.r, cover = clamp(m.a, 0., 1.), gm = (M(-L).g-M(L).g)/1.5; vec3 c = s.rgb;
  if(night < .5){
    c *= mix(vec3(1.), vec3(1.07,1.10,.90), on*free);                                                // the cell under the mouse: more light from below
    c *= exp(-(m.r*1.22*(1.-.26*on)+m.b*.48*(1.-.7*k.r))*vec3(1.02,.40,1.78)); c = mix(c, c*vec3(1.05,1.10,.93)+vec3(.02,.03,.0), cover*.55);      // chloroplasts let yellow green through where they are thin
    c *= 1.+clamp(gm*.235, -.50, .62)*free; c += vec3(.17,.20,.12)*clamp(gm-.55, 0., 1.)*free;       // bright on one side, dark on the other
    c += on*(cover*vec3(.09,.15,.0)*free+vec3(.10,.14,.0)*exp(-k.g*60./9.)*free*(1.-cover)+k.r*vec3(.10,.13,.02));
  } else {
    float e = .75, rough = length(vec2(M(vec2(e,0)).g-M(vec2(-e,0)).g, M(vec2(0,e)).g-M(vec2(0,-e)).g))/(2.*e), fill = pow(clamp(m.r, 0., 2.2), 1.45);
    vec3 green = m.b*vec3(.022,.155,.052)+fill*vec3(.052,.310,.072)*(1.+clamp(gm*.30,-.55,.8))+cover*vec3(.012,.070,.020)+pow(clamp(rough,0.,1.6),1.4)*vec3(.16,.44,.17)*.50*cover;
    c *= 1.+on*k.r*.55; c += green*free*(1.+on*.75)+on*free*(vec3(.030,.200,.075)*exp(-k.g*60./11.)+vec3(.006,.045,.018)); }
  float a = mix(s.a, 1., cover); color = vec4(c*a, a);
}`;

/* ── 3. PAINT ──
   One hidden canvas draws all pieces of tissue, the result is copied into the canvas of each piece. Some browsers are slow at that
   (Firefox): when that is noticed, every piece gets a canvas that it is drawn on directly.
── */
let gl, S, quad, frame, layer, sheet, big, all = [], dpr = 1, run = 0, shared, copying = [], direct = false;
const enter = kit => { ({ gl, S, quad, frame, layer, sheet, big } = kit); };
function program(v, f) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n), a: n => at['in ' + n] ??= gl.getAttribLocation(p, n) };
}
function tools(canvas, own) {                              // everything that is needed to draw on this canvas
  const g = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: own });
  if (!g || !(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'))) return null; gl = g;
  const kit = { gl, S: { sheet: program(SHEET_V, SHEET_F), green: program(GREEN_V, GREEN_F), still: program(BASE_V, STILL_F), live: program(BASE_V, LIVE_F) }, quad: gl.createBuffer(), frame: gl.createFramebuffer(), layer: null, sheet: null, big: [0, 0], sharp: 0 };
  gl.bindBuffer(gl.ARRAY_BUFFER, kit.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); return kit;
}
function fit(kit, W, H) {                                 // the sheet of chloroplasts and the layer they are put into, as large as needed
  enter(kit);
  if (kit.sharp !== dpr) { kit.sharp = dpr; const w = Math.ceil(44 * dpr) * COLS, h = Math.ceil(30 * dpr) * ROWS; gl.deleteTexture(kit.sheet); kit.sheet = texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR); into(kit.sheet); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); use(S.sheet); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  if (W !== kit.big[0] || H !== kit.big[1]) { kit.big = [W, H]; gl.canvas.width = W; gl.canvas.height = H; gl.deleteTexture(kit.layer); kit.layer = texture(W, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR); }
  enter(kit);
}
function start() {
  const c = document.createElement('canvas'); c.width = c.height = 1; shared = tools(c, false); if (!shared) return false;
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(run); run = 0; }); c.addEventListener('webglcontextrestored', () => { shared = tools(c, false); for (const t of all) t.lost = true; build(); }); return true;
}
function texture(w, h, inner, format, type, data, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
}
function into(...textures) {                              // draw into textures instead of the canvas
  gl.bindFramebuffer(gl.FRAMEBUFFER, textures.length ? frame : null); if (!textures.length) return;
  for (let i = 0; i < 2; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, textures[i] || null, 0);
  gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
}
function use(p, pictures = {}, numbers = {}) {            // a program with its pictures and numbers, and the square it is drawn on
  gl.useProgram(p.p); let i = 0; for (const n in pictures) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, pictures[n]); gl.uniform1i(p.u(n), i++); } gl.activeTexture(gl.TEXTURE0);
  for (const n in numbers) { const v = numbers[n]; Array.isArray(v) ? gl.uniform2f(p.u(n), ...v) : gl.uniform1f(p.u(n), v); }
  for (let k = 0; k < 8; k++) { gl.disableVertexAttribArray(k); gl.vertexAttribDivisor(k, 0); } gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(p.a('p')); gl.vertexAttribPointer(p.a('p'), 2, gl.FLOAT, false, 0, 0);
}
const night = () => document.documentElement.dataset.theme === 'light' ? 0 : 1;
/* everything that never moves, kept in two pictures for every piece of tissue */
function calm(t) {
  enter(t.kit); t.walls ??= texture(t.w, t.h, gl.R16F, gl.RED, gl.FLOAT, t.dist, gl.LINEAR); t.ids ??= texture(t.w, t.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, t.id, gl.NEAREST);
  t.calm ??= texture(t.W, t.H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST); t.about ??= texture(t.W, t.H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST);
  into(t.calm, t.about); gl.viewport(0, 0, t.W, t.H); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); use(S.still, { walls: t.walls, ids: t.ids }, { size: [t.w, t.h], seed: t.seed, night: night(), wall: WALL }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
/* one moment: chloroplasts into the layer, light through it, and the result into the canvas in the page. Only the part that is in sight */
function live(t, whole) {
  enter(t.kit);
  let y0 = 0, y1 = t.H; if (!whole) { const r = t.canvas.getBoundingClientRect(), v = t.view.getBoundingClientRect(); y0 = Math.max(0, Math.floor((Math.max(v.top, 0) - r.top - 30) * dpr)); y1 = Math.min(t.H, Math.ceil((Math.min(v.bottom, innerHeight) - r.top + 30) * dpr)); if (y1 - y0 < 2) return false; }
  const [CW, CH] = big, low = CH - t.H; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, CH - y1, t.W, y1 - y0); gl.viewport(0, low, t.W, t.H); gl.clearColor(0, 0, 0, 0);
  into(layer); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(S.green, { sheet }, { size: [t.w, t.h] });
  t.buffer ??= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, t.buffer); gl.bufferData(gl.ARRAY_BUFFER, t.data, gl.DYNAMIC_DRAW);
  let o = 0; for (const [n, k] of [['pos', 2], ['turn', 1], ['half_', 2], ['tile', 1], ['seen', 1]]) { const a = S.green.a(n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(a, 1); o += 4 * k; }
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.green.length);
  into(); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND); use(S.live, { matter: layer, calm: t.calm, about: t.about }, { size: [t.w, t.h], sheet: big, low, dpr, night: night() });
  const lit = new Float32Array(64); t.cells.forEach((c, n) => { if (n < 63) lit[n + 1] = c.glow; }); gl.uniform1fv(S.live.u('lit'), lit); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (!t.pen) return true;
  const before = performance.now(); t.pen.clearRect(0, y0, t.W, y1 - y0); t.pen.drawImage(gl.canvas, 0, y0, t.W, y1 - y0, 0, y0, t.W, y1 - y0); if (!whole && copying.length < 24) copying.push(performance.now() - before); return true;
}
function drop(t) {                                        // give back what the graphics chip keeps for this piece
  if (!t.kit) return; if (t.kit !== shared) t.kit.gl.getExtension('WEBGL_lose_context')?.loseContext(); else if (!t.lost) { for (const k of ['walls', 'ids', 'calm', 'about']) shared.gl.deleteTexture(t[k]); shared.gl.deleteBuffer(t.buffer); }
  t.walls = t.ids = t.calm = t.about = t.buffer = undefined;
}
function canvasFor(t) { const c = document.createElement('canvas'); c.className = 'tissue'; c.setAttribute('aria-hidden', 'true'); c.width = t.W; c.height = t.H; c.style.cssText = `left:${-ROOM}px;top:${-ROOM}px;width:${t.w}px;height:${t.h}px`; return c; }
function build() {
  document.documentElement.classList.add('has-cells');      // first: the cards have another size with cells
  for (const t of all) { t.canvas?.remove(); drop(t); }
  dpr = Math.min(2, Math.max(1, devicePixelRatio || 1)); all = [...document.querySelectorAll('.resources-grid')].map(tissue).filter(Boolean); if (!all.length) return;
  for (const t of all) { t.kit = shared; t.W = Math.round(t.w * dpr); t.H = Math.round(t.h * dpr); }
  fit(shared, Math.max(...all.map(t => t.W)), Math.max(...all.map(t => t.H)));
  for (const t of all) {
    calm(t); t.canvas = canvasFor(t); t.pen = t.canvas.getContext('2d');
    t.view = t.grid.closest('.resources-col-scroll') || document.documentElement; if (getComputedStyle(t.view).overflowY === 'visible') t.view = { getBoundingClientRect: () => ({ top: 0, bottom: innerHeight }) };
    t.grid.prepend(t.canvas); for (const c of t.cells) c.on = c.card.matches(':hover, :focus-visible'); drift(t, 0); live(t, true);
  }
  cancelAnimationFrame(run); run = requestAnimationFrame(tick);
}
/* copying is slow here: this piece gets a canvas of its own */
function ownCanvas(t) {
  const c = canvasFor(t), kit = tools(c, true); if (!kit) return false;
  drop(t); t.kit = kit; t.pen = null; fit(kit, t.W, t.H); calm(t); live(t, true); t.canvas.replaceWith(c); t.canvas = c;
  c.addEventListener('webglcontextlost', () => { if (t.canvas === c && c.isConnected) { direct = 'no'; build(); } }); return true;
}
/* a slow computer: draw less often, and if that does not help let only the cell under the mouse move */
let seen = -20, sum = 0, before = 0;                     // the first moments, while the page is still loading, do not count
function ease(now) {
  const past = now - before; before = now; if (past > 400 || ++seen <= 0) return; sum += past; if (seen < 26) return;
  if (sum / seen > 45 && (direct !== 'yes' || !all.some(t => t.pen))) FPS.calm = FPS.calm > 8 ? 8 : 0; seen = sum = 0;
}
/* the pieces take turns: calm ones a few times a second, the one under the mouse more often */
function tick(now) {
  run = requestAnimationFrame(tick); ease(now); let turns = 2;
  if (!direct && copying.length === 24) { copying.sort((a, b) => a - b); direct = copying[12] < 2.5 ? 'no' : all.length <= 12 ? 'yes' : 'no'; if (copying[12] >= 2.5 && direct === 'no') FPS.calm = 8; }
  if (direct === 'yes') { const t = all.find(t => t.pen); if (t && now - (tick.last || 0) > 120) { tick.last = now; if (!ownCanvas(t)) { direct = 'no'; FPS.calm = 8; } return; } }
  for (const t of all.slice().sort((a, b) => a.last - b.last)) {
    const busy = t.cells.some(c => c.on || c.glow > 0), past = now - t.last; if (still.matches && !t.cells.some(c => c.glow !== (c.on ? 1 : 0))) continue;
    if (past < (busy ? 1000 / FPS.lit : FPS.calm ? 1000 / FPS.calm : 1e9) - 4 || (!busy && turns-- <= 0)) continue;
    t.last = now; drift(t, Math.min(past, 120) / 1000); live(t);
  }
}
function go() {
  try { if (!start()) return; build(); } catch (e) { console.error('cells:', e); document.documentElement.classList.remove('has-cells'); return; }      // without WebGL 2 the cards keep their simple look
  let wait, w = innerWidth; addEventListener('resize', () => { if (innerWidth === w && Math.min(2, Math.max(1, devicePixelRatio || 1)) === dpr) return; clearTimeout(wait); wait = setTimeout(() => { w = innerWidth; build(); }, 150); });
  new MutationObserver(() => all.forEach(t => { calm(t); live(t, true); })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const light = e => { const card = e.target.closest?.('.resource-card'); for (const t of all) for (const c of t.cells) c.on = c.card === card || c.card.matches(':focus-visible'); };
  document.addEventListener('pointerover', light); document.addEventListener('pointerout', e => { if (!e.relatedTarget) light({ target: document.body }); }); document.addEventListener('focusin', light); document.addEventListener('focusout', () => setTimeout(light, 0, { target: document.body }));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
