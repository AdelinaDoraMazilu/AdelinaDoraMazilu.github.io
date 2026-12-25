// ── THE SCENE OF THE CV PAGE ──
// Behind the CV is a still picture of the river (cv_style.css, --cv-scene). This script
//   1. turns the navbar into water: you look through it at the river behind (/CurriculumVitae/river/bar.js)
//   2. lets three ginkgo leaves float on it, that can be picked up and put down (/CurriculumVitae/river/leaves.js)
//   3. lets the river flow and the trees sway in the wind (/CurriculumVitae/river/river.js)
//   4. lets the day fade into the night, and back, when the light/dark switch is used
// Everything is drawn on one canvas (.cv-live). Its upper strip is copied into the navbar, which lies above the CV.
// Without WebGL the navbar keeps its simple look from cv_navbar.css. Everything stays still for visitors who asked for less
// movement and on phones. When saving data, or on a computer that is too slow for the river, only the navbar moves, when a leaf is touched.
import { bar, surface } from './river/bar.js?v=4';
import { leaves } from './river/leaves.js?v=2';

const HERE = '/CurriculumVitae/river/', nav = document.querySelector('.site-nav'), open = document.getElementById('navHighlight'), list = nav.querySelector('ul'), card = document.querySelector('.cv-card'), place = document.querySelector('.cv-scene');
const STRIP = 122, TOP = 10, TALL = 76, BELOW = 40, FINE = 1.6;                       // CSS pixels: the strip that is drawn, where the water lies in it (same numbers in cv_navbar.css), and how much river is needed under the strip
const LEAF = 80;                                                                     // how large a leaf is, with its stem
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

// where the leaves lie at first: between the name and the links, and between the links and the light/dark switch
function leaves3(W, links) {
  const box = q => nav.querySelector(q).getBoundingClientRect(), name = box('.nav-brand'), knob = box('.theme-toggle'), end = W > 1700 || !links.width ? links.right : box('.nav-right a:last-child').right + 10, y = TOP + 37, room = 84;
  const left = [name.width ? name.right : 24, links.left], right = [end, knob.left], fits = ([a, b]) => Math.max(0, Math.floor((b - a) / room)), n = links.width ? Math.min(1, fits(left)) : 0, m = links.width ? Math.min(3 - n, fits(right), W > 1700 ? 3 : 2) : 0;
  const at = ([a, b], f) => a + (b - a) * f, none = [-500, y, 0, 1], x = [n ? at(left, n && W > 1420 ? .62 : .5) : m > 2 ? at(right, .82) : 0, m > 0 ? at(right, m > 1 ? (m > 2 ? .18 : .30) : .5) : 0, m > 1 ? at(right, m > 2 ? .50 : .72) : 0];
  return [[x[0], y + 1, 1.95, LEAF], [x[1], y - 1, -.85, LEAF * .94], [x[2], y, 2.6, LEAF * .94]].map(f => f[0] ? f : none);
}
// where a leaf may stay later on: [from, to] for its middle, so that it does not lie on a word or on the switch
function free(W) {
  const room = 36, words = [...nav.querySelectorAll('.nav-brand, ul a, .theme-toggle')].map(e => e.getBoundingClientRect()).filter(r => r.width).sort((a, b) => a.left - b.left), out = []; let from = 12;
  for (const r of [...words, { left: W - 12, right: W }]) { const a = from + room, b = r.left - room; if (b > a) out.push([a, b]); else if (b > a - 16) out.push([(a + b) / 2, (a + b) / 2]); from = Math.max(from, r.right); }
  return out;
}

