// ── THE SCENE OF THE CV PAGE ──
// Behind the CV is a still picture of the river (cv_style.css, --cv-scene). This script
//   1. turns the navbar into a pool of water: you look through it at the river behind (/CurriculumVitae/river/bar.js).
//      The drawing around the links lies in it as lines of foam
//   2. lets three ginkgo leaves float on it, that can be picked up and put down (/CurriculumVitae/river/leaves.js)
//   3. lets the river flow and the trees sway in the wind (/CurriculumVitae/river/river.js)
//   4. lets the day fade into the night, and back, when the light/dark switch is used
// Everything is drawn on one canvas (.cv-live). Its upper strip is copied into the navbar, which lies above the CV.
// On phones the pool is small, without the drawing. When the menu is opened, a pool as large as the window fades in (.nav-sea), with the drawing and the leaves in it.
// Without WebGL the navbar keeps its simple look from cv_navbar.css. Everything stays still for visitors who asked for less
// movement. On phones the river stands still, only the water in the open menu moves. When saving data, or on a computer that is too slow for the river, only the navbar moves, when a leaf is touched.
import { bar, surface, edges } from './river/bar.js?v=6';
import { leaves } from './river/leaves.js?v=4';

const HERE = '/CurriculumVitae/river/', nav = document.querySelector('.site-nav'), basin = nav.querySelector('.nav-pool'), card = document.querySelector('.cv-card'), place = document.querySelector('.cv-scene');
const BELOW = 40;                                                                    // CSS pixels: how much river is needed under the strip with the pool, for the bent view
const LEAF = 66;                                                                     // how large a leaf is, with its stem
const PHONE = matchMedia('(max-width: 680px), (max-height: 480px) and (max-width: 1024px)'), UPRIGHT = matchMedia('(max-width: 680px) and (orientation: portrait)');          // the same conditions as in cv_navbar.css
const opened = () => PHONE.matches && document.documentElement.classList.contains('menu-open');          // the menu on phones
const picture = src => fetch(src).then(r => { if (!r.ok) throw Error(src); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));

// ── day and night ──
// The switch (/scripts.js) changes data-theme, and with it cv_style.css changes the picture behind the CV. So that nothing jumps, the old
// picture stays on top until the new one is there, and then fades out. The river and the navbar do the same (relight() below)
const now = () => document.documentElement.dataset.theme === 'light' ? 'day' : 'night', sharp = matchMedia('(min-width: 2000px), (min-width: 700px) and (min-resolution: 1.4dppx)');          // the same rule as in cv_style.css
const pictureOf = t => `${HERE}${t}-${sharp.matches ? 3840 : 1920}.webp`, leave = old => { old.getBoundingClientRect(); old.classList.add('goes'); setTimeout(() => old.remove(), 900); };
let lit = now(), relight = () => {};
new MutationObserver(async () => {
  const was = lit; lit = now(); if (lit === was) return;
  const old = document.createElement('div'), next = new Image(); old.className = 'cv-was'; old.style.backgroundImage = `url(${pictureOf(was)})`; place.prepend(old); relight();
  next.src = pictureOf(lit); await next.decode().catch(() => 0); leave(old);
}).observe(document.documentElement, { attributeFilter: ['data-theme'] });

