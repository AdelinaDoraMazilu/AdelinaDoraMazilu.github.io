// ── THE LARGE CIRCUIT OF THE WIND ──
// The wind in the navbar makes one large circuit, clockwise, with the place and the outline of the pool on the CV page: along the upper edge of the window to the right, through the name, through the drawing
// and through the switch, then around the round end and back below them. It depends on the size of the window, so it is worked out here. The wind inside the second line of the drawing is always the same: it comes from
// a file (homepage_forest_source/breeze.py).
// The wind is described by a stream function F: it is the same all along a line of flow, and the wind blows at right angles to its slope. At the edge F is 0, on the loops of Resources and Blog it is A, on the second line
// of the drawing it is B. In between the air turns everywhere a little (turn), as in every large whirl: that is what takes it to the far ends.
// All lengths are px of the drawing at its full size (931 wide), y runs down.
const FULL = .84, WIDE = .60, ROUNDS = 60, OVER = 1.78;          // FULL: how much of the air between edge and drawing goes all the way to the ends (about); WIDE: the lines of flow of the large circuit are taken from this share of it, counted from the edge (those further inside would turn in a sharp point); ROUNDS, OVER: how the sums are done
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** file: the grid of the file (see breeze.js). edge: { x0, x1, up(x), low(x), round }: the ends of the wind, its upper and its lower edge, how round its corners are (without it: the ends are half circles). rows: so many lines of
 *  flow in each part. The answer: the stream function on a grid (F: nx columns of ny points, from left and top in steps of gx and gy) and the lines (WX, WY), with cols points on each of them */