async function water() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;
  canvas.className = 'cv-live'; canvas.setAttribute('aria-hidden', 'true');
  const copy = document.createElement('canvas'), pen = copy.getContext('2d', { alpha: false }); copy.className = 'nav-water'; copy.setAttribute('aria-hidden', 'true');
  let shown = lit; const [scene, colours, forms] = await Promise.all([picture(`${HERE}${shown}-1920.webp`), picture(HERE + 'leaves.webp'), picture(HERE + 'leaves-form.webp')]);          // shown: day or night on the canvas
  const b = bar(gl, colours, forms), sheet1 = p => b.texture(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, p, 0, 0, true), behind = { [shown]: sheet1(scene) }, float = leaves(nav, colours, forms, () => go());
  let s, pool, laid, W, H, k, flow = null, runs = false;                 // s: where everything lies in the bar; pool: its surface; k: pixels of the canvas for one CSS pixel
  const live = () => runs && !!flow, still = matchMedia('(prefers-reduced-motion: reduce)');

  const sheet = (w, h, old) => { if (old && old.w === w && old.h === h) return old; if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); } const t = b.texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  let fineBar, above;                                                    // the navbar, drawn finer than the screen so that thin glints are smooth; the river behind it

  // how much work this computer can do: [detail of the foam, detail of the picture, the navbar is drawn in every picture (1) or in every second one (2)].
  // It starts high and steps down when pictures come too slowly
  const LEVELS = [[1, 1, 1], [1, 1, 2], [.75, 1, 2], [.75, .8, 2], [.5, .66, 2]]; let level = 0, old = 0;           // old: pictures since the navbar was drawn

  function lay() {                                                       // where everything lies, for this size of the window
    W = nav.clientWidth; H = innerHeight; k = Math.min(devicePixelRatio || 1, Math.max(1, 2880 / W)) * (live() ? LEVELS[level][1] : 1);
    canvas.width = Math.round(W * k); canvas.height = Math.round((live() ? H : STRIP) * k); copy.width = canvas.width; copy.height = Math.round(STRIP * k);
    fineBar = sheet(Math.round(W * FINE), Math.round(STRIP * FINE), fineBar); if (live()) above = sheet(canvas.width, Math.round((STRIP + BELOW) * k), above);
    const u = list.getBoundingClientRect(), o = open.offsetWidth ? [u.left + open.offsetLeft - 1, TOP + 15, u.left + open.offsetLeft + open.offsetWidth + 1, TOP + TALL - 15] : [-99, -99, -98, -98], now = [W, ...o].join();
    if (now === laid) return; laid = now;                                // the same width: water and leaves just go on
    s = { size: [W, STRIP], bar: [12, TOP, W - 12, TOP + TALL], open: o, night: +(shown === 'night'), time: 0, leaf: [], float: [], lean: [],
      beads: [[W * .052, 99, 9], [W * .0615, 96, 4], [W * .19, 97, 5.5], [W * .262, 99, 8], [W * .271, 94, 3], [W * .735, 98, 6.5], [W * .862, 99, 9.5], [W * .871, 94, 4], [W * .955, 98, 6]] };
    pool = surface(s); float.lay(s, pool, leaves3(W, u), free(W), () => still.matches); float.step(0, pool, true); float.tell();
  }
  const map = () => { const w = document.documentElement.clientWidth, z = Math.max(w / 16, H / 9); return [(w - 16 * z) / 2, (H - 9 * z) / 2, 16 * z, 9 * z]; };

  function move(dt) { float.step(dt, pool, still.matches); if (!still.matches) pool.step(dt, s.time += dt); float.tell(); }

  function draw(running) {                                               // running: called by the loop below. Then the navbar may rest in this picture. It does so when the river has more to work out (flow.late is 0)
    if (way.length) arrive(); const rest = running && live() && LEVELS[level][2] > 1 && !float.busy && !flow.late && old < 1; old = rest ? old + 1 : 0;
    if (live()) {
      const w = canvas.width, h = canvas.height, r = card.getBoundingClientRect(), y0 = Math.round(STRIP * k);
      if (!rest) flow.draw([w, h], { to: above.f, tall: above.h });
      // nothing is drawn where the CV covers it (with a margin above and below, for fast scrolling: wide, but not at the top of the page, where the CV cannot move down)
      const c0 = Math.round((r.left + 14) * k), c1 = Math.round((r.right - 14) * k), d0 = Math.min(h, Math.max(y0, Math.round((r.top + 40 + Math.min(130, scrollY)) * k))), d1 = Math.max(d0, Math.min(h, Math.round((r.bottom - 170) * k)));
      flow.draw([w, h], { parts: [[0, y0, w, d0 - y0], [0, d0, c0, d1 - d0], [c1, d0, w - c1, d1 - d0], [0, d1, w, h - d1]] });
      if (!rest) b.draw(s, pool, above.t, [0, above.h / k, W, -above.h / k], FINE, fineBar.f, 1);
    } else b.draw(s, pool, behind[shown], map(), FINE, fineBar.f);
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
    if (!live() && !float.busy && (still.matches || !float.lately)) { turning = false; return; } requestAnimationFrame(turn); if (hold) return last = 0; const d = t - last; if (last && d < 12) return;                       // 60 pictures a second are enough
    if (last && d < 400) { const dt = Math.min(.034, d / 1000); if (live()) flow.step(dt); move(dt); draw(true); pictures++; usual += (d - usual) * .04; ran += d;
      if (!calm && ran > 1700) { calm = true; usual = 16; }               // the first seconds are always a little uneven
      if (live() && ran > 3200 && usual > (level ? 27 : 20) && level < LEVELS.length - 1) change(Math.min(LEVELS.length - 1, level + (usual > 45 ? 2 : 1)));
      else if (live() && ran > 3200 && usual > 60) { document.documentElement.dataset.river = 'slow'; stop(); }
      else if (live() && ran > 3e4 && usual < 18.5 && level > 0 && again-- > 0) change(level - 1); }                                    // perhaps the computer was only busy for a moment: try the finer picture again, twice at most
    last = t; }
  function change(to) { level = to; ran = 0; calm = false; usual = 16; flow.fine = LEVELS[level][0]; lay(); }
  function stop() { runs = false; canvas.classList.remove('runs'); setTimeout(() => { if (!runs) { lay(); draw(); } }, 1000); }             // back to the still picture; the bar follows when the river has faded out

  // from day to night and back. What the other light needs is fetched as soon as the mouse comes to the switch. A photo of the old canvas lies on the new one and fades out
  const fetchLight = async t => { const p = behind[t] ? 0 : picture(`${HERE}${t}-1920.webp`).then(p => { behind[t] ||= sheet1(p); if (shown === t && !live()) draw(); }); if (live() && p) p.catch(() => 0); else await p; if (flow) await flow.ready(t); };          // the flowing river need not wait for the still picture
  const photo = (of, name) => { const c = document.createElement('canvas'); c.width = of.width; c.height = of.height; c.getContext('2d', { alpha: false }).drawImage(of, 0, 0); c.className = name; c.setAttribute('aria-hidden', 'true'); of.after(c); return c; };
  relight = async () => { const to = lit; if (to === shown) return; try { await fetchLight(to); } catch (e) { return console.warn('The light cannot change:', e.message); } if (to !== lit || to === shown) return;           // the switch was used again meanwhile
    draw(); const old = [photo(copy, 'nav-water')]; if (live()) old.push(photo(canvas, 'cv-was')); shown = to; s.night = +(to === 'night'); if (flow) flow.light = to; draw(); old.forEach(leave); };
  nav.querySelector('.theme-toggle').addEventListener('pointerenter', () => { fetchLight(lit === 'day' ? 'night' : 'day').catch(() => 0); });

  lay(); draw(); relight(); nav.prepend(copy, ...float.elements); requestAnimationFrame(() => nav.classList.add('wet'));
  let wait; addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { lay(); draw(); if (!flow) start(); }); });
  still.addEventListener('change', () => { if (still.matches) stop(); else if (flow) { runs = true; lay(); draw(); canvas.classList.add('runs'); go(); } else start(); });
  canvas.addEventListener('webglcontextlost', () => { runs = false; canvas.classList.remove('runs'); nav.classList.remove('wet'); });
  window.cvRiver = { get level() { return level; }, set level(v) { change(v); }, get ms() { return usual; }, get drawn() { return pictures; }, get flowing() { return live(); }, get light() { return shown; }, get leaves() { return float.all; }, get pool() { return pool; }, get places() { return free(W); },          // for looking into it from the console
    set hold(v) { hold = v; }, more(n, dt = 1 / 60) { while (n--) { if (live() && n < 60) flow.step(dt); move(dt); } draw(); } };                          // stops the time, and goes on step by step (river_source/checks/leaf.py)
  // the river comes after everything else on the page
  if (document.readyState !== 'complete') await new Promise(f => addEventListener('load', f, { once: true })); start().catch(e => { runs = false; console.warn('The river stays still:', e.message); });
}
document.fonts.ready.then(water).catch(e => console.warn('The navbar stays simple:', e.message));