const boxOf = e => (r => [r.left, r.top, r.right, r.bottom])((typeof e === 'string' ? nav.querySelector(e) : e).getBoundingClientRect());
// where the leaves should lie at first: in the open water on both sides of the drawing, or, in a narrow window, on the drawing under its links.
// leaves.js moves them to the nearest place that is free
function leaves3(W, [left, , right], low) {
  const a = left - 12, b = W - 12 - right, wide = right - left, name = boxOf('.nav-brand'), size = LEAF * Math.min(1, Math.max(.7, wide / 805)), at = (x, y, turned, k) => [x, y, turned, size * k];
  return [a > 190 ? left - name[2] > 70 ? at((name[2] + left) / 2, 62, 1.95, 1) : at((name[0] + name[2]) / 2 + 20, 80, 1.95, 1) : at(left + wide * .28, low - 36, 1.95, 1), b > 190 ? at(right + b * (b > 250 ? .24 : .42), b > 250 ? 48 : 78, -.85, .97) : at(left + wide * .70, low - 36, -.85, .97), b > 250 ? at(right + b * .56, 68, 2.6, .97) : [-500, 0, 0, 1]];
}
// in the menu on phones: between the lines of the upright drawing (x, y: px of the drawing at its full size, 348 x 510)
function leavesUpright([left, top, right]) { const m = (right - left) / 348; return [[78, 122, 1.95], [165, 205, -.85], [292, 332, 2.6]].map(([x, y, turned]) => [left + x * m, top + y * m, turned, LEAF * .68]); }
// what a leaf must not rest on
const words = () => [...nav.querySelectorAll('.nav-brand, .nav-drawing a span, .theme-toggle, .nav-hamburger')].map(boxOf).filter(r => r[2] > r[0]);

// The drawing as a picture for the water: red are its lines (a little thicker than drawn, so that the foam is as clear as the lines on the other pages), green is the inside of its loops
const DRAWN = 3, ROUND = 24;                                                         // pixels of this picture for one CSS pixel; the space around the drawing
const linesOf = kind => nav.querySelector(`.nav-lines.${kind}`);                       // kind: wide or tall (upright, on phones)
function picture1([left, top, right, bottom], kind) {
  const c = document.createElement('canvas'), pen = c.getContext('2d', { alpha: false }), drawing = linesOf(kind), v = drawing.viewBox.baseVal, kx = (right - left) / v.width * DRAWN, ky = (bottom - top) / v.height * DRAWN;
  c.width = Math.ceil((right - left + 2 * ROUND) * DRAWN); c.height = Math.ceil((bottom - top + 2 * ROUND) * DRAWN); pen.fillRect(0, 0, c.width, c.height); pen.globalCompositeOperation = 'lighter'; pen.setTransform(kx, 0, 0, ky, ROUND * DRAWN - v.x * kx, ROUND * DRAWN - v.y * ky);
  pen.fillStyle = '#f00'; { const p = new Path2D(drawing.querySelector(':scope > path').getAttribute('d')); pen.fill(p, 'evenodd'); pen.strokeStyle = '#f00'; pen.lineWidth = .7 * (kind === 'tall' ? 4 : 1); pen.stroke(p); } pen.fillStyle = '#0f0'; for (const p of nav.querySelectorAll(`.nav-drawing a .${kind} path`)) pen.fill(new Path2D(p.getAttribute('d'))); return c;
}

