/* room.js: the library on /blog/ in 3D

   The page starts with a picture of the hollow tree (index.html, library.css). When this file has everything it needs, the
   hollow with all that stands in it fades in as the real thing, seen from the same spot and in the same light. The bark and
   the forest around it stay a picture: the edge of the live part runs softly into it. Without WebGL 2 all of it stays a picture.

   The view never moves. What one can do:
     books              tip out of the row around their lower front edge; pull further, or click, to open and read
     globe              drag the ball: it turns any way and rolls on; hold the wooden block to move it
     hourglass          click: turns it over (one minute of sand); drag: moves it
     dove, figurine     click: turns them a bit further round (the mouse wheel does it too); drag: moves them */

const V = new URL(import.meta.url).search;                   // raising ?v= in index.html is enough, it is passed on
const { start, loadBin, add, sub, mul, dot, cross, len, norm, clamp, mix, smooth, qAxis, qMul, qNorm, place, mul4, apply, unapply } = await import('./gl.js' + V);
const { VERTEX, FRAGMENT, SHADOW_VERTEX, SHADOW_FRAGMENT, SCREEN, POST, GLASS, bulb } = await import('./shaders.js' + V);

const html = document.documentElement, scene = document.getElementById('scene'), library = scene.parentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isLight = () => html.dataset.theme === 'light';
const threeShelves = matchMedia('(max-aspect-ratio: 1/1)'), narrow = matchMedia('(max-aspect-ratio: 5/8)');       // the same rules as in library.css and index.html, or else the shelves would jump
const layoutNow = () => threeShelves.matches ? 'tall' : 'wide';
const rad = a => a * Math.PI / 180;

/* ── THE HOLLOW IN NUMBERS (metres; places, light and sizes come along in wide.bin and tall.bin, see library_source/room3d) ── */
const ROOM0 = [-30, -30, -30], ROOM1 = [30, .295, 30];         // where reflections end: at the back of the hollow, and far away in front
const FAR = 2.25, EYE = [0, -FAR, .075];                      // where one stands
/* wood of the globe's block and of the hourglass: tint | gamma, colour, roughness from, to | varnish, relief, size */
const STAND = { uTint: [.42, .265, .175], uWood: [1.4, 1.05, .22, .40], uWood2: [.45, .30, 1.6, 0] };
const FRAME = { uTint: [.40, .225, .14], uWood: [1.4, 1.05, .18, .34], uWood2: [.55, .30, 3, 0] };
const hex = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const DATES = [...scene.querySelectorAll('.book-date')], letters = el => { const s = getComputedStyle(el); return { font: px => `${s.fontWeight} ${px}px ${s.fontFamily}`, gap: parseFloat(s.letterSpacing) / parseFloat(s.fontSize) || 0 }; };       // as in library.css