export function circuit(file, edge, rows) { const g = circling(file, edge, rows); let r; do r = g.next(); while (!r.done); return r.value; }
/** the same in small pieces, so that nothing stutters meanwhile */
export async function gently(file, edge, rows) { const g = circling(file, edge, rows); let r, t = performance.now(); while (!(r = g.next()).done) if (performance.now() - t > 5) { await new Promise(f => setTimeout(f, 12)); t = performance.now(); } return r.value; }
function* circling(file, edge, rows) {
  const { GW, GH, LEFT, GX, GY, E, S, A, B, between, beyond, begin, size: [width], share = WIDE, dense = 1 } = file, cols = 64 * Math.ceil(clamp((edge.x1 - edge.x0) / 6.4 * dense, 256, 1024) / 64), before = Math.max(0, Math.ceil((LEFT - edge.x0) / GX) + 3), nx = before + Math.max(GW, Math.ceil((edge.x1 - LEFT) / GX) + 3), left = LEFT - before * GX;          // the same grid as in the file, only wider, and higher where it is needed
  const up = new Float32Array(nx), low = new Float32Array(nx); let high = 1e9, deepest = -1e9; for (let i = 0; i < nx; i++) { const x = left + (i + .5) * GX; high = Math.min(high, up[i] = edge.up(x)); deepest = Math.max(deepest, low[i] = edge.low(x)); }
  const above = Math.max(0, Math.ceil((file.TOP - high) / GY) + 2), ny = above + Math.max(GH, Math.ceil((deepest - file.TOP) / GY) + 2), TOP = file.TOP - above * GY, n = nx * ny, F = new Float32Array(n), rim = new Float32Array(n), post = new Float32Array(n).fill(16), open = new Uint8Array(n), mid = (edge.x0 + edge.x1) / 2, half = (edge.x1 - edge.x0) / 2, at = (i, j) => (j - above) * GW + i - before, inFile = (i, j) => i >= before && i - before < GW && j >= above && j - above < GH;
  // for every point: how far it is inside the edge (minus: outside), and how far outside the drawing
  for (let i = 0; i < nx; i++) {
    const x = left + (i + .5) * GX, a = up[i], b = low[i], h = (b - a) / 2, r = Math.min(edge.round || h, h), qx = Math.abs(x - mid) - half + r;
    for (let j = 0; j < ny; j++) { const p = i * ny + j, qy = Math.abs(TOP + (j + .5) * GY - (a + b) / 2) - h + r; rim[p] = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0); if (inFile(i, j)) post[p] = E[at(i, j)] / 8; open[p] = rim[p] > 0 && post[p] > 0 ? 1 : 0; }
  }
  const level = i => { const x = left + (i + .5) * GX; return x < between || x > beyond ? A : B; };          // left of the one is the loop of Resources, right of the other the loop of Blog
  const deep = Math.max(edge.low(10) - edge.up(10), edge.low(width - 11) - edge.up(width - 11)), turn = file.turn ?? FULL * A * 8 / (deep * deep);

  // the sums: every point is the mean of its four neighbours, plus the turning. An edge that runs between two points counts with its true distance. Column by column, again and again, until nothing changes
  const ax = 1 / (GX * GX), ay = 1 / (GY * GY), left1 = new Float32Array(n), right1 = new Float32Array(n), next = new Float32Array(n), prev = new Float32Array(n), inv = new Float32Array(n), given = new Float32Array(n), t = new Float32Array(ny);
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
    const p = i * ny + j; if (!open[p]) continue; let d = 0, g = turn; F[p] = A * .6;
    for (const [q, a, to] of [[p - ny, ax, left1], [p + ny, ax, right1], [p - 1, ay, prev], [p + 1, ay, next]]) if (open[q]) { to[p] = a; d += a; } else { const out = rim[q] <= 0, m = out ? rim : post, v = out ? 0 : level(i), w = a / clamp(m[p] / (m[p] - m[q]), .08, 1); d += w; g += w * v; }
    given[p] = g; const m = 1 / (d - (open[p - 1] ? prev[p] * next[p - 1] : 0)); inv[p] = m; next[p] *= m;
  }
  for (let s = 0; s < ROUNDS; s++) { let most = 0; for (let c = 1; c < nx - 1; c++) { const i = s & 1 ? nx - 1 - c : c, o = i * ny; for (let j = 1; j < ny - 1; j++) { const p = o + j; if (open[p]) t[j] = (given[p] + left1[p] * F[p - ny] + right1[p] * F[p + ny] + prev[p] * t[j - 1]) * inv[p]; else t[j] = 0; }
      for (let j = ny - 2, v = 0; j > 0; j--) { const p = o + j; if (!open[p]) { v = 0; continue; } v = t[j] + next[p] * v; const e = v - F[p]; if (e > most || -e > most) most = Math.abs(e); F[p] += OVER * e; } } if (most < A * 1e-3) { circuit.rounds = s + 1; break; } yield; }
  // behind an edge the values go on in a straight line, so that they are right up to the edge. Further inside the drawing they come from the file, further outside they fall
  const G = new Float32Array(F); for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) { const p = i * ny + j; if (open[p]) continue; let s = 0, c = 0; const out = rim[p] <= 0, m = out ? rim : post, v = out ? 0 : level(i);
    for (const q of [p - ny, p + ny, p - 1, p + 1]) if (open[q]) { s += v + (F[q] - v) * clamp(m[p] / m[q], -3, 0); c++; } G[p] = c ? s / c : out ? rim[p] * turn * 40 : S[at(i, j)]; }

  // the lines of flow: from the top of the middle once around, clockwise. Where it blows faster, the points on them lie further apart (the same as in breeze.py)
  const h = { v: 0, x: 0, y: 0 }, ask = (x, y) => { const a = clamp((x - left) / GX - .5, 0, nx - 1.001), b = clamp((y - TOP) / GY - .5, 0, ny - 1.001), i = a | 0, j = b | 0, u = a - i, w = b - j, p = i * ny + j, k = G[p], l = G[p + 1], m = G[p + ny], o = G[p + ny + 1]; h.x = ((m - k) * (1 - w) + (o - l) * w) / GX; h.y = ((l - k) * (1 - u) + (o - m) * u) / GY; h.v = (k * (1 - u) + m * u) * (1 - w) + (l * (1 - u) + o * u) * w; return h; };
  const parts = B ? 2 : 1, WX = new Float32Array(2 * rows * cols), WY = new Float32Array(2 * rows * cols), long = [0, 0], X = [], Y = [], C = [];
  for (let f = 0; f < parts; f++) for (let r = 0; r < rows; r++) {
    yield;
    const u = r / (rows - 1), want = f ? A + (B - A) * (.05 + .90 * u) : A * (.02 + (share - .02) * u); let y = edge.up(begin), x = begin; { let a = y - 1, b = y + 500; while (ask(x, a).v < want && a < b) a += 1; y = a - 1; for (let i = 0; i < 4; i++) { ask(x, y); y += (want - h.v) / Math.max(h.y, 5); } }
    let c = 0, d = 0, m = 0, x1 = x, y1 = y; const step = 3; X.length = Y.length = C.length = 0;
    do {
      X[m] = x; Y[m] = y; C[m++] = c; ask(x, y); let l = Math.hypot(h.x, h.y) || 1; ask(x + h.y / l * step / 2, y - h.x / l * step / 2); l = Math.hypot(h.x, h.y) || 1; x1 = x + h.y / l * step; y1 = y - h.x / l * step;
      ask(x1, y1); l = Math.max(Math.hypot(h.x, h.y), 4); const k = clamp((want - h.v) / l, -1.5, 1.5); x1 += h.x / l * k; y1 += h.y / l * k; const s = Math.hypot(x1 - x, y1 - y); d += s; c += s / Math.sqrt(Math.max(l, 10)); x = x1; y = y1;
    } while (m < 6000 && !(d > 200 && Math.abs(y - Y[0]) < 12 && X[m - 1] < begin && x >= begin));
    if (m >= 6000) throw Error('a line of flow does not close'); if (r === rows >> 1) long[f] = d;
    { const u = (begin - X[m - 1]) / (x - X[m - 1]); C[m] = C[m - 1] + (c - C[m - 1]) * u; X[m] = X[0]; Y[m] = Y[0]; } const o = (f * rows + r) * cols; for (let i = 0, j = 0; i < cols; i++) { const a = C[m] * i / cols; while (C[j + 1] < a) j++; const u = (a - C[j]) / (C[j + 1] - C[j]); WX[o + i] = X[j] + (X[j + 1] - X[j]) * u; WY[o + i] = Y[j] + (Y[j + 1] - Y[j]) * u; }
  }
  return { F: G, nx, ny, left, top: TOP, gx: GX, gy: GY, WX, WY, long, cols };
}