async function water() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;
  canvas.className = 'cv-live'; canvas.setAttribute('aria-hidden', 'true');
  // the water in the navbar: one canvas for the bar, and one that is as large as the window, for the open menu on phones
  const page1 = name => { const c = document.createElement('canvas'); c.className = name; c.setAttribute('aria-hidden', 'true'); return [c, c.getContext('2d', { alpha: false })]; }, front = page1('nav-water'), sea = page1('nav-water nav-sea');
  let menu = false, [copy, pen] = front;
  let shown = lit; const [scene, colours, forms] = await Promise.all([picture(`${HERE}${shown}-1920.webp`), picture(HERE + 'leaves.webp'), picture(HERE + 'leaves-form.webp')]);          // shown: day or night on the canvas
  const b = bar(gl, colours, forms), sheet1 = p => b.texture(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, p, 0, 0, true), behind = { [shown]: sheet1(scene) }, float = leaves(nav, colours, forms, () => go());
  const loops = Object.fromEntries(['wide', 'tall'].map(kind => { const p = nav.querySelector(`.nav-drawing a[href="/CurriculumVitae/"] .${kind} path`), all = p.getTotalLength(); return [kind, Array.from({ length: b.LOOP }, (_, i) => { const q = p.getPointAtLength(all * i / b.LOOP); return [q.x, q.y]; })]; }));          // the loop of the open page, in px of the drawing
  nav.prepend(front[0], sea[0], ...float.elements);
  let s, pool, laid, drawn, STRIP, W, H, k, fine, flow = null, runs = false;                 // s: where everything lies in the bar; pool: its surface; k: pixels of the canvas for one CSS pixel; fine: the same for the pool, which is drawn finer than the screen so that thin glints are smooth
  const live = () => runs && !!flow, still = matchMedia('(prefers-reduced-motion: reduce)');

  const sheet = (w, h, old) => { if (old && old.w === w && old.h === h) return old; drop(old); const t = b.texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const drop = old => { if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); } return null; }, fit = (c, w, h) => { w = Math.round(w); h = Math.round(h); if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; };          // fit: a canvas that gets a new size is empty
  let fineBar, above, coarse = null;                                     // the pool; the river behind it; the river, where this computer cannot draw it in full detail

  // how much work this computer can do: [detail of the foam, detail of the river, the pool is drawn in every picture (1) or in every second one (2)].
  // It starts high and steps down when pictures come too slowly
  const LEVELS = [[1, 1, 1], [1, 1, 2], [.75, 1, 2], [.75, .8, 2], [.5, .66, 2]]; let level = 0, old = 0;           // old: pictures since the navbar was drawn
  // the large pool in the menu on phones: how many pixels it may have. Where even the smallest number is too much, its water stands still
  const SEA = [1.5e6, 1e6, .6e6]; let depth = 0, rests = false;

  function lay() {                                                       // where everything lies, for this size of the window
    menu = opened(); [copy, pen] = menu ? sea : front; const kind = menu && UPRIGHT.matches ? 'tall' : 'wide', drawing = linesOf(kind);
    W = nav.clientWidth; H = innerHeight; copy.style.height = ''; STRIP = Math.round(copy.getBoundingClientRect().height); copy.style.height = STRIP + 'px'; k = Math.min(devicePixelRatio || 1, Math.max(1, 2880 / W)); if (menu) k = Math.min(k, Math.sqrt(SEA[depth] / (W * STRIP))); const less = live() ? LEVELS[level][1] : 1;
    fit(canvas, W * k, (live() ? H : STRIP) * k); fit(copy, W * k, STRIP * k); fine = less < 1 ? Math.max(1, k * less) : Math.max(k, Math.min(1.5, 1.25 * k, 3200 / W)); fineBar = sheet(Math.round(W * fine), Math.round(STRIP * fine), fineBar);
    if (live()) { above = sheet(Math.round(W * k * less), Math.round((STRIP + BELOW) * k * less), above); coarse = less < 1 ? sheet(above.w, Math.round(H * k * less), coarse) : drop(coarse); }
    const lines = PHONE.matches && !menu ? [0, 0, 0, 0] : boxOf(drawing), [left, top, right, bottom] = lines, wide = right - left, now = [W, STRIP, k, ...lines].map(v => v.toFixed(1)).join() + kind + menu;          // (on phones the bar itself has no drawing)
    if (now === laid) return; laid = now;                                // the same width: water and leaves just go on
    // the pool: its box comes from cv_navbar.css (.nav-pool). Beside the drawing it is less deep
    s = { size: [W, STRIP], bar: [basin.offsetLeft, basin.offsetTop, basin.offsetLeft + basin.offsetWidth, basin.offsetTop + basin.offsetHeight], dip: wide && !menu ? [(left + right) / 2, wide * .69, wide * .047, 0] : [W / 2, W, 0, 0], round: menu ? 46 : 1e4, night: +(shown === 'night'), time: 0, leaf: [], float: [], lean: [],
      place: wide ? [left - ROUND, top - ROUND, wide + 2 * ROUND, bottom - top + 2 * ROUND] : [-9, -9, 1, 1], fine: DRAWN };
    const v = drawing.viewBox.baseVal; s.loop = loops[kind].map(([x, y]) => wide ? [left + (x - v.x) * wide / v.width, top + (y - v.y) * (bottom - top) / v.height] : [-999, -999]);
    s.open = [0, 1].map(i => Math.min(...s.loop.map(p => p[i]))).concat([0, 1].map(i => Math.max(...s.loop.map(p => p[i])) + .5));
    // some drops beside it. [how far from the left, how far under the edge, how large]
    s.beads = [[.052, 13, 9], [.0615, 10, 4], [.19, 11, 5.5], [.262, 13, 8], [.271, 8, 3], [.735, 12, 6.5], [.862, 13, 9.5], [.871, 8, 4], [.955, 12, 6]].map(([x, y, r]) => [x * W, edges(s, x * W)[1] + y, r]).map(q => q[1] + q[2] < STRIP - 14 ? q : [-99, -99, 1]);
    if (drawn !== lines.join() + kind) { drawn = lines.join() + kind; b.drawing(wide ? picture1(lines, kind) : null); }
    pool = surface(s); float.lay(s, pool, wide ? kind === 'tall' ? leavesUpright(lines) : leaves3(W, lines, s.bar[3]) : Array(3).fill([-500, 0, 0, 1]), words(), () => still.matches); float.step(0, pool, true); float.tell();
  }
  const map = () => { const w = document.documentElement.clientWidth, z = Math.max(w / 16, H / 9); return [(w - 16 * z) / 2, (H - 9 * z) / 2, 16 * z, 9 * z]; };

  function move(dt) { float.step(dt, pool, still.matches); if (!still.matches) pool.step(dt, s.time += dt); float.tell(); }

  function draw(running) {                                               // running: called by the loop below. Then the navbar may rest in this picture. It does so when the river has more to work out (flow.late is 0)
    if (way.length) arrive(); const rest = running && live() && LEVELS[level][2] > 1 && !float.busy && !flow.late && old < 1; old = rest ? old + 1 : 0;
    if (live()) {
      const view = coarse ? [coarse.w, coarse.h] : [canvas.width, canvas.height], [w, h] = view, z = w / W, r = card.getBoundingClientRect(), y0 = Math.floor(STRIP * z) - (coarse ? 3 : 0);          // z: pixels of the river for one CSS pixel. An enlarged river begins a little under the pool, or its first row would be dark
      if (!rest) flow.draw(view, { to: above.f, tall: above.h });
      // nothing is drawn where the CV covers it (with a margin above and below, for fast scrolling: wide, but not at the top of the page, where the CV cannot move down)
      const c0 = Math.round((r.left + 14) * z), c1 = Math.round((r.right - 14) * z), d0 = Math.min(h, Math.max(y0, Math.round((r.top + 40 + Math.min(130, scrollY)) * z))), d1 = Math.max(d0, Math.min(h, Math.round((r.bottom - 170) * z)));
      const parts = [[0, y0, w, d0 - y0], [0, d0, c0, d1 - d0], [c1, d0, w - c1, d1 - d0], [0, d1, w, h - d1]]; flow.draw(view, { parts, to: coarse && coarse.f, tall: h });
      if (coarse) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, coarse.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); const x = canvas.width / w, y = canvas.height / h; for (const [a, t, c, d] of parts) if (c > 0 && d > 0) gl.blitFramebuffer(a, h - t - d, a + c, h - t, Math.round(a * x), Math.round((h - t - d) * y), Math.round((a + c) * x), Math.round((h - t) * y), gl.COLOR_BUFFER_BIT, gl.LINEAR); }
      if (!rest) b.draw(s, pool, above.t, [0, above.h / z, W, -above.h / z], fine, fineBar.f, 1);
    } else b.draw(s, pool, behind[shown], map(), fine, fineBar.f);
    const h = copy.height; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fineBar.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, fineBar.w, fineBar.h, 0, canvas.height - h, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    if (running && live() && cost > 5) { if (!rest) send(); }
    else if (!rest) { const t = performance.now(); pen.drawImage(canvas, 0, 0, canvas.width, h, 0, 0, canvas.width, h); if (running && live()) cost += (performance.now() - t - cost) * .1; forget(); } float.draw();
  }
  // The strip comes into the navbar with drawImage. For that Firefox waits until the chip has finished the whole picture (cost: milliseconds). Where this
  // takes long, only the strip is fetched, and without waiting: it arrives one or two pictures later
  let cost = 0, flat = null, way = [];
  function forget() { for (const { ready, box } of way) { gl.deleteSync(ready); gl.deleteBuffer(box); } way = []; }
  function arrive() {                                                    // at the start of a picture, when the chip has nothing else to do
    if (flat.w !== copy.width || flat.h !== copy.height) return forget(); if (gl.getSyncParameter(way[0].ready, gl.SYNC_STATUS) !== gl.SIGNALED) return;
    const { ready, box } = way.shift(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, flat.px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteSync(ready); gl.deleteBuffer(box); pen.putImageData(new ImageData(flat.px, flat.w, flat.h), 0, 0);
  }
  function send() {
    if (way.length > 1) return; const w = copy.width, h = copy.height; if (!flat || flat.w !== w || flat.h !== h) { flat = sheet(w, h, flat); flat.px = new Uint8ClampedArray(w * h * 4); }
    const box = gl.createBuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fineBar.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.f); gl.blitFramebuffer(0, 0, fineBar.w, fineBar.h, 0, h, w, 0, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat.f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); way.push({ ready: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), box }); gl.flush();
  }

  const small = () => innerWidth <= 680 || (navigator.connection && navigator.connection.saveData);
  async function start() {
    if (flow || runs || still.matches || small() || document.documentElement.dataset.river === 'slow') return; runs = true;
    const { river } = await import('./river/river.js?v=5'), size = innerWidth * (devicePixelRatio || 1) > 2100 ? 2880 : 1920;
    let has = shown; const r = await river(gl, HERE, { size, theme: has }); if (!r) return;
    for (let i = 0; i < 48; i++) { r.step(1 / 60); if (i % 8 === 7) await new Promise(requestAnimationFrame); }       // the waves need a moment to build up
    while (has !== shown) { has = shown; await r.ready(has); r.light = has; }           // the switch was used in the meantime
    flow = r; if (!runs) return; place.append(canvas); lay(); draw(); requestAnimationFrame(() => canvas.classList.add('runs')); go();
    setTimeout(() => float.open(), 600);                                 // ready for the first leaf that is picked up
  }
  // one loop for everything. It goes on while the river runs, or while there is something to see in the bar
  let last = 0, usual = 16, ran = 0, calm = false, pictures = 0, again = 2, turning = false, hold = false;
  function go() { last = ran = 0; calm = false; usual = 16; if (!turning) { turning = true; requestAnimationFrame(turn); } }
  function turn(t) {
    if (!live() && !float.busy && (still.matches || !(menu && !rests) && !float.lately)) { turning = false; return; } requestAnimationFrame(turn); if (hold) return last = 0; const d = t - last; if (last && d < (menu && !float.busy ? 28 : 12)) return;                       // 60 pictures a second are enough, and 30 for the slow waves in the menu
    if (last && d < 400) { const dt = Math.min(.034, d / 1000); if (live()) flow.step(dt); move(dt); draw(true); pictures++; usual += (d - usual) * .04; ran += d;
      if (!calm && ran > 1700) { calm = true; usual = 16; }               // the first seconds are always a little uneven
      if (menu && ran > 1700 && usual > 46) { if (depth < SEA.length - 1) { depth++; ran = 0; usual = 30; lay(); draw(); } else rests = true; }
      if (live() && ran > 3200 && usual > (level ? 27 : 20) && level < LEVELS.length - 1) change(Math.min(LEVELS.length - 1, level + (usual > 45 ? 2 : 1)));
      else if (live() && ran > 3200 && usual > 60) { document.documentElement.dataset.river = 'slow'; stop(); }
      else if (live() && ran > 3e4 && usual < 18.5 && level > 0 && again-- > 0) change(level - 1); }                                    // perhaps the computer was only busy for a moment: try the finer picture again, twice at most
    last = t; }
  function change(to) { level = to; ran = 0; calm = false; usual = 16; flow.fine = LEVELS[level][0]; lay(); draw(); }
  function stop() { runs = false; canvas.classList.remove('runs'); setTimeout(() => { if (!runs) { lay(); draw(); } }, 1000); }             // back to the still picture; the bar follows when the river has faded out

  // from day to night and back. What the other light needs is fetched as soon as the mouse comes to the switch. A photo of the old canvas lies on the new one and fades out
  const fetchLight = async t => { const p = behind[t] ? 0 : picture(`${HERE}${t}-1920.webp`).then(p => { behind[t] ||= sheet1(p); if (shown === t && !live()) draw(); }); if (live() && p) p.catch(() => 0); else await p; if (flow) await flow.ready(t); };          // the flowing river need not wait for the still picture
  const photo = (of, name) => { const c = document.createElement('canvas'); c.width = of.width; c.height = of.height; c.getContext('2d', { alpha: false }).drawImage(of, 0, 0); c.className = name; c.style.height = of.style.height; c.setAttribute('aria-hidden', 'true'); of.after(c); return c; };
  relight = async () => { const to = lit; if (to === shown) return; try { await fetchLight(to); } catch (e) { return console.warn('The light cannot change:', e.message); } if (to !== lit || to === shown) return;           // the switch was used again meanwhile
    draw(); const old = [photo(copy, copy.className)]; if (live()) old.push(photo(canvas, 'cv-was')); shown = to; s.night = +(to === 'night'); if (flow) flow.light = to; draw(); old.forEach(leave); };
  nav.querySelector('.theme-toggle').addEventListener('pointerenter', () => { fetchLight(lit === 'day' ? 'night' : 'day').catch(() => 0); });

  lay(); draw(); relight(); requestAnimationFrame(() => nav.classList.add('wet'));
  new MutationObserver(() => { if (opened() === menu) return; lay(); draw(); if (menu) go(); }).observe(document.documentElement, { attributeFilter: ['class'] });          // the menu on phones is opened or closed
  let wait; addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { lay(); draw(); if (!flow) start(); }); });
  still.addEventListener('change', () => { if (still.matches) stop(); else if (flow) { runs = true; lay(); draw(); canvas.classList.add('runs'); go(); } else start(); });
  canvas.addEventListener('webglcontextlost', () => { runs = false; canvas.classList.remove('runs'); nav.classList.remove('wet'); });
  window.cvRiver = { get level() { return level; }, set level(v) { change(v); }, get ms() { return usual; }, get drawn() { return pictures; }, get flowing() { return live(); }, get light() { return shown; }, get leaves() { return float.all; }, get pool() { return pool; }, clear: float.clear,          // for looking into it from the console
    set hold(v) { hold = v; }, more(n, dt = 1 / 60) { while (n--) { if (live() && n < 60) flow.step(dt); move(dt); } draw(); } };                          // stops the time, and goes on step by step (river_source/checks/leaf.py)
  // the river comes after everything else on the page
  if (document.readyState !== 'complete') await new Promise(f => addEventListener('load', f, { once: true })); start().catch(e => { runs = false; console.warn('The river stays still:', e.message); });
}
document.fonts.ready.then(water).catch(e => console.warn('The navbar stays simple:', e.message));