let clearAway = null;                                       // takes the room away again: the picture is back
async function open() {
  const canvas = document.createElement('canvas'); canvas.className = 'room'; canvas.setAttribute('aria-hidden', 'true');
  const G = 'DecompressionStream' in window && start(canvas); if (!G) throw new Error('this browser has no WebGL 2');
  const gl = G.gl, lay = layoutNow();
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) throw new Error('graphics too small');
  let books = [], gone = false; const off = new AbortController(), on = (el, type, f, o) => el.addEventListener(type, f, { signal: off.signal, ...o });
  const leave = () => {
    if (gone) return; gone = true; off.abort(); library.classList.remove('live'); library.style.cursor = ''; library.classList.remove('lit'); canvas.remove(); scene.querySelectorAll('.thing').forEach(b => b.remove());
    books.forEach(b => { b.el.removeAttribute('style'); b.el.classList.remove('under', 'open'); }); gl.getExtension('WEBGL_lose_context')?.loseContext();
  }; clearAway = leave;

  /* ── SIZE ── only the hollow is drawn. Where it is comes from the picture under it */
  let W = 0, H = 0, unit = 1, ox = 0, oy = 0, atX = 0, atY = 0, R = null, quality = 1, L = null;      // size of the canvas, pixels per metre, the point straight ahead of the eye on it, its place in .scene
  const screenRatio = () => Math.min(devicePixelRatio || 1, 3);
  function measure() {                                         // returns how much finer than the page it is drawn: at least 1.5 times, for soft edges
    const b = library.getBoundingClientRect(), a = scene.getBoundingClientRect(), p = [...scene.querySelectorAll('.shot')].map(e => e.getBoundingClientRect()).find(r => r.width > 1) || b, F = L.frames[lay === 'wide' ? 'wide' : narrow.matches ? 'phone' : 'tablet'], [cx, cz, w, h] = L.picture; unit = p.width / F[2];
    const X = x => p.left - b.left + (x - F[0] + F[2] / 2) * unit, Y = z => p.top - b.top + (F[1] + F[3] / 2 - z) * unit, x0 = Math.max(0, Math.floor(X(cx - w / 2))), y0 = Math.max(0, Math.floor(Y(cz + h / 2))), x1 = Math.min(b.width, Math.ceil(X(cx + w / 2))), y1 = Math.min(b.height, Math.ceil(Y(cz - h / 2)));
    W = Math.max(1, x1 - x0); H = Math.max(1, y1 - y0); ox = X(EYE[0]) - x0; oy = Y(EYE[2]) - y0; atX = x0 + b.left - a.left; atY = y0 + b.top - a.top; shift = [x0, y0];
    Object.assign(canvas.style, { left: atX + 'px', top: atY + 'px', width: W + 'px', height: H + 'px' });
    return Math.min(Math.max(screenRatio(), 1.5), Math.sqrt(5.2e6 / (W * H)));
  }
  let shift = [0, 0];                                           // the corner of the canvas in the window

  /* ── LOADING ── what the present theme needs comes first, the other theme later */
  const P = {}; for (const k of ['wood', 'loose', 'book', 'paint', 'globe', 'sand', 'glass']) P[k] = G.program(VERTEX, FRAGMENT(k));
  P.shadow = G.program(SHADOW_VERTEX, SHADOW_FRAGMENT); for (const k in POST) P['_' + k] = G.program(SCREEN, POST[k]);
  const compiled = G.ready().then(() => G.useCopier(P._copy)), binL = loadBin(lay).then(b => { L = b.meta; return b; });
  const black = G.plain(0, 0, 0), tex = {};
  const need = (k, p) => p.then(t => { if (tex[k] && tex[k] !== t) gl.deleteTexture(tex[k]); tex[k] = t; });
  let woodSize = 0;                                             // the woodwork comes in two sizes
  const woodFor = L => { measure(); const px = screenRatio() * unit * L.picture[2], [a, b] = L.stills; return px > a * 1.1 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= b ? b : a; };
  const woodwork = names => binL.then(({ meta }) => { woodSize = woodSize || woodFor(meta); return Promise.all(names.map(n => need('wood_' + n, G.picture(`wood-${lay}-${n}-${woodSize}`)))); });
  const WOOD = { day: ['day', 'sun'], night: ['night', 'moon', 'paint'] };
  const themed = {
    day: () => Promise.all([woodwork(WOOD.day), need('lm_day', G.picture(`light-${lay}-day`)), need('env_day', G.mirror(`mirror-${lay}-day`)), need('leaves_day', G.picture('leaves-day'))]),
    night: () => Promise.all([woodwork(WOOD.night), need('faces', G.picture(`faces-${lay}`)), need('lm_night', G.picture(`light-${lay}-night`)), need('env_night', G.mirror(`mirror-${lay}-night`)), need('leaves_night', G.picture('leaves-night')), need('lamps', binL.then(b => G.layers(`glow-${lay}`, b.meta.glow.length, 1024))), need('spineGlow', G.picture('spines-glow')), need('figGlow', G.picture('figurine-glow')), need('doveGlow', G.picture('dove-glow'))]),
  };
  const first = isLight() ? 'day' : 'night', loaded = {};
  const [bin, small, fig, dov] = await Promise.all([binL, loadBin('small'), loadBin('figurine'), loadBin('dove'), compiled.then(() => Promise.all([
    themed[first]().then(() => { loaded[first] = true; }), need('share', G.picture(`share-${lay}`)),
    need('walnut', G.picture('walnut', { repeat: true })), need('spines', G.picture('spines')), need('foil', G.picture('spines-foil')), need('leather', G.stack('leather', 3, { repeat: true })), need('cloth', G.stack('cloth', 3, { repeat: true })),
    need('earth', G.picture('earth')), need('lit', G.stack('earth-lamp', 2)), need('fig', G.picture('figurine-paint')), need('figRelief', G.stack('figurine-relief', 3)), need('figLight', G.stack('figurine-light', 8)), need('dove', G.picture('dove-paint')), need('doveRelief', G.stack('dove-relief', 3)), need('doveLight', G.stack('dove-light', 8))])),
    ...[...new Set(DATES.map(el => letters(el).font(20)))].map(f => document.fonts.load(f).catch(() => 0))]);
  if (gone) return;
  const hw = L.W / 2, floors = L.floors, cells = floors.length;
  tex.film = G.volume(32, 32, 32, small.a.film);
  const vol = k => { const [nx, ny, nz, nf] = L.probe.n; return G.volume(nx, ny, nz * nf * 6, bin.a[k], true); }; tex.probe_day = vol('probe_day'); tex.probe_night = vol('probe_night'); const now_ = () => night ? 'night' : 'day', SUNS = { day: L.sun, night: L.moon };

  /* ── SHAPES ── */
  const M = { wood: G.fromBin(bin, 'wood', [null, null, 0]), frame: G.fromBin(small, 'hourglass', [0]), stand: G.fromBin(small, 'stand', [0]), disc: G.fromBin(small, 'disc', [0]), feet: G.fromBin(small, 'feet', [0]), fig: G.fromBin(fig, 'figurine', [0], 4), dove: G.fromBin(dov, 'dove', [0], 4) };
  for (const k of new Set(Object.values(L.books).map(b => b.shape))) M[k] = G.fromBin(bin, 'book_' + k, [0, 1, 2], 1);
  function spun(points, seg) {                                 // turned on a lathe: [[radius, z] ...]
    const p = [], n = [], I = [], m = points.length;
    for (let j = 0; j <= seg; j++) for (let i = 0; i < m; i++) {
      const a = j / seg * 2 * Math.PI, [r, z] = points[i], A = points[Math.max(0, i - 1)], B = points[Math.min(m - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nr = (B[1] - A[1]) / l, nz = -(B[0] - A[0]) / l;
      p.push(r * Math.cos(a), r * Math.sin(a), z); n.push(nr * Math.cos(a), nr * Math.sin(a), nz);
      if (i < m - 1 && j < seg) { const q = j * m + i; I.push(q, q + m, q + m + 1, q, q + m + 1, q + 1); }
    }
    return G.mesh([{ data: new Float32Array(p), n: 3 }, { data: new Float32Array(n), n: 3 }], I);
  }
  const hb = GLASS.half, us = [...Array(41)].map((_, i) => i / 40), shell = o => [[1e-5, -hb], ...us.slice().reverse().map(u => [Math.max(.0006, bulb(u) - o), -u * hb]), ...us.slice(1).map(u => [Math.max(.0006, bulb(u) - o), u * hb]), [1e-5, hb]];
  const BALL = .114, BALLZ = .038 + .006 + .031 + BALL;         // the globe and the height of its middle
  M.ball = spun([...Array(45)].map((_, i) => { const a = (i / 44 - .5) * Math.PI; return [Math.max(1e-6, BALL * Math.cos(a)), BALL * Math.sin(a)]; }), 88);
  M.glass = spun(shell(0), 56); M.inner = spun(shell(GLASS.thick + .0002), 56); M.stream = spun([[.00075, 0], [.00065, .5], [.0008, 1]], 10);

  /* ── THE BOOKS ── */
  const letterSum = t => [...t].reduce((a, c) => a + c.charCodeAt(0), 0);       // where leather and cloth begin, as in books.py
  const { spines: ORDER, rows: SHEETS } = small.meta;          // six spines side by side on one picture; how many rows there are in colour, and of gold
  books = ORDER.map((id, i) => {
    const b = L.books[id], [w, h, d, , kind, cover] = b.spec, col = i % 6, row = i / 6 | 0, s = 1 / L.lm[0], cell = n => [(col * 336 + 4) / 2016, (row * 1100 + 4) / 1100 / n, 328 / 2016, 1092 / 1100 / n];
    return { id, el: document.getElementById(id), w, h, d, pos: b.pos, date: b.date, tilt: 0, v: 0, want: 0, mesh: M[b.shape],
      u: { uBook: [{ leather: 0, cloth: 1, paper: 2 }[kind], (id.charCodeAt(2) - 48) + (id[0] === 'l' ? 9 : 0), 0, .028], uCell: cell(SHEETS[0]), uCellFoil: cell(SHEETS[1]),
        uLMat: [b.lm[0] * s, b.lm[1] * s, s, s], uBase: hex(cover), uSkinAt: [letterSum(id) % 7 * .137, letterSum(id) % 5 * .211], uDateCol: hex(kind === 'paper' ? '#ffffff' : '#fbf0dc'), uGold: kind === 'leather' ? [.90, .54, .15] : [.92, .66, .29] } };
  }).filter(b => b.el);
  /* the dates are ordinary text on the page (index.html); here they are painted on the spines */
  {
    const c = document.createElement('canvas'), k = 6, cw = 512, ch = Math.round(20.2 * k); c.width = cw * 4; c.height = ch * Math.ceil(books.length / 4); const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center';
    books.forEach((b, i) => {
      const [y, size, mid] = b.date, X = (i % 4) * cw, Y = (i / 4 | 0) * ch, el = b.el.querySelector('.book-date'), type = letters(el);       // mm from the head, letter size, middle
      const lines = [...el.childNodes].reduce((a, n) => { if (n.nodeName === 'WBR') a.push(''); else a[a.length - 1] += n.textContent; return a; }, ['']).map(t => t.trim());
      x.save(); x.beginPath(); x.rect(X, Y, cw, ch); x.clip(); x.font = type.font(size * k); if ('letterSpacing' in x) x.letterSpacing = type.gap * size * k + 'px';
      lines.forEach((t, j) => x.fillText(t, X + mid * k, Y + (12 + j * size) * k)); x.restore();
      b.u.uDate = [X / c.width, Y / c.height, b.w * 1000 * k / c.width, ch / c.height]; b.u.uDateBox = [(y - 12) / (b.h * 1000), (y + 8.2) / (b.h * 1000), b.h * 1000 / 20.2, b.w * 500 - 3.2];
    });
    tex.dates = G.fromCanvas(c);
  }
  const bookMatrix = b => place(b.pos, qAxis([1, 0, 0], b.tilt));      // around the lower front edge

  /* ── THE FOUR OBJECTS ── */
  const HG = lay === 'tall' ? 1.04 : 1.10, HH = .205, DOVE = rad(16), SLICES = 8;
  /** size of an object after a turn, and its outline in 8 slices from bottom to top: x from, x to, z from, z to, half depth, how full. For the soft shade behind it and for picking it up */
  function outline(points, turn) {
    const c = Math.cos(turn), s = Math.sin(turn), n = points.length / 3, lo = [9, 9, 9], hi = [-9, -9, -9], step = Math.max(1, Math.floor(n / 9000));
    const q = new Float32Array(Math.ceil(n / step) * 3); let m = 0;
    for (let i = 0; i < n; i += step) { const x = points[i * 3], y = points[i * 3 + 1]; q[m] = x * c - y * s; q[m + 1] = x * s + y * c; q[m + 2] = points[i * 3 + 2]; for (let k = 0; k < 3; k++) { if (q[m + k] < lo[k]) lo[k] = q[m + k]; if (q[m + k] > hi[k]) hi[k] = q[m + k]; } m += 3; }
    const ROWS = SLICES * 8, COLS = 128, hit = new Uint8Array(ROWS * COLS), near = new Float32Array(ROWS).fill(9), deep = new Float32Array(ROWS).fill(-9), wide = hi[0] - lo[0], tall = hi[2] - lo[2], cards = [];
    for (let i = 0; i < m; i += 3) { const r = clamp(Math.floor((q[i + 2] - lo[2]) / tall * ROWS), 0, ROWS - 1); hit[r * COLS + clamp(Math.floor((q[i] - lo[0]) / wide * COLS), 0, COLS - 1)] = 1; near[r] = Math.min(near[r], q[i + 1]); deep[r] = Math.max(deep[r], q[i + 1]); }
    for (let s = 0; s < SLICES; s++) {
      let n = 0, a = 0, b = 0, d = 0, full = 0, all = 0;
      for (let r = s * 8; r < s * 8 + 8; r++) { let first = -1, last = -1; for (let c = 0; c < COLS; c++) if (hit[r * COLS + c]) { if (first < 0) first = c; else if (c - last <= 7) full += c - last - 1; last = c; full++; } if (first < 0) continue; n++; a += first; b += last + 1; d += (deep[r] - near[r]) / 2; all += last + 1 - first; }
      cards.push([lo[0] + a / (n || 1) / COLS * wide, lo[0] + b / (n || 1) / COLS * wide, lo[2] + s / SLICES * tall, lo[2] + (s + 1) / SLICES * tall, .75 * d / (n || 1), all ? full / all * n / 8 : 0]);
    }
    return { lo, hi, cards };
  }
  const GLOBE = { lo: [-.116, -.116, 0], hi: [.116, .116, BALLZ + BALL], cards: [[-.105, .105, .004, .044, .09, 1], ...Array(7).fill([0, 0, 0, 0, 0, 0])] };        // only its block; the ball is a ball
  const SANDGLASS = (() => { const r = .0545 * HG, z = HH * HG, e = .017 * HG, c = [[-r, r, 0, e, r * .75, 1], [-r, r, z - e, z, r * .75, 1]]; for (let i = 0; i < 6; i++) c.push([-r * .6, r * .6, e + i * (z - 2 * e) / 6, e + (i + 1) * (z - 2 * e) / 6, .02, .75]); return { lo: [-r, -r, 0], hi: [r, r, z], cards: c }; })();
  const POINTS = { dove: dov.a['dove.p'], figurine: fig.a['figurine.p'] }, HOME = { dove: DOVE, figurine: 0 };
  const things = {}, order = ['globe', 'figurine', 'hourglass', 'dove'];
  const memory = (() => { try { return JSON.parse(sessionStorage.getItem('library-things')) || {}; } catch (e) { return {}; } })()[lay] || {};
  const depth = t => clamp(t.y0, -.012 - t.lo[1], L.D - .006 - t.hi[1]);            // how deep it stands: not through the back, not over the edge
  order.forEach((name, id) => {
    const [x, y, s] = L.objects[name], m = memory[name] || [x - hw, s], t = things[name] = { name, id, y0: y, shelf: m[1], x: m[0], v: [0, 0, 0], to: null, held: false, used: false, turn: 0, turnTo: 0, spin: 0 };
    if (POINTS[name]) { t.turn = t.turnTo = m[2] ?? HOME[name]; Object.assign(t, outline(POINTS[name], t.turn)); } else Object.assign(t, name === 'globe' ? GLOBE : SANDGLASS);
    t.p = [t.x, depth(t), floors[t.shelf]];
  });
  const globe = things.globe, glass = things.hourglass;
  globe.q = memory.ball || qAxis([0, 0, 1], rad(-66)); globe.w = [0, 0, 0];

  /* what is in the way on each shelf: rows of books with their brass ends */
  const rows = [];
  {
    const ends = L.bookends.map(([x, z, side]) => [Math.min(x, x + side * .003), Math.max(x, x + side * .003), z]);
    const parts = books.map(b => [b.pos[0] - b.w / 2, b.pos[0] + b.w / 2, b.pos[2], b.h]).concat(ends).sort((a, b) => Math.abs(a[2] - b[2]) < .01 ? a[0] - b[0] : b[2] - a[2]);
    for (const [a, b, z, h = 0] of parts) { const r = rows[rows.length - 1]; if (r && Math.abs(r.z - z) < .01 && a - r.b < .03) { r.b = Math.max(r.b, b); r.h = Math.max(r.h, h); } else rows.push({ a, b, z, h, shelf: floors.findIndex(f => Math.abs(f - z) < .01) }); }
    for (const r of rows) { if (r.a + hw < .03) r.a = -hw; if (hw - r.b < .03) r.b = hw; }
  }
  const gapsFor = (t, shelf, shape = t) => {                   // places where the middle of t may stand
    const block = rows.filter(r => r.shelf === shelf).map(r => [r.a, r.b]);
    for (const o of Object.values(things)) if (o !== t && o.shelf === shelf) block.push([o.x + o.lo[0], o.x + o.hi[0]]);
    block.push([-9, -hw + .004], [hw - .004, 9]); block.sort((a, b) => a[0] - b[0]);
    const out = []; let end = block[0][1];
    for (const [a, b] of block.slice(1)) { if (a - end > shape.hi[0] - shape.lo[0] + .006) out.push([end + .003 - shape.lo[0], a - .003 - shape.hi[0]]); end = Math.max(end, b); }
    return out;
  };
  const nearest = (t, x, shelf, shape = t, only = false) => {
    let best = null;
    for (let s = only ? shelf : 0; s < (only ? shelf + 1 : cells); s++) for (const [a, b] of gapsFor(t, s, shape)) { const q = clamp(x, a, b), cost = Math.abs(q - x) + Math.abs(s - shelf) * 2; if (!best || cost < best.cost) best = { x: q, shelf: s, cost }; }
    return best;
  };
  const FRONT = -.155;                                         // things travel in front of the shelves
  const goTo = (t, x, shelf) => { t.x = x; t.shelf = shelf; t.to = { x, y: depth(t), z: floors[shelf], shelf }; };
  function travel(t, dt) {
    if (t.turn !== t.turnTo) {
      const w = calm ? 40 : 9, d = t.turnTo - t.turn; t.spin += (w * w * d - 2 * w * t.spin) * dt; t.turn += t.spin * dt;
      if (Math.abs(d) < 5e-4 && Math.abs(t.spin) < 5e-3) { t.turnTo = t.turn = t.turnTo % (2 * Math.PI); t.spin = 0; remember(); }
      if (!t.to) return true;
    }
    const g = t.to; if (!g) return false;
    const inside = t.p[1] > -.06, same = Math.abs(t.p[2] - floors[g.shelf]) < .03 && g.y > -.05, lo = Math.min(t.p[0], g.x), hi = Math.max(t.p[0], g.x);
    const blocked = !same || rows.some(r => r.shelf === g.shelf && r.a < hi + t.hi[0] - .004 && r.b > lo + t.lo[0] + .004) || Object.values(things).some(o => o !== t && o.shelf === g.shelf && o.p[1] > -.06 && o.p[0] + o.lo[0] < hi + t.hi[0] - .004 && o.p[0] + o.hi[0] > lo + t.lo[0] + .004);
    const near = Math.abs(t.p[0] - g.x) < .012 && Math.abs(t.p[2] - g.z) < .016;
    let to; if (g.y < -.05) to = inside && Math.abs(t.p[2] - g.z) > .02 ? [t.p[0], FRONT, t.p[2]] : [g.x, FRONT, g.z];
    else if (blocked && inside && !near) to = [t.p[0], FRONT, t.p[2]];
    else if (!inside && !near) to = [g.x, FRONT, g.z];
    else to = [g.x, g.y, g.z];
    const w = t.held ? 26 : 13; let busy = false;
    for (let k = 0; k < 3; k++) { const d = to[k] - t.p[k]; t.v[k] += (w * w * d - 2 * w * t.v[k]) * dt; t.p[k] += t.v[k] * dt; if (Math.abs(d) > 2e-4 || Math.abs(t.v[k]) > 2e-3) busy = true; }
    if (!busy && !t.held && Math.abs(t.p[1] - g.y) < 1e-3) { t.p = [g.x, g.y, g.z]; t.v = [0, 0, 0]; t.to = null; }
    return true;
  }
  const settle = t => { const n = nearest(t, t.held ? t.wish : t.x, t.held ? t.shelfWish : t.shelf) || { x: t.x, shelf: t.shelf }; t.held = false; goTo(t, n.x, n.shelf); remember(); wake(); };
  /* turns the dove or the figurine; if it does not fit between its neighbours that way, a bit further */
  function turnBy(t, a, fine) {
    for (let i = 1; i <= (fine ? 1 : 8); i++) {
      const want = t.turnTo + a * i, shape = outline(POINTS[t.name], want), n = nearest(t, t.x, t.shelf, shape, true); if (!n || (!fine && n.cost > .09)) continue;
      t.turnTo = want; Object.assign(t, shape); if (!t.held) goTo(t, n.x, t.shelf); break;
    }
    t.used = true; wake();
  }
  const remember = () => { try { const all = JSON.parse(sessionStorage.getItem('library-things')) || {}; all[lay] = { ball: globe.q }; for (const t of Object.values(things)) all[lay][t.name] = [t.x, t.shelf, t.turnTo]; sessionStorage.setItem('library-things', JSON.stringify(all)); } catch (e) { /* private window: nothing is kept */ } };

  /* ── SAND ── the volume of a bulb is known by a cloud of points; the level is wherever the right share of them lies below it */
  const N = 3000, cloud = new Float32Array(N * 3), keys = new Float32Array(N);
  { let i = 0, s = 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; while (i < N) { const x = (rnd() * 2 - 1) * .0305, y = (rnd() * 2 - 1) * .0305, z = rnd() * hb * .985; if (Math.hypot(x, y) < bulb(z / hb) - GLASS.thick) { cloud[i * 3] = x; cloud[i * 3 + 1] = y; cloud[i * 3 + 2] = z; i++; } } }
  const share = f => { let n = 0; for (let i = 0; i < N; i++) if (f(Math.hypot(cloud[i * 3], cloud[i * 3 + 1]), cloud[i * 3 + 2])) n++; return n / N; };
  /* as in the still picture: the upper bulb filled up to .60, below a heap from .76 at the glass to .42 in the middle. All of it together runs for one minute */
  const HEAP = .95, HIGH = share((r, z) => z < hb * .60), LOW = share((r, z) => z > hb * .42 + r * 1.03), FULL = HIGH + LOW, MINUTE = 60;
  const sand = { up: HIGH / FULL, down: LOW / FULL, angle: 0, turnTo: 0, spin: 0, g: [0, 0, 1], since: 0, level: [0, 0, 0, 0], flowing: false, time: 0, tail: 0, full: FULL };        // up: share in the bulb that started on top
  function level(side, part, k) {
    const [gx, gy, gz] = sand.g; if (part <= .0004) return -1;
    for (let i = 0; i < N; i++) { const x = cloud[i * 3], y = cloud[i * 3 + 1], z = cloud[i * 3 + 2] * side, r = Math.hypot(x, y); keys[i] = x * gx + y * gy + z * gz + (k > 0 ? k * Math.sqrt(r * r + 9e-6) : k * Math.min(r, .017)); }
    keys.sort(); const f = part * FULL * N, i = clamp(Math.floor(f), 0, N - 2); return mix(keys[i], keys[i + 1], f - i);
  }
  function flow(dt) {
    let busy = false; const all = dt, steps = clamp(Math.ceil(dt / .012), 1, 12); dt = Math.min(dt, .14) / steps;
    for (let i = 0; i < steps; i++) {
      if (sand.angle !== sand.turnTo) {                        // being turned over
        const d = sand.turnTo - sand.angle, w = calm ? 40 : 6.6; sand.spin += (w * w * d - 2 * w * .92 * sand.spin) * dt; sand.angle += sand.spin * dt; busy = true;
        if (Math.abs(d) < .0006 && Math.abs(sand.spin) < .01) { sand.angle = sand.turnTo % (2 * Math.PI); sand.turnTo = sand.angle; sand.spin = 0; }
      }
      const real = [-Math.sin(sand.angle), 0, Math.cos(sand.angle)], a = 1 - Math.exp(-dt * 11); sand.g = norm(add(mul(sand.g, 1 - a), mul(real, a)));
      if (Math.hypot(...sub(sand.g, real)) > .002) busy = true; else sand.g = real;
    }
    const tip = Math.abs(sand.g[2]), upper = sand.g[2] > 0 ? 'up' : 'down', lower = upper === 'up' ? 'down' : 'up', open = smooth(.72, .97, tip);
    const f = Math.min(sand[upper], all / MINUTE * open); sand.flowing = f > 0 || (sand.flowing && !all); sand[upper] -= f; sand[lower] += f; if (sand[upper] < 1e-5) { sand[lower] = 1; sand[upper] = 0; }
    sand.since = open > .5 ? sand.since + all : 0; sand.tail = sand.flowing ? 1 : Math.max(0, sand.tail - all * 6); if (sand.flowing) sand.time += all;
    return busy ? 2 : sand.flowing || sand.tail > 0 ? 1 : 0;
  }
  function levels() {                                          // a hollow in the upper bulb, a heap in the lower one; level while it is being turned
    const s = sand.g[2] > 0, open = smooth(.72, .97, Math.abs(sand.g[2])), hollow = -.62 * smooth(0, 6, sand.since) * open, heap = HEAP * open, kUp = s ? hollow : heap, kDn = s ? heap : hollow;
    sand.level = [level(1, sand.up, kUp), kUp, level(-1, sand.down, kDn), kDn];
  }
  flow(0); levels();
  const turnOver = () => { sand.turnTo += Math.PI; glass.used = true; tell(null); wake(); };

  /* ── THE EYE ── stays where the camera of the still pictures stood, looking straight ahead */
  let view = null;
  function look() {
    const n = .06, far = 9, F = FAR * unit;
    const V4 = new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, -EYE[0], -EYE[2], EYE[1], 1]);
    const PR = new Float32Array([2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, 1 - 2 * ox / W, 2 * oy / H - 1, -(far + n) / (far - n), -1, 0, 0, -2 * far * n / (far - n), 0]);
    view = { F, vp: mul4(PR, V4) };
  }
  const project = p => { const w = p[1] - EYE[1], k = view.F / w; return [ox + (p[0] - EYE[0]) * k, oy - (p[2] - EYE[2]) * k, w]; };
  const ray = (px, py) => norm([px - ox, view.F, oy - py]);
  const onPlane = (d, y) => add(EYE, mul(d, (y - EYE[1]) / d[1]));
  const boxOf = (m, lo, hi) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < 8; i++) { const q = project(apply(m, [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]])); a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return { left: a, top: b, right: c, bottom: d, width: c - a, height: d - b }; };

  /* ── DRAWING ── */
  const sunView = q => {                                       // the shelves as seen from the sun or the moon
    const f = q.dir, r = norm(cross(f, [0, 0, 1])), u = cross(r, f), lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < 8; i++) { const p = [(i & 1 ? 1 : -1) * (hw + .16), i & 2 ? .30 : -.20, (i & 4 ? 1 : -1) * (L.top + .13)], q = [dot(p, r), dot(p, u), dot(p, f)]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } }
    lo[2] -= .4; const s = [0, 1, 2].map(k => 2 / (hi[k] - lo[k])), c = [0, 1, 2].map(k => -(hi[k] + lo[k]) / (hi[k] - lo[k]));
    return { m: new Float32Array([r[0] * s[0], u[0] * s[1], f[0] * s[2], 0, r[1] * s[0], u[1] * s[1], f[1] * s[2], 0, r[2] * s[0], u[2] * s[1], f[2] * s[2], 0, c[0], c[1], c[2], 1]), soft: [Math.max(.0011, q.soft * .17) * s[0] / 2, Math.max(.0011, q.soft * .17) * s[1] / 2] };
  };
  const SUNVP = { day: sunView(L.sun), night: sunView(L.moon) }, SUN = L.sun.dir;       // (the shadows in folds and feathers are only needed by day)
  const shadow = G.shadowMap(2048), shadowGlow = G.shadowMap(2048), shadowWood = G.shadowMap(2048); let glowT = null, night = first === 'day' ? 0 : 1;
  const STILL4 = [0, 0, 0, 1], I4 = place([0, 0, 0], STILL4);
  /* folds and feathers are a millimetre high, too little for the shadow map of all shelves. So figurine and dove have a small one of their own, just around them. It changes only when they are turned */
  const close = Object.fromEntries(Object.entries(POINTS).map(([name, q]) => {
    let r = 0, h = things[name].hi[2] / 2; for (let i = 0; i < q.length; i += 3) r = Math.max(r, q[i] ** 2 + q[i + 1] ** 2 + (q[i + 2] - h) ** 2); r = Math.sqrt(r) + .002;
    const n = name === 'dove' ? 1024 : 1536; return [name, { r, h, map: G.shadowMap(n, false), soft: .0005 / (2 * r), turn: null }];
  }));
  const closeUp = (c, p) => { const f = SUN, x = norm(cross(f, [0, 0, 1])), y = cross(x, f), m = [p[0], p[1], p[2] + c.h], a = [x, y, f].map(v => mul(v, 1 / c.r)); return new Float32Array([a[0][0], a[1][0], a[2][0], 0, a[0][1], a[1][1], a[2][1], 0, a[0][2], a[1][2], a[2][2], 0, -dot(a[0], m), -dot(a[1], m), -dot(a[2], m), 1]); };
  const lift = () => Math.abs(Math.sin(sand.angle)) * .020 * HG;                                       // it is picked up a little while it turns
  function matrices() {
    const g = globe.p, h = glass.p, X = {}, up = [0, 0, 1];
    X.stand = place(g, STILL4); X.ball = place([g[0], g[1], g[2] + BALLZ], globe.q);
    X.fig = place(things.figurine.p, qAxis(up, things.figurine.turn)); X.dove = place(things.dove.p, qAxis(up, things.dove.turn));
    X.glass = place([h[0], h[1], h[2] + HH * HG / 2 + lift()], qAxis([0, 1, 0], sand.angle), HG); X.frame = mul4(X.glass, place([0, 0, -HH / 2], STILL4)); return X;
  }
  /* the lamps inside the objects, as in scene.py: place, size, watts, colour, and how bright the glowing surface itself is */
  const WATTS = { globe: [2.688], figurine: [.6075, .6075], dove: [.581, .475], hourglass: [.207, .145] }, POWER = 1 / (4 * Math.PI * Math.PI), AMBER = [1, .60, .29], back = (a, t) => [a[0] * Math.cos(t) + a[1] * Math.sin(t), a[1] * Math.cos(t) - a[0] * Math.sin(t), a[2]];
  const inDove = [back([-.012, 0, .095], DOVE), back([.045, 0, .125], DOVE)];
  function lampsNow(X) {
    const p = [], c = [], g = [], put = (at, r, watts, col, id, see) => { p.push(at[0], at[1], at[2], r); c.push(col[0] * watts * POWER, col[1] * watts * POWER, col[2] * watts * POWER, id); g.push(see[0] * r * r, see[1] * r * r, see[2] * r * r, watts); };
    const { globe: [gl0], figurine: f, dove: d, hourglass: h } = WATTS; put(apply(X.ball, [0, 0, 0]), BALL, gl0, [1, .62, .30], 0, [.95, .62, .34]);
    put(apply(X.fig, [-.021, .014, .17]), .05, f[0], AMBER, 1, [.30, .16, .07]); put(apply(X.fig, [.022, -.016, .08]), .05, f[1], AMBER, 1, [.30, .16, .07]);
    put(apply(X.dove, inDove[0]), .05, d[0], AMBER, 3, [.62, .38, .18]); put(apply(X.dove, inDove[1]), .05, d[1], AMBER, 3, [.40, .22, .10]);
    const a = Math.min(1.25, sand.up * FULL / HIGH), b = Math.min(1.8, sand.down * FULL / LOW);
    put(apply(X.glass, [0, 0, hb * (.10 + .28 * a)]), .016, h[0] * a + 1e-4, [1, .55, .20], 2, [2.0, 1.0, .32]); put(apply(X.glass, [0, 0, -hb * (.90 - .18 * b)]), .015, h[1] * b + 1e-4, [1, .55, .20], 2, [2.0, 1.0, .32]);
    return { p, c, g };
  }
  /* How the light of the forest falls into every fold was worked out for nine positions of figurine and dove; in between a wave through all nine is as good as exact.
     The open side is also seen from another angle when they stand elsewhere: bearing() is where most of the light comes from */
  const TURNS = { figurine: fig.meta.turns, dove: dov.meta.turns };
  const skyAt = d => { const u = Math.max(d[2], 0), q = u * u, S = L.sky.map(c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2]); return Math.max(S[0] + S[1] * q + S[2] * q * q + d[0] * u * (S[3] + S[4] * q), 0); };
  function bearing([x0, x1, z0, z1]) {                          // of an opening in slopes
    let a = 0, b = 0; for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { const m = mix(Math.atan(x0), Math.atan(x1), (i + .5) / 9), c = Math.cos(m), t = [z0 * c, z1 * c].map(v => v / Math.hypot(1, v)), z = mix(t[0], t[1], (j + .5) / 6), q = Math.sqrt(1 - z * z), d = [Math.sin(m) * q, -c * q, z], w = skyAt(d) * (t[1] - t[0]); a += d[0] * w; b += d[1] * w; } return Math.atan2(b, a);
  }
  const openFrom = p => { const c = cellAt(p[2]), r = Math.max(p[1] - L.edge.rim, .02), s = Math.max(p[1] - L.edge.shelf, .02); return [(-L.edge.x - p[0]) / r, (L.edge.x - p[0]) / r, Math.max((L.edge.low - p[2]) / r, c < cells - 1 ? (floors[c] - p[2]) / s : -99), Math.min((L.edge.top - p[2]) / r, c > 0 ? (floors[c] + L.H - p[2]) / s : 99)]; };
  function turnedTo(name) {
    const t = things[name], { shares, lo, ext, home: [x0, x1, z0, z1, y, up] } = TURNS[name], n = shares[0].length, turn = t.turn + bearing([x0 / -y, x1 / -y, (z0 - up) / -y, (z1 - up) / -y]) - bearing(openFrom([t.p[0], t.p[1], t.p[2] + up]));
    const wave = shares[0].map((_, j) => { let s = 1; for (let m = 1; m <= n >> 1; m++) s += 2 * Math.cos(m * (turn - 2 * Math.PI * j / n)); return s / n; }), k = shares.map(r => r.reduce((s, x, j) => s + x * wave[j], 0));
    return { uTurnA: k.slice(0, 4).map(x => x * ext), uTurnB: [...k.slice(4, 7).map(x => x * ext), 0], uTurn: [k.reduce((s, x, i) => s + x * lo[i], 0), y, 0], uHome: [x0, z0, x1, z1], uFrom: t.p };
  }
  /* the figurine stands on the hems of two dresses: middle and radius of each (the radii are in shaders.js too: under) */
  const HEMS = [[-.0229, .0135, .0330], [.0227, -.0168, .0305]], hems = () => { const c = Math.cos(things.figurine.turn), s = Math.sin(things.figurine.turn); return HEMS.map(([x, y, r]) => [x * c - y * s, x * s + y * c, r]); };
  const feetNow = () => { const g = globe.p, f = things.figurine.p, h = glass.p, d = things.dove.p; return [g[0], g[1], g[2] + .006, .086, f[0], f[1], f[2], -Math.max(...hems().map(([, y, r]) => r - y)), h[0], h[1], h[2] + lift(), -.0545 * HG, d[0], d[1], d[2], -.033]; };
  const cardsNow = () => {
    const c = [], q = [], b = [], y = [];
    for (const n of order) { const t = things[n], up = n === 'hourglass' ? lift() : 0; for (const k of t.cards) { c.push(k[0] + t.p[0], k[1] + t.p[0], k[2] + t.p[2] + up, k[3] + t.p[2] + up); q.push(k[4], k[5]); } b.push(t.lo[0] + t.p[0], t.hi[0] + t.p[0], t.p[2], t.p[2] + t.hi[2] + .03); y.push(t.p[1]); }
    return { c, q, b, y };
  };
  const bind = (n, target, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(target, t); };
  const fix = {     // the same for every program
    uEye: EYE, uSky: L.sky.flat(), uRim: [L.edge.x, L.edge.low, L.edge.top, L.edge.rim], uLip: L.edge.shelf, uRoom0: ROOM0, uRoom1: ROOM1, uProbeAt: [lay === 'tall' ? .05 : .12, -.10, .075], uBlockAt: L.woodAt,
    uCase: [L.edge.x - .036, L.H, L.T, cells], uFloors: [floors[0], floors[1], floors[2] ?? -9], uProbeX: [L.probe.xs[0], L.probe.xs[1], L.probe.ys[0], L.probe.ys.at(-1)], uProbeZ: [L.probe.hs[0], L.probe.hs[1], L.probe.n[2], 0], uLamps: 7, uRow: [0, 1, 2].flatMap(i => rows[i] ? [rows[i].a, rows[i].b, rows[i].z, rows[i].h] : [0, 0, 0, 0]),
    uSpots: 4, uThings: 4, uSlices: 8, uStrips: 6, uRows: L.lm[0] / L.lm[1],
    uLM: 1, uGlow: 3, uEnv: 4, uLeaves: 5, uShadow: 6, uProbe: 7, uFaces: 8, uShare: 13, uShadowW: 14, uShadowG: 15, uPic: 12, uTex: 0, uWoodD: 0, uWoodS: 10, uPaint: 11,
  };
  /* what differs between day and night */
  const lightNow = () => { const k = now_(), q = SUNS[k], S = L.scale, V = SUNVP[k]; return { uSun: q.dir, uSunLight: q.light, uSunVP: V.m, uSoft: V.soft, uTone: night ? L.moonsky : [1, 1, 1], uLight: S[k], uMirror: S['env_' + k], uStill: [S.still[k], S.still[night ? 'moon' : 'sun'], S.still.paint, 0], uLeafX: q.leaf[0], uLeafY: q.leaf[1] }; };
  let frameU = {}, nudged = {}, now = {};                      // the same for all things in one frame | with everything shifted a little, see EVEN | the one in use
  const use = (p, own) => { gl.useProgram(p.p); if (!p.fixed) { G.set(p, fix); p.fixed = true; } if (p.stamp !== now) { G.set(p, now); p.stamp = now; } if (own) G.set(p, own); };

  function drawShadow(X, map) {                                // the woodwork (once), the things that can move, and those among them that glow at night and then throw no shadow
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.f); gl.viewport(0, 0, map.n, map.n); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
    const p = P.shadow, near = Object.entries(close).find(([, c]) => c.map === map); gl.useProgram(p.p); G.set(p, { uVP: near ? closeUp(near[1], [0, 0, 0]) : SUNVP[now_()].m, uM: near ? place([0, 0, 0], qAxis([0, 0, 1], things[near[0]].turn)) : I4, uPress: [0, 0, 0] }); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    if (map === shadowWood) M.wood.draw(); else if (near) M[near[0] === 'dove' ? 'dove' : 'fig'].draw();
    else if (map === shadow) {
      for (const b of books) { G.set(p, { uM: bookMatrix(b) }); b.mesh.draw(); }
      for (const [m, x] of [['stand', X.stand], ['feet', X.stand], ['frame', X.frame]]) { G.set(p, { uM: x }); M[m].draw(); }
    } else {
      for (const [m, x] of [['ball', X.ball], ['fig', X.fig], ['dove', X.dove]]) { G.set(p, { uM: x }); M[m].draw(); }
      if (sand.up > .01 || sand.down > .01) { G.set(p, { uM: X.glass, uPress: sand.g, uSand: sand.level }); M.inner.draw(); }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  const drawShadows = X => { if (dirty.wood !== now_()) { drawShadow(X, shadowWood); dirty.wood = now_(); } drawShadow(X, shadow); if (night === 1) return; drawShadow(X, shadowGlow); for (const [n, c] of Object.entries(close)) if (c.turn !== things[n].turn) { c.turn = things[n].turn; drawShadow(X, c.map); } };
  function pass(p, target, values, w = target ? target.w : R.w, h = target ? target.h : R.h) { gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, w, h); gl.useProgram(p.p); G.set(p, values); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const flat2D = () => { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); };
  const cellAt = z => { let i = 0; while (i < cells - 1 && z < floors[i] - .017) i++; return i; };
  /* second-hand light of the lamps: mixed from places worked out beforehand */
  function drawGlow() {
    if (!tex.lamps || night <= 0) return; glowT = glowT || G.target(tex.lamps.w, tex.lamps.h); const w = new Float32Array(12);
    for (const t of Object.values(things)) {
      const s = L.glow.map((q, i) => [q[0], q[1], i]).filter(q => q[0] === cellAt(t.p[2] + .05)), x = t.p[0], e = WATTS[t.name].reduce((a, b) => a + b) * mix(.1, 1, smooth(-.16, .06, t.p[1])); if (!s.length) continue;
      const j = s.findIndex(q => q[1] > x); if (j === 0) w[s[0][2]] += e; else if (j < 0) w[s.at(-1)[2]] += e; else { const k = (x - s[j - 1][1]) / (s[j][1] - s[j - 1][1]); w[s[j - 1][2]] += e * (1 - k); w[s[j][2]] += e * k; }
    }
    flat2D(); bind(0, gl.TEXTURE_2D_ARRAY, tex.lamps.t); pass(P._glow, glowT, { uL: 0, uW: w, uN: L.glow.length, uTint: L.tint, uScale: L.scale.glow });
  }

  /* The view never moves, so only what changes is drawn again: a thing that moves at once, all the rest (its light, its mirror images) strip by strip.
     A region is [x from, y from, x to, y to] in pixels of the drawing, y upwards */
  const region = (b, left = 0, right = left, down = left, up = left) => { const k = R.w / W, m = unit * k; return [b.left * k - left * m, (H - b.bottom) * k - down * m, b.right * k + right * m, (H - b.top) * k + up * m]; };       // around a box on the page, and so many metres more
  const join = (a, b) => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b;
  const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const round = (t, X) => t === glass ? boxOf(X.glass, [-.054, -.054, -HH / 2], [.054, .054, HH / 2]) : boxOf(place(t.p, STILL4), [-t.r, -t.r, 0], [t.r, t.r, t.hi[2]]);       // all of a thing, however it is turned
  let pieces = [], corner = [0, 0];
  /* Hair, folds and feathers are finer than a pixel. The pictures were made by looking many times at each pixel, so here every thing that rests is drawn
     EVEN times as well, each time shifted by a part of a pixel, and these are averaged. t.even: how many there are so far; 0 while it moves */
  const EVEN = 12, all = Object.values(things), part = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - .5; }; let turnNo = 0;
  const shifted = i => { const m = view.vp.slice(), x = 2 * part(i % 24 + 1, 2) / R.w, y = 2 * part(i % 24 + 1, 3) / R.h; for (let c = 0; c < 16; c += 4) { m[c] += m[c + 3] * x; m[c + 1] += m[c + 3] * y; } return m; };
  function prepare(X) {                                        // everything that is the same for all regions of one frame
    const lamp = lampsNow(X), cards = cardsNow(), [pcx, pcz, pw, ph] = L.picture, U = unit * R.w / W, on = (box, draw, t, ...first) => ({ r: region(box, .004), draw, t, first });
    frameU = { ...lightNow(), uVP: view.vp, uFine: 1, uNight: night, uLampP: lamp.p, uLampC: lamp.c, uLampG: lamp.g, uFoot: feetNow(), uHems: hems().flatMap(k => k.slice(0, 2)), uCard: cards.c, uCardQ: cards.q, uCardB: cards.b, uCardY: cards.y, uSelf: -1, uDark: -1, uM: I4,
      uBall: [...apply(X.ball, [0, 0, 0]), BALL], uBlock: [globe.p[0], globe.p[1], globe.p[2] + .044, .086], uHour: [...apply(X.glass, [0, 0, 0]), .0445 * HG], uAxis: [X.glass[8] / HG, X.glass[9] / HG, X.glass[10] / HG, .0855 * HG], uScreen: [R.w, R.h, U / 4, woodSize / pw], uView: [1 / (U * pw), -1 / (U * ph), .5 - ox / (unit * pw) - pcx / pw, .5 + (pcz - EYE[2] - (oy - H) / unit) / ph] };
    nudged = { ...frameU, uVP: shifted(turnNo), uFine: 8 }; for (const t of all) t.box = region(boxOf(place(t.p, STILL4), t.lo, t.hi), .003);
    const inGlass = { uM: X.glass, uSelf: 2, uDark: 2, uEyeL: unapply(X.glass, EYE), uUp: sand.g, uSand: sand.level }, hour = round(glass, X);
    pieces = [       // the front things first: the wood behind them then costs nothing
      on(round(things.figurine, X), () => { use(P.paint, { uM: X.fig, uSelf: 1, uPaint: 0, uRelief: 9, uGlowTex: 10, uGlowK: [.90, .30, .255, .21], uLow: things.figurine.p[2], uClose: 11, uCloseVP: closeUp(close.figurine, things.figurine.p), uCloseSoft: close.figurine.soft, uLightA: 1, uLightB: 2, ...turnedTo('figurine') }); bind(1, gl.TEXTURE_2D, tex.figLight[0]); bind(2, gl.TEXTURE_2D, tex.figLight[1]); bind(11, gl.TEXTURE_2D, close.figurine.map.t); bind(0, gl.TEXTURE_2D, tex.fig); bind(9, gl.TEXTURE_2D, tex.figRelief); bind(10, gl.TEXTURE_2D, tex.figGlow || black); M.fig.draw(); lightMaps(); }, things.figurine, M.fig, X.fig),
      on(round(things.dove, X), () => { use(P.paint, { uM: X.dove, uSelf: 3, uPaint: 0, uRelief: 9, uGlowTex: 10, uGlowK: [.88, .30, .255, .21], uLow: things.dove.p[2], uClose: 11, uCloseVP: closeUp(close.dove, things.dove.p), uCloseSoft: close.dove.soft, uLightA: 1, uLightB: 2, ...turnedTo('dove') }); bind(1, gl.TEXTURE_2D, tex.doveLight[0]); bind(2, gl.TEXTURE_2D, tex.doveLight[1]); bind(11, gl.TEXTURE_2D, close.dove.map.t); bind(0, gl.TEXTURE_2D, tex.dove); bind(9, gl.TEXTURE_2D, tex.doveRelief); bind(10, gl.TEXTURE_2D, tex.doveGlow || black); M.dove.draw(); lightMaps(); }, things.dove, M.dove, X.dove),
      on(round(globe, X), () => {
        use(P.globe, { uM: X.ball, uSelf: 0, uDark: 0, uEarth: 0, uLit: 9, uFill: [...add(apply(X.ball, [0, 0, 0]), L.fill.slice(0, 3)), night ? 0 : L.fill[3]] }); bind(0, gl.TEXTURE_2D, tex.earth); bind(9, gl.TEXTURE_2D, tex.lit); M.ball.draw(); bind(0, gl.TEXTURE_2D, tex.walnut);
        use(P.loose, { ...STAND, uM: X.stand, uSelf: 9, uDark: -1, uLow: globe.p[2] }); M.stand.draw(); G.set(P.loose, { uWood: [0, 0, 0, 0], uMetal: [.80, .58, .28, .3] }); M.disc.draw(); G.set(P.loose, { uMetal: [.02, .018, .016, .5] }); M.feet.draw();
      }, globe),
      on(hour, () => {
        bind(0, gl.TEXTURE_2D, tex.walnut); use(P.loose, { ...FRAME, uM: X.frame, uSelf: 2, uDark: -1, uLow: glass.p[2] }); M.frame.draw();
        use(P.sand, { ...inGlass, uFall: [0, 0, 0, 0] }); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); M.inner.draw(); gl.colorMask(true, true, true, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.CULL_FACE);
        if (sand.flowing && Math.abs(sand.g[2]) > .9) {        // the thread of sand, down to the heap
          const s = sand.g[2] > 0 ? 1 : -1, lv = s > 0 ? sand.level[2] : sand.level[0], heap = (s > 0 ? sand.down : sand.up) > .004 ? lv - HEAP * .003 : -hb + .001, l = Math.max(.002, -heap), S = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -s * l, 0, 0, 0, 0, 1]);
          use(P.sand, { uM: mul4(X.glass, S), uTime: sand.time, uFall: [.06, l, 0, 0] }); M.stream.draw();
        }
      }, glass, M.frame, X.frame),
      ...books.map(b => on(boxOf(bookMatrix(b), [-b.w / 2, 0, 0], [b.w / 2, b.d, b.h]), () => {
        b.u.uBook[2] = clamp(b.tilt / .4, 0, 1); use(P.book, { ...b.u, uM: bookMatrix(b), uSelf: -1, uSpine: 0, uFoil: 9, uSpineGlow: 10, uDates: 11, uSkin: 12 });
        bind(0, gl.TEXTURE_2D, tex.spines); bind(9, gl.TEXTURE_2D, tex.foil); bind(10, gl.TEXTURE_2D, tex.spineGlow || black); bind(11, gl.TEXTURE_2D, tex.dates); bind(12, gl.TEXTURE_2D, b.u.uBook[0] < .5 ? tex.leather : tex.cloth); b.mesh.draw(); bind(12, gl.TEXTURE_2D, R.pic.t);
      })),
      { r: null, draw: () => { use(P.wood, { uAt: corner }); bind(0, gl.TEXTURE_2D, tex['wood_' + now_()]); bind(8, gl.TEXTURE_2D, tex.faces || black); bind(10, gl.TEXTURE_2D, night ? tex.wood_moon : tex.wood_sun); bind(11, gl.TEXTURE_2D, tex.wood_paint || black); M.wood.draw(); } },
      on(hour, () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.CULL_FACE); use(P.glass, { ...inGlass, uBack: 1 }); gl.cullFace(gl.FRONT); M.glass.draw(); gl.cullFace(gl.BACK); G.set(P.glass, { uBack: 0 }); M.glass.draw(); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); }, glass),
    ];
  }
  const same = p => p.t?.even && !quiet ? nudged : frameU;
  const lightMaps = () => bind(1, gl.TEXTURE_2D, tex['lm_' + now_()]);         // of the books; figurine and dove have their own
  /** draws one region, in tiles, because edges are smoothed in a small extra picture. soft: width of the border in pixels where old and new run into each other */
  function drawRegion(r, soft) {
    const x = clamp(Math.floor(r[0] - soft), 0, R.w), y = clamp(Math.floor(r[1] - soft), 0, R.h), x1 = clamp(Math.ceil(r[2] + soft), 0, R.w), y1 = clamp(Math.ceil(r[3] + soft), 0, R.h), w = x1 - x, h = y1 - y; if (w <= 0 || h <= 0) return;
    const T = w <= R.strip.w && h > R.block.h ? R.strip : R.block, nx = Math.ceil(w / T.w), ny = Math.ceil(h / T.h);
    lightMaps(); bind(3, gl.TEXTURE_2D, glowT ? glowT.t : black); bind(4, gl.TEXTURE_CUBE_MAP, tex['env_' + now_()]); bind(5, gl.TEXTURE_2D, tex['leaves_' + now_()]); bind(6, gl.TEXTURE_2D, shadow.t); bind(7, gl.TEXTURE_3D, tex['probe_' + now_()]); bind(12, gl.TEXTURE_2D, R.pic.t); bind(13, gl.TEXTURE_2D, tex.share); bind(14, gl.TEXTURE_2D, shadowWood.t); bind(15, gl.TEXTURE_2D, shadowGlow.t);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = x + Math.round(w * i / nx), b = y + Math.round(h * j / ny), a1 = x + Math.round(w * (i + 1) / nx), b1 = y + Math.round(h * (j + 1) / ny), tile = [a, b, a1, b1], here = pieces.filter(p => !p.r || meet(p.r, tile)), first = here.filter(p => p.first?.length);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.viewport(-a, -b, R.w, R.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, a1 - a, b1 - b); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); corner = [a, b];
      if (first.length) {                                      // finely shaped things: first only how far away they are, so that nothing hidden is worked out
        gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2); gl.useProgram(P.shadow.p); G.set(P.shadow, { uPress: [0, 0, 0] });
        for (const p of first) { G.set(P.shadow, { uVP: same(p).uVP, uM: p.first[1] }); p.first[0].draw(); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);
      }
      for (const p of here) { now = same(p); p.draw(); }
      gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.even.f); gl.blitFramebuffer(0, 0, a1 - a, b1 - b, 0, 0, a1 - a, b1 - b, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.even.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.raw.f); gl.blitFramebuffer(0, 0, a1 - a, b1 - b, a, b, a1, b1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    flat2D(); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); bind(0, gl.TEXTURE_2D, R.raw.t); pass(P._lay, R.flat, { uT: 0, uBox: [r[0] <= 0 ? -1e4 : r[0], r[1] <= 0 ? -1e4 : r[1], r[2] >= R.w ? 1e5 : r[2], r[3] >= R.h ? 1e5 : r[3]], uSoft: Math.max(soft, .01), uRest: all.flatMap(t => t.box), uShare: all.map(t => quiet && t.even ? 0 : 1 / (t.even + 1)) }); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
  }
  const drawPic = () => { flat2D(); bind(0, gl.TEXTURE_2D, R.raw.t); pass(P._quarter, R.pic, { uT: 0 }); bind(0, gl.TEXTURE_2D, R.pic.t); gl.generateMipmap(gl.TEXTURE_2D); };        // small and blurred, for the reflections in the varnish
  function drawHalo() {                                        // glow in the air: four soft copies, as wide as in the pictures: 1.6, 5, 16 and 46 mm
    const mm = unit * R.w / W / 1000, k = R.w / W, corners = r => { const [x, y] = project([r.a, .028, r.z]), [x1, y1] = project([r.b, .028, r.z + r.h]); return [x * k, (H - y) * k, x1 * k, (H - y1) * k]; };        // mm: pixels per millimetre
    bind(0, gl.TEXTURE_2D, R.flat.t); pass(P._bright, R.down[0], { uT: 0, uRows: [0, 1, 2].flatMap(i => rows[i] ? corners(rows[i]) : [0, 0, 0, 0]) });
    for (let i = 1; i < R.down.length; i++) { bind(0, gl.TEXTURE_2D, R.down[i - 1].t); pass(P._half, R.down[i], { uT: 0 }); }
    [1.6, 5, 16, 46].forEach((s, i) => {
      const sg = Math.max(.6, s * mm); let l = 0; while (l < R.down.length - 1 && sg / 2 ** (l + 1) > 3.2) l++; const t = R.down[l], a = R.soft[i][l] = R.soft[i][l] || [G.target(t.w, t.h), G.target(t.w, t.h)], q = Math.max(.5, sg / 2 ** (l + 1));
      bind(0, gl.TEXTURE_2D, t.t); pass(P._blur, a[0], { uT: 0, uD: [1 / t.w, 0], uS: q }); bind(0, gl.TEXTURE_2D, a[0].t); pass(P._blur, a[1], { uT: 0, uD: [0, 1 / t.h], uS: q }); R.halo[i] = a[1].t;
    });
  }
  const edge = target => { const [cx, cz, w, h] = L.picture, k = R.w / W, u = unit * k, f = L.fade; return target ? { uMask: [0, 0, 1e6, 1e6], uEdge: [1, 1] } : { uMask: [(ox + cx * unit) * k, (H - oy + (cz - EYE[2]) * unit) * k, (w / 2 - f) * u, (h / 2 - f) * u], uEdge: [L.corner * u, f * u] }; };       // the soft edge of the live part
  function drawFilm(target = null) {
    flat2D(); bind(0, gl.TEXTURE_2D, R.flat.t); [0, 1, 2, 3].forEach(i => bind(1 + i, gl.TEXTURE_2D, night && R.halo[i] || black)); bind(5, gl.TEXTURE_3D, tex.film); bind(6, gl.TEXTURE_2D, before && !target ? before.t : black);
    pass(P._film, target, { uT: 0, uB0: 1, uB1: 2, uB2: 3, uB3: 4, uFilm: 5, uNight: night, uSeed: 0, uHalo: [.34, .30, .22, .14], uBefore: 6, uFade: before && !target ? smooth(0, 1, fade) : 1, ...edge(target) });
  }
  function resize() {
    const k = measure() * quality, w = Math.round(W * k), h = Math.round(H * k); look();
    const px = woodFor(L); if (px > woodSize) { woodSize = px; woodwork([...(loaded.day ? WOOD.day : []), ...(loaded.night ? WOOD.night : [])]).then(() => { if (!gone) refresh(1); }).catch(() => 0); }        // the window has grown: finer pictures
    if (R && R.w === w && R.h === h) return; if (R) { [R.block, R.strip, R.raw, R.flat, R.pic, ...R.down, ...R.soft.flatMap(o => Object.values(o)).flat()].forEach(t => t.free()); }
    const tile = (w, h) => { const a = G.smoothTarget(w, h, 4), even = G.target(w, h); return { ...a, even, free() { a.free(); even.free(); } }; };
    R = { w, h, block: tile(Math.min(640, w), Math.min(640, h)), strip: tile(Math.min(160, w), h), raw: G.target(w, h), flat: G.target(w, h), pic: G.target(Math.max(2, w >> 2) * 2, Math.max(1, h >> 2), true), down: [], soft: [{}, {}, {}, {}], halo: [] };
    for (let i = 1, x = w, y = h; i < 7; i++) { x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); R.down.push(G.target(x, y)); }
    for (const m of [...books, ...Object.values(things), globe.spot, glass.spot]) m.drawn = m.cast = null; for (const t of all) t.even = 0; pass(P._quarter, R.pic, { uT: 0 }); hold = 2; refresh(3);
  }

  /* ── THE CLOCK ── draws only when something changes. What moves is drawn in every frame, its shadow in every other one. All the rest follows strip
     by strip, starting there: the soft shade, the lamplight, the mirror images (twice, because the varnish mirrors the picture before).
     sweeps: how many times the whole picture is still to be gone over | hold: so many of them before anything new is shown | full: how long one of them takes, in ms
     polish: how many more times the resting things are to be drawn and averaged | todo: those that are left in this round
     quiet: this sweep is only for the light of the running sand on the wood. The things hardly get any of it, so they stay as they are and do not shimmer */
  const dirty = { shadow: true, glow: true }, HOLD = 2, PATIENCE = window.libraryPatience || 1500;
  let running = false, last = 0, lastSand = 0, lastSweep = 0, frames = 0, sweeps = 3, sweep = null, hold = HOLD, spent = 0, full = 80, pace = 16, tired = 0, stirred = false, middle = 0, haloAge = 9, before = null, fade = 1, began = null, polish = 0, todo = [], poured = false, quiet = false, relit = false;
  globe.spot = {}; glass.spot = {};
  for (const t of all) { const q = POINTS[t.name]; let m = q ? 0 : t.hi[0] ** 2; if (q) for (let i = 0; i < q.length; i += 3) m = Math.max(m, q[i] ** 2 + q[i + 1] ** 2); t.r = Math.sqrt(m); }
  const wake = () => { if (!running && !gone) { running = true; last = 0; requestAnimationFrame(tick); } }, refresh = n => { quiet = false; polish = EVEN; sweeps = Math.max(sweeps, n); wake(); };
  /* where something that moves is seen, and where together with its shadow. The sun comes from the left, from above and from the front */
  function reach(m, X) {
    if (m === globe.spot) return [region(boxOf(place(apply(X.ball, [0, 0, 0]), STILL4), [-BALL, -BALL, -BALL], [BALL, BALL, BALL]), .002)];
    if (m === glass.spot) return [region(boxOf(X.glass, [-.034, -.034, -hb], [.034, .034, hb]), .001)];
    if (m.mesh) { const b = boxOf(bookMatrix(m), [-m.w / 2, 0, 0], [m.w / 2, m.d, m.h]); return [region(b, .004), region(b, .008, night ? .02 : .07, night ? .02 : .05, .008)]; }
    const b = round(m, X), far = .285 - m.p[1], out = m.p[1] < 0; return [region(b, .004), night ? region(b, .06) : region(b, .02, .02 + far * .47, out ? .02 + far * .37 : .02, .02)];
  }
  const settled = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, R.flat.f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); return performance.now(); };       // waits until everything is really drawn
  function tick(t) {
    if (gone) { running = false; return; }
    const gap = last ? t - last : 16, dts = Math.min(gap, 100) / 1000, steps = Math.ceil(dts / .008), dt = dts / steps, moved = new Set(); last = t; frames++;
    for (let i = 0; i < steps; i++) {
      for (const b of books) { const w = 13, d = b.want - b.tilt; if (!d && !b.v) continue; b.v += (w * w * d - 2 * w * .78 * b.v) * dt; b.tilt = Math.max(0, b.tilt + b.v * dt); if (Math.abs(d) < 1e-4 && Math.abs(b.v) < 1e-3) { b.tilt = b.want; b.v = 0; } moved.add(b); }
      for (const o of Object.values(things)) if (travel(o, dt)) moved.add(o);
      const w = len(globe.w); if (w > .004 && !globe.turning) { globe.q = qNorm(qMul(qAxis(mul(globe.w, 1 / w), w * dt), globe.q)); globe.w = mul(globe.w, Math.exp(-dt * .85)); moved.add(globe.spot); if (len(globe.w) <= .004) { globe.w = [0, 0, 0]; remember(); } }
    }
    if (globe.rolled) { globe.rolled = false; moved.add(globe.spot); }
    const s = flow(gap > 100 ? Math.min(gap, 6e4) / 1000 : dts); if (s === 2) moved.add(glass);
    else if (s === 1 && t - lastSand > (moved.size ? 100 : 31)) { moved.add(glass.spot); lastSand = t; if (!sweeps && t - lastSweep > (night ? 2500 : 9000)) { sweeps = 1; quiet = true; } }       // running sand: only its own small corner, and now and then its light on the wood
    const want = isLight() ? 0 : 1;
    if (night !== want && loaded[want ? 'night' : 'day'] && !hold) {      // day <-> night: keep the old picture, draw the new one behind it, let one run into the other
      if (began && !calm) { before = before || G.target(R.w, R.h); drawFilm(before); fade = 0; } night = want; relit = true; hold = HOLD; for (const o of all) o.even = 0; spent = 0; sweep = null; refresh(HOLD); dirty.shadow = dirty.glow = true;
    }
    const light = [...moved].some(m => m !== globe.spot && m !== glass.spot), wide = light && frames % 2 === 0;
    if (light) { dirty.shadow = dirty.glow = true; sweeps = Math.max(sweeps, 2); } else if (stirred) { sweep = null; sweeps = Math.max(sweeps, 2); } else if (moved.has(globe.spot) && !globe.turning && !len(globe.w)) sweeps = Math.max(sweeps, 1);       // (come to rest: once more from there)
    if (light || stirred || moved.has(globe.spot)) quiet = false; if (light || moved.has(globe.spot) || (poured && !s)) polish = EVEN; poured = s === 1;
    stirred = light; const finer = polish > 0 && !hold && !sweeps && !light && !moved.has(globe.spot), show = !hold && (moved.size > 0 || sweeps > 0 || fade < 1 || finer); if (!finer) todo = [];
    if (moved.size || sweeps > 0 || finer) {
      levels(); const X = matrices(), px = unit * R.w / W, hot = []; if (dirty.shadow) { drawShadows(X); dirty.shadow = false; } if (dirty.glow && night && (!light || frames % 4 === 0)) { drawGlow(); dirty.glow = false; } prepare(X);
      for (const m of moved) {
        const [near, far] = reach(m, X); let all = join(m.drawn, near); m.drawn = near; if (far && wide) { all = join(join(m.cast, far), all); m.cast = far; }
        for (let i = 0; i < hot.length; i++) if (meet(hot[i], all)) { all = join(hot[i], all); hot.splice(i, 1); i = -1; } hot.push(all); if (m !== glass.spot) middle = clamp((all[0] + all[2]) / 2, 0, R.w);
      }
      const pour = !light && moved.size === 1 && moved.has(glass.spot), fine = glass.even;        // only the sand runs: each picture of it goes over the last ones like a thin coat, so that glass and wood stay smooth
      for (const o of all) if (pour && o === glass) o.even = Math.min(fine, EVEN - 1); else if (moved.has(o) || moved.has(o.spot) || hot.some(h => meet(h, o.box))) o.even = 0; else if (light) o.even = Math.min(o.even, 1);       // what rests follows the changing light, so it is averaged over less
      if (!hold) for (const h of hot) drawRegion(h, wide ? .012 * px : light ? 5 : 2);
      if (pour) { glass.even = fine; turnNo++; }
      if (sweeps > 0 && !wide) {                               // the next strip, from the thing that moves outwards
        const w = Math.max(32, Math.ceil(R.w * (hold ? .25 : light ? clamp(3 / full, .02, .5) : clamp(13 / full, .05, 1)))), q = sweep = sweep || (w >= R.w ? { a: 0, b: 0, c: 0 } : { a: middle, b: middle, c: middle }), left = q.a > 0 && (q.b >= R.w || q.c - q.a <= q.b - q.c), x0 = left ? Math.max(0, q.a - w) : q.b, x1 = left ? q.a : Math.min(R.w, q.b + w);
        const t0 = hold && settled(); drawRegion([x0, 0, x1, R.h], light ? .012 * px : 2); if (hold) spent += settled() - t0; if (left) q.a = x0; else q.b = x1;
        if (q.a <= 0 && q.b >= R.w) {
          sweep = null; sweeps--; lastSweep = t; drawPic(); haloAge = 9; turnNo++; if (!quiet) for (const o of all) o.even = hold > 1 ? 0 : Math.min(o.even + 1, light ? 1 : 4); quiet = false;
          if (hold && !--hold) { full = spent / HOLD; spent = 0; if (canvas.width !== R.w || canvas.height !== R.h) { canvas.width = R.w; canvas.height = R.h; } polish = EVEN; }
        }
      }
      if (finer) {
        let ms = 0; if (!todo.length) { todo = all.filter(o => o.even < EVEN); if (!todo.length) polish = 1; } while (todo.length && ms < 13) { const o = todo.shift(), b = o.box; drawRegion(b, 0); o.even = Math.min(o.even + 1, EVEN); ms += 2 * full * (b[2] - b[0]) * (b[3] - b[1]) / (R.w * R.h); }
        if (!todo.length) { turnNo++; polish--; }
      }
      if (began && !began.done && !hold && (light || polish <= EVEN / 2)) { began.done = true; began.ready(); }
      if (night && !hold && (++haloAge > 3 || (!moved.size && !sweeps && !polish))) { flat2D(); drawHalo(); haloAge = 0; }
      if (moved.size) follow();
    }
    if (relit && !hold) { relit = false; library.classList.toggle('lit', !night); }       // the picture around the hollow changes its light together with it (library.css)
    if (show || (!hold && fade < 1)) { drawFilm(); if (fade < 1) { fade = Math.min(1, fade + Math.min(gap, 60) / 750); if (fade === 1 && before) { before.free(); before = null; drawFilm(); } } }
    if (light && gap < 250) { pace = mix(pace, gap, .1); if (pace > 42) tired++; } else pace = 16;       // too slow to follow the hand: from now on a little less sharp
    if (tired > 40 && !light && !hold && quality > .5) { tired = 0; quality = Math.max(.5, quality * .8); resize(); }
    if (moved.size || sweeps > 0 || s || fade < 1 || hold || polish) requestAnimationFrame(tick); else running = false;
  }

  /* ── WHAT IS UNDER THE POINTER ── */
  const boxHit = (m, lo, hi, d) => {
    const o = unapply(m, EYE), r = unapply(m, d, true); let a = -1e9, b = 1e9;
    for (let k = 0; k < 3; k++) { const p = (lo[k] - o[k]) / r[k], q = (hi[k] - o[k]) / r[k]; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } return a < b && a > 0 ? a : Infinity;
  };
  const ballHit = (c, r, d) => { const o = sub(EYE, c), b = dot(o, d), q = b * b - dot(o, o) + r * r; return q > 0 ? -b - Math.sqrt(q) : Infinity; };
  function pick(px, py, fat = 0) {
    const d = ray(px, py), X = matrices(), q = onPlane(d, 0); let best = { t: Infinity };
    const through = Math.abs(q[0]) < hw + .01 && floors.some(f => q[2] > f - .012 && q[2] < f + L.H + .004), offer = (t, o) => { if (t < best.t && (through || EYE[1] + d[1] * t < -.03)) best = { t, ...o }; };
    for (const b of books) offer(boxHit(bookMatrix(b), [-b.w / 2, 0, 0], [b.w / 2, b.d, b.h], d), { book: b });
    offer(ballHit(apply(X.ball, [0, 0, 0]), BALL, d), { thing: globe, part: 'ball' }); offer(boxHit(X.stand, [-.105 - fat, -.105, 0], [.105 + fat, .105, .05 + fat], d), { thing: globe, part: 'stand' });
    for (const n of ['figurine', 'hourglass', 'dove']) { const t = things[n], h = sub(onPlane(d, t.p[1]), t.p); if ((t === glass ? [[t.lo[0], t.hi[0], 0, t.hi[2]]] : t.cards).some(k => h[0] > k[0] - fat - .003 && h[0] < k[1] + fat + .003 && h[2] > k[2] - fat && h[2] < k[3] + fat)) offer((t.p[1] - EYE[1]) / d[1], { thing: t, part: 'all' }); }
    best.dir = d; return best;
  }

  /* ── POINTER ── */
  const card = window.libraryCard, REST = .21, FULLY = .40; let hover = {}, act = null, usingTouch = false, swallow = 0, opened = null;
  const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const rectOf = o => o.book ? boxOf(bookMatrix(o.book), [-o.book.w / 2, 0, 0], [o.book.w / 2, .02, o.book.h]) : boxOf(place(o.thing.p, STILL4), o.thing.lo, o.thing.hi);
  const inWindow = o => { const r = rectOf(o), [x, y] = shift; return { left: r.left + x, top: r.top + y, right: r.right + x, bottom: r.bottom + y, width: r.width, height: r.height }; };
  function openBook(b) { if (opened === b) return; if (opened) { opened.want = 0; opened.el.classList.remove('open'); } opened = b; if (b) { b.want = Math.max(b.want, REST); hintFor = null; clearTimeout(hintTimer); card.show(b.el, () => inWindow({ book: b })); } else card.hide(); wake(); }
  const TURN = ['Click to turn it.', 'Drag to move it.'];
  const HINT = { globe: ['The globe', 'Drag it and it spins, any way you like.', 'Hold the wooden block to move it.'], hourglass: ['The hourglass', 'Click to turn it over: one minute of sand.', 'Drag to move it.'], dove: ['The dove', ...TURN], figurine: ['The figurine', ...TURN] };
  let hintFor = null, hintTimer = 0;
  function tell(t, soon) {
    clearTimeout(hintTimer); if (!t || t.used) { if (hintFor) { hintFor = null; if (!opened) card.hide(); } return; } if (hintFor === t) return;
    hintTimer = setTimeout(() => { if (opened || act || gone) return; hintFor = t; const [a, ...b] = HINT[t.name]; card.say(a, usingTouch ? b.map(x => x.replace('Click', 'Tap')) : b, () => inWindow({ thing: t })); }, soon ? 0 : 320);
  }
  const cursor = c => { library.style.cursor = c; };

  /* links stay real links: the one under the pointer lies on top, so a middle click or "open in new tab" works as always */
  function point(o) {
    if (hover.book && hover.book !== o.book) hover.book.el.classList.remove('under');
    hover = o; if (o.book) { o.book.el.classList.add('under'); cursor(o.book.el.hasAttribute('href') ? 'pointer' : 'default'); tell(null); openBook(o.book); }
    else { if (opened && !act) openBook(null); cursor(o.thing ? 'grab' : 'default'); tell(o.thing || null); }
  }
  function read(b) { b.want = FULLY; wake(); const url = b.el.href; setTimeout(() => { location.href = url; }, calm ? 0 : 330); }          // tips out a bit further, then the post opens

  on(library, 'pointerdown', e => {
    if (e.target.closest('.card') || !e.isPrimary || e.button !== 0) return;
    usingTouch = e.pointerType !== 'mouse'; const [x, y] = at(e), o = pick(x, y, usingTouch ? .010 : 0); act = { ...o, id: e.pointerId, x0: x, y0: y, moved: false };
    if (o.thing) {
      tell(null);
      if (o.part === 'ball') { globe.turning = true; globe.w = [0, 0, 0]; act.arm = arm(o.dir); act.stamp = e.timeStamp; } else act.off = sub(o.thing.p, onPlane(o.dir, o.thing.p[1]));
      cursor('grabbing');
    }
    if (!o.book) { try { library.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ } if (opened) openBook(null); }
  });
  /* the point of the ball under the pointer; beside the ball, its rim: that way one can also roll it like a wheel */
  function arm(d) { const c = apply(matrices().ball, [0, 0, 0]), t = ballHit(c, BALL, d); if (t < Infinity) return norm(sub(add(EYE, mul(d, t)), c)); const o = sub(c, EYE), n = norm(sub(add(EYE, mul(d, dot(o, d))), c)); return norm(add(n, mul(norm(o), -.08))); }

  on(library, 'pointermove', e => {
    const [x, y] = at(e);
    if (!act) { if (e.pointerType === 'mouse' && !e.target.closest('.card')) point(pick(x, y)); return; }
    if (e.pointerId !== act.id) return; if (!usingTouch && !(e.buttons & 1)) { up(e); return; }       // let go somewhere outside the window
    if (!act.moved && Math.hypot(x - act.x0, y - act.y0) > (usingTouch ? 9 : 5)) { act.moved = true; if (act.book) try { library.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } }
    if (act.thing && act.part === 'ball') {
      const to = arm(ray(x, y)), ax = cross(act.arm, to), s = len(ax), a = Math.atan2(s, dot(act.arm, to));
      if (s > 1e-6) { const q = mul(ax, 1 / s), dt = Math.max(4, e.timeStamp - act.stamp) / 1000; globe.q = qNorm(qMul(qAxis(q, a), globe.q)); globe.w = add(mul(globe.w, .55), mul(q, .45 * Math.min(14, a / dt))); act.arm = to; act.stamp = e.timeStamp; globe.used = globe.used || act.moved; globe.rolled = true; wake(); }
    } else if (act.thing && act.moved) carry(act.thing, x, y);
    else if (act.book && act.moved) { const b = act.book; if (opened !== b) openBook(b); b.want = clamp((usingTouch ? .05 : REST) + Math.hypot(Math.max(0, y - act.y0), (x - act.x0) * .5) / (b.h * unit) * .75, 0, FULLY); act.pull = b.want; wake(); }
  });
  function carry(t, x, y) {
    const d = ray(x, y), h = onPlane(d, t.to ? (t.to.y < -.05 ? FRONT : t.to.y) : t.p[1]), px = clamp(h[0] + act.off[0], -L.edge.x - t.lo[0] + .03, L.edge.x - t.hi[0] - .03), pz = h[2] + act.off[2], s = cellAt(pz + .06);
    t.held = true; t.used = true; t.wish = px; t.shelfWish = s; const stand = gapsFor(t, s).find(([a, b]) => px > a - .02 && px < b + .02), low = pz < floors[s] + .085;
    if (stand && low) { t.shelf = s; t.x = clamp(px, stand[0], stand[1]); t.to = { x: t.x, y: depth(t), z: floors[s] + .0035, shelf: s }; } else t.to = { x: px, y: FRONT, z: clamp(pz, floors[cells - 1] + .002, Math.max(floors[0] + .012, L.edge.top + .02 - t.hi[2])), shelf: s };
    wake();
  }
  const touched = t => { if (t === glass) turnOver(); else if (POINTS[t.name]) { tell(null); turnBy(t, rad(45)); } else if (usingTouch) tell(t, true); };
  function release(a, quiet) {
    if (a.thing) {
      if (a.part === 'ball') { globe.turning = false; if (performance.now() - a.stamp > 90 || calm) globe.w = [0, 0, 0]; remember(); if (!a.moved && !quiet && usingTouch) tell(globe, true); }
      else if (a.moved) settle(a.thing); else if (!quiet) touched(a.thing);
      cursor('grab'); wake();
    }
    if (a.book) { if (a.moved && !quiet && a.pull > .33 && a.book.el.hasAttribute('href')) read(a.book); else { a.book.want = opened === a.book ? REST : 0; wake(); } }
  }
  const up = e => {
    if (!act || e.pointerId !== act.id) return; const a = act, quiet = e.type === 'pointercancel'; act = null; if (a.moved) swallow = performance.now(); release(a, quiet);
    if (a.book && !a.moved && usingTouch && !quiet) { swallow = performance.now(); if (opened !== a.book) openBook(a.book); else if (a.book.el.hasAttribute('href')) read(a.book); }        // first tap: out it comes; second tap: read
  };
  on(window, 'pointerup', up); on(window, 'pointercancel', up);
  on(library, 'pointerleave', () => { if (!act && !usingTouch) point({}); });
  on(library, 'click', e => {                                  // a plain click on a book: tip it out first, then turn to the page
    const el = e.target.closest('.book'); if (!el) return; if (performance.now() - swallow < 400 && e.detail > 0) { e.preventDefault(); return; }
    if (!el.hasAttribute('href') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); read(books.find(b => b.el === el));
  }, { capture: true });
  on(library, 'dragstart', e => e.preventDefault());
  let wheelEnd = 0;
  on(library, 'wheel', e => {                                   // over the dove, the figurine or the globe: turns it
    const o = pick(...at(e)), t = o.thing; if (!t || t === glass || e.ctrlKey) return; e.preventDefault(); const a = clamp((e.deltaY || e.deltaX) * (e.deltaMode ? 24 : 1), -120, 120) * .0035; tell(null);
    if (t === globe) { globe.used = true; globe.w = add(globe.w, [0, 0, a * 5]); wake(); } else { turnBy(t, a, true); clearTimeout(wheelEnd); wheelEnd = setTimeout(remember, 300); }
  }, { passive: false });

  /* ── KEYBOARD AND READING ALOUD ── the four objects get buttons one can reach with Tab */
  const WORDS = { globe: 'Globe. Arrow keys spin it, Shift and arrow keys move it.', hourglass: 'Hourglass. Enter turns it over, arrow keys move it.', dove: 'Dove. Enter turns it, arrow keys move it.', figurine: 'Figurine of a woman hugging a girl. Enter turns it, arrow keys move it.' };
  for (const n of order) {
    const t = things[n], b = document.createElement('button'); b.type = 'button'; b.className = 'thing'; b.setAttribute('aria-label', WORDS[n]); scene.appendChild(b); t.el = b;
    b.addEventListener('click', e => { if (e.detail === 0 && t !== globe) touched(t); });
    b.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault();
      if (n === 'globe' && !e.shiftKey) { globe.w = add(globe.w, [k[1] * 1.1, 0, k[0] * 1.1]); wake(); return; }
      const s = clamp(t.shelf + k[1], 0, cells - 1); let g = nearest(t, t.x + k[0] * .05, s); if (!g) return;
      if (k[0] && (g.x - t.x) * k[0] <= .001) { const far = gapsFor(t, t.shelf).filter(([a, b]) => k[0] > 0 ? a > t.x + .01 : b < t.x - .01).map(([a, b]) => k[0] > 0 ? a : b); if (!far.length) return; g = { x: k[0] > 0 ? Math.min(...far) : Math.max(...far), shelf: t.shelf }; }        // over to the next gap
      goTo(t, g.x, g.shelf); remember(); wake();
    });
  }
  for (const b of books) { on(b.el, 'focus', () => { if (b.el.matches(':focus-visible')) openBook(b); }); on(b.el, 'blur', () => { if (opened === b && !usingTouch && hover.book !== b) openBook(null); }); }
  on(document, 'keydown', e => { if (e.key === 'Escape') { openBook(null); tell(null); } });
  on(document, 'pointerdown', e => { if (!library.contains(e.target)) openBook(null); });

  /* links, buttons and the card follow what is seen */
  function follow() {
    const put = (el, r) => { el.style.transform = `translate(${(r.left + atX).toFixed(1)}px,${(r.top + atY).toFixed(1)}px)`; el.style.width = r.width.toFixed(1) + 'px'; el.style.height = r.height.toFixed(1) + 'px'; };
    for (const b of books) put(b.el, boxOf(bookMatrix(b), [-b.w / 2, 0, 0], [b.w / 2, .015, b.h])); for (const t of Object.values(things)) put(t.el, rectOf({ thing: t })); card.follow();
  }

  /* ── EVERYTHING READY ── */
  const giveUp = () => { if (!gone) { leave(); dispatchEvent(new Event('library-stays-a-picture')); } }, theme = () => isLight() ? 'day' : 'night'; let missing = null;
  const themeEye = new MutationObserver(() => { if (theme() === missing) giveUp(); else if (loaded[theme()]) wake(); }), sizeEye = new ResizeObserver(() => { if (gone) return; clearTimeout(sizeTimer); sizeTimer = setTimeout(() => { if (gone) return; if (layoutNow() !== lay) { leave(); begin(); return; } resize(); follow(); wake(); }, 90); }); let sizeTimer = 0;
  off.signal.addEventListener('abort', () => { themeEye.disconnect(); sizeEye.disconnect(); });
  on(canvas, 'webglcontextlost', giveUp);
  on(window, 'pageshow', e => { if (e.persisted) { for (const b of books) { b.want = 0; b.tilt = 0; b.v = 0; } opened = null; hover = {}; act = null; card.hide(); dirty.shadow = true; refresh(2); } });
  scene.querySelector('.shot.day').after(canvas); resize();
  await new Promise(ready => { began = { ready, done: false }; wake(); }); if (gone) return;       // the first two sweeps, still behind the picture
  if (full > PATIENCE) { leave(); throw new Error(`too slow here: ${Math.round(full)} ms for one picture`); }
  const other = first === 'day' ? 'night' : 'day';
  if (theme() !== first) {                                     // the light was switched while all this was loading: the room opens in the new one
    await themed[other](); loaded[other] = true; wake();
    while (!gone && (night !== (isLight() ? 0 : 1) || hold || fade < 1)) await new Promise(r => setTimeout(r, 40)); if (gone) return;
  }
  if (layoutNow() !== lay) { leave(); return begin(); }        // and so for a phone that was turned meanwhile
  drawFilm(); follow(); gl.finish(); themeEye.observe(html, { attributes: true, attributeFilter: ['data-theme'] }); sizeEye.observe(library);
  requestAnimationFrame(() => { if (gone) return; library.classList.toggle('lit', !night); library.classList.add('live'); card.hide(); });
  window.libraryRoom = { gl, P, get frame() { return R; }, get place() { return { unit, ox, oy, W, H }; }, WATTS, dirty, refresh, things, books, sand, wake, turnOver, turnBy, goTo, settle, matrices, project, screen(p) { const b = canvas.getBoundingClientRect(), q = project(p); return [q[0] + b.left, q[1] + b.top]; }, order, get quality() { return quality; }, get running() { return running; }, get night() { return night; }, get full() { return full; }, get sweeps() { return sweeps; }, step(ms) { flow(ms / 1000); dirty.shadow = dirty.glow = true; refresh(2); } };        // for the checks in library_source/room3d
  const rest = () => { if (!gone && !loaded[other]) themed[other]().then(() => { loaded[other] = true; if (!gone) wake(); }).catch(() => { missing = other; if (theme() === other) giveUp(); }); }; 'requestIdleCallback' in window ? requestIdleCallback(rest, { timeout: 2500 }) : setTimeout(rest, 800);
}
const begin = () => open().catch(e => { console.warn('3D library: staying with the picture.', e); clearAway?.(); library.classList.remove('live'); dispatchEvent(new Event('library-stays-a-picture')); });
if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