/** The wind in the upright drawing is worked out turned by a quarter, so that Resources lies on the left there too: x runs down the page, y from its right side to its left. This turns the answer back. wide: how wide the upright drawing is */
export function stand({ F, nx, ny, left, top, gx, gy, WX, WY, long, cols }, wide) {
  const G = new Float32Array(F.length); for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) G[i * nx + j] = F[j * ny + ny - 1 - i];
  return { F: G, nx: ny, ny: nx, left: wide - top - ny * gy, top: left, gx: gy, gy: gx, WX: WY.map(v => wide - v), WY: WX, long, cols };
}

/** The closed bar on phones has no drawing: there the wind turns around a line below the name, y px from the top. It blows to the right above it, through menu button, name and switch, and back below it. (As a file, for circuit) */
export function bar(edge, y, A) {
  const GX = 3, GY = 2, mid = (edge.x0 + edge.x1) / 2, LEFT = edge.x0 - 12, TOP = edge.up(mid) - 12, GW = Math.ceil((edge.x1 - LEFT) / GX) + 3, GH = Math.ceil((edge.low(mid) - TOP) / GY) + 5, E = new Int8Array(GW * GH), half = (edge.x1 - edge.x0) / 2 - 40;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) E[j * GW + i] = clamp(Math.round((Math.hypot(Math.max(Math.abs(LEFT + (i + .5) * GX - mid) - half, 0), TOP + (j + .5) * GY - y) - 2.4) * 8), -127, 127);
  return { GW, GH, LEFT, TOP, GX, GY, E, S: new Float32Array(GW * GH).fill(A), A, B: 0, between: Infinity, beyond: Infinity, begin: mid, size: [edge.x1], share: .82, turn: .25, dense: 3.5 };
}
