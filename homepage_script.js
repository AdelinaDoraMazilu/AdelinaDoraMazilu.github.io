// ── THE FOREST BEHIND THE HOMEPAGE ──
// The still picture is in /homepage_style.css (--forest), once behind the whole page and once as a strip in the navbar. This script
//   1. lets the day fade into the night, and back, when the light/dark switch is used
//   2. lets the wind blow: gusts run through the trees, the leaves flutter, by day clouds drift by, by night the stars twinkle (/homepage_forest/forest.js)
//   3. lets the same wind blow through the navbar, the name and the light/dark switch, with three ginkgo leaves that can be picked up (/homepage_forest/breeze.js)
// The moving forest lies on a canvas exactly on top of the still picture, and fades in when everything is there. Where the page has been scrolled, its
// upper strip is copied into the navbar, so that photo and cards vanish behind the bar.
// Everything stays still for visitors who asked for less movement, when saving data, and on computers that are too slow. On phones the forest is still, and the wind blows only through the navbar and its menu.
const root = document.documentElement, nav = document.querySelector('.site-nav'), place = document.querySelector('.forest'), scene = place.querySelector('.forest-picture'), strip = nav.querySelector('.nav-forest'), knob = nav.querySelector('.theme-toggle'), moon = document.querySelector('.flip-back img');
const look = name => getComputedStyle(root).getPropertyValue(name).trim(), address = value => new URL(value.match(/url\(["']?([^"')]+)/)[1], location).href, load = url => { const i = new Image(); i.src = address(url); return i.decode().catch(() => 0); };
const now = () => root.dataset.theme === 'light' ? 'day' : 'night', leave = old => { old.getBoundingClientRect(); old.classList.add('goes'); setTimeout(() => old.remove(), 900); };

// ── day and night ──
// The switch (/scripts.js) changes data-theme, and with it the style changes the picture. So that nothing jumps, the old picture stays on top until the new one is there, and then fades out
let shown = look('--forest'), relight = () => {}, breath = () => {}; const frame = document.querySelector('meta[name=theme-color]');          // breath: gives the wind in the navbar the light of the forest behind it; frame: the color of the address bar on phones
new MutationObserver(async () => {
  frame.content = frame.dataset[root.dataset.theme];
  const old = shown; shown = look('--forest'); if (old === shown) return; relight();
  const was = [...document.querySelectorAll('.forest-picture:not(.was)')].map(p => { const c = p.cloneNode(); c.classList.add('was'); c.style.backgroundImage = old; p.after(c); return c; });
  await load(shown); was.forEach(leave); if (!forestTime) breath();
}).observe(root, { attributeFilter: ['data-theme'] });
addEventListener('resize', () => { shown = look('--forest'); });
// the other light is fetched as soon as the mouse comes to the switch
knob.addEventListener('pointerenter', () => { load(look(now() === 'day' ? '--forest-night' : '--forest-day')); });

// ── the photo ──
// With a mouse it turns while the mouse is over it (homepage_style.css). With a finger: a tap turns it to the moon, the next tap turns it back
const card = document.querySelector('.flip-wrap'), fingers = matchMedia('(hover: none)');
card.addEventListener('click', () => { if (fingers.matches) card.classList.toggle('turned'); }); fingers.addEventListener('change', () => card.classList.remove('turned'));

// ── the clock ──
// One for everything that moves, so that the forest and the wind in the navbar always change together: about 60 pictures a second, evenly, on every screen
const parts = new Set(); let ticking = false, tick = 16.7, seen = 0, last = 0, forestTime = null;          // tick: from one picture of the screen to the next (240 a second on fast screens); forestTime: the time in the forest, while the wind blows there
function beat(t) {
  if (!parts.size) { ticking = false; return; } requestAnimationFrame(beat); const gone = Math.min(40, t - seen); if (seen && gone > 2) tick += (gone - tick) * (gone < tick ? .2 : .002); seen = t;
  if (last && t - last < 16.7 - tick / 2) return; const d = last ? t - last : 0; last = t; for (const p of parts) p(d, t);
}
const join = p => { parts.add(p); if (!ticking) { ticking = true; seen = last = 0; requestAnimationFrame(beat); } };

// ── the wind ──
const still = matchMedia('(prefers-reduced-motion: reduce)'), tall = matchMedia('(max-aspect-ratio: 1/1)'), phone = matchMedia('(max-width: 680px), (max-height: 480px) and (max-width: 1024px)');          // phone: the same as in homepage_navbar.css
const sparing = () => !!(navigator.connection && navigator.connection.saveData), small = () => phone.matches || sparing();
async function blow() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false }); if (!gl) return;
  const copy = document.createElement('canvas'), pen = copy.getContext('2d', { alpha: false }); canvas.className = 'forest-live'; canvas.setAttribute('aria-hidden', 'true');
  const { forest } = await import('/homepage_forest/forest.js?v=1'), f = await forest(gl, now(), scene.getBoundingClientRect().width * (tall.matches ? 1707 / 760 : 1) * (devicePixelRatio || 1) > 2150 ? 2880 : 1920);          // the forest for sharp screens is finer (the whole picture is so many px wide)
  if (!f) return;
  while (f.light !== now()) { const to = now(); await f.ready(to); f.light = to; }          // the switch was used in the meantime

  // how fine the picture is drawn, compared with the screen. It starts high and steps down when pictures come too slowly
  const LEVELS = [1, .8, .66, .5]; let level = 0, runs = false, map, W, H, k, bar;
  function lay() {
    W = root.clientWidth; H = place.clientHeight; k = Math.min(devicePixelRatio || 1, Math.max(1, 2880 / W)) * LEVELS[level]; bar = strip.offsetHeight; for (const [c, w, h] of [[canvas, W * k, H * k], [copy, W * k, bar * k]]) { const x = Math.round(w), y = Math.round(h); if (c.width !== x || c.height !== y) { c.width = x; c.height = y; } }          // (H: on tablets the forest reaches behind the address bar)
    // where the still picture lies in the window. In windows that are higher than wide it is turned by a quarter (homepage_style.css)
    const r = scene.getBoundingClientRect(), x = 2 / W, y = -2 / H; let s; if (tall.matches) { s = r.width / 760; map = [0, s * y, -s * x, 0, (r.left + 845 * s) * x - 1, (r.top - 453.5 * s) * y + 1]; } else { s = r.width / 1707; map = [s * x, 0, 0, s * y, r.left * x - 1, r.top * y + 1]; }
  }

  // the strip in the navbar: only needed when something can be behind the bar. At the top of the page the navbar is see-through instead
  let soon = 0, under = null; const hint = () => { soon = performance.now() + 800; }; for (const e of ['wheel', 'keydown', 'pointerdown', 'touchstart']) addEventListener(e, hint, { passive: true });
  function draw() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); f.draw(map); const need = scrollY > 0 || performance.now() < soon;
    if (need) { const h = copy.height; pen.drawImage(canvas, 0, 0, canvas.width, h, 0, 0, canvas.width, h); } if (need !== under) { under = need; nav.classList.toggle('see-through', !need); }
  }
  // by day the clouds pass in front of the moon behind the photo: a drawing of the moon takes its place, and what the clouds hide is taken away from it.
  // Only while the back of the photo is towards us (Safari may show a drawing through the back of a turned card)
  const disc = document.createElement('canvas'), brush = disc.getContext('2d'), cloth = document.createElement('canvas'), thread = cloth.getContext('2d'); disc.className = 'moon-live'; disc.setAttribute('aria-hidden', 'true'); moon.after(disc); let veiled = false, often = 0; card.addEventListener('transitionrun', () => { often = performance.now() + 900; });
  function cloudy() {
    const on = runs && f.light === 'day' && moon.complete && moon.naturalWidth > 0 && moon.src.endsWith(moon.dataset.srcLight) && new DOMMatrix(getComputedStyle(card.firstElementChild).transform).m11 < 0; if (on !== veiled) { veiled = on; moon.style.visibility = on ? 'hidden' : ''; disc.style.display = on ? 'block' : 'none'; } if (!on) return;
    const wide = disc.clientWidth, n = Math.max(2, Math.round(wide * (devicePixelRatio || 1))), r = card.getBoundingClientRect(), [a, b, c, d, x, y] = map, u = (r.left + r.width / 2) / W * 2 - 1 - x, v = 1 - (r.top + r.height / 2) / H * 2 - y, q = a * d - b * c;          // where the moon stands in the still picture
    if (cloth.width !== n) { cloth.width = cloth.height = n; disc.width = disc.height = n * 2; } thread.putImageData(f.clouds((d * u - c * v) / q, (a * v - b * u) / q, wide / Math.sqrt(Math.abs(q) * W * H / 4), n), 0, 0);
    const part = moon.naturalWidth * wide / moon.clientWidth, edge = (moon.naturalWidth - part) / 2; brush.setTransform(1, 0, 0, 1, 0, 0); brush.imageSmoothingQuality = 'high'; brush.globalCompositeOperation = 'copy'; brush.drawImage(moon, edge, edge, part, part, 0, 0, n * 2, n * 2);
    brush.globalCompositeOperation = 'destination-out'; brush.translate(n, n); if (tall.matches) brush.rotate(Math.PI / 2); brush.drawImage(cloth, -n, -n, n * 2, n * 2);
  }

  // one picture. busy: something else is being worked out just now, so slow pictures say nothing about this computer
  let usual = 16, ran = 0, calm = false, pictures = 0, again = 2, hold = false, busy = 0, late = 0;          // late: for how long it has been too slow without a break (a single hiccup does not count)
  const afresh = () => { ran = late = 0; calm = false; usual = 16; };
  function turn(d, t) {
    if (!hold && d > 0 && d < 400) { f.step(Math.min(.034, d / 1000)); draw(); if (pictures++ % 3 === 0 || t < often) cloudy(); usual += (d - usual) * .04; ran += d; late = usual > (level ? 27 : Math.min(24, Math.max(20, Math.ceil(16.7 / tick - .5) * tick * 1.2))) ? late + d : 0;
      if (busy) afresh(); else if (!calm && ran > 1700) { calm = true; usual = 16; }               // the first seconds are always a little uneven
      else if (late > 1200 && ran > 3200 && level < LEVELS.length - 1) change(Math.min(LEVELS.length - 1, level + (usual > 45 ? 2 : 1)));
      else if (late > 1200 && ran > 3200 && usual > 60) { root.dataset.forest = 'slow'; stop(); }
      else if (ran > 3e4 && usual < 18.5 && level > 0 && again-- > 0) change(level - 1); }          // perhaps the computer was only busy for a moment: try the finer picture again, twice at most
  }
  function change(to) { level = to; afresh(); lay(); draw(); }
  function run() { if (runs || still.matches || small() || root.dataset.forest === 'slow') return; runs = true; lay(); draw(); canvas.classList.add('runs'); copy.classList.add('runs'); afresh(); forestTime = () => f.air.time; join(turn); }
  function stop() { runs = false; parts.delete(turn); forestTime = null; for (const c of [canvas, copy]) c.classList.remove('runs'); nav.classList.remove('see-through'); under = null; cloudy(); }          // back to the still picture

  // from day to night and back. A photo of the old canvas lies on the new one and fades out
  const photo = of => { const c = document.createElement('canvas'); c.width = of.width; c.height = of.height; c.getContext('2d', { alpha: false }).drawImage(of, 0, 0); c.className = 'forest-live runs was'; c.setAttribute('aria-hidden', 'true'); of.after(c); return c; };
  const fetchLight = to => { busy++; return f.ready(to).finally(() => { busy--; }); };
  relight = async () => { const to = now(); if (to === f.light) return; try { await fetchLight(to); } catch (e) { stop(); root.dataset.forest = 'slow'; breath(); return console.warn('The light cannot change:', e.message); } if (to !== now() || to === f.light) return;          // the switch was used again meanwhile
    if (!runs) { f.light = to; return; } draw(); const old = [photo(canvas), photo(copy)]; f.light = to; draw(); cloudy(); old.forEach(leave); breath(); };
  knob.addEventListener('pointerenter', () => { fetchLight(now() === 'day' ? 'night' : 'day').catch(() => 0); });

  copy.className = 'forest-live'; copy.setAttribute('aria-hidden', 'true'); place.append(canvas); strip.append(copy); lay(); draw(); await new Promise(requestAnimationFrame); run();
  let wait; addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { if (small()) stop(); else if (runs) { lay(); draw(); } else run(); }); });
  still.addEventListener('change', () => still.matches ? stop() : run());
  canvas.addEventListener('webglcontextlost', () => { stop(); root.dataset.forest = 'slow'; });
  window.homeForest = { get level() { return level; }, set level(v) { change(v); }, get ms() { return usual; }, get drawn() { return pictures; }, get runs() { return runs; }, get light() { return f.light; }, f, set hold(v) { hold = v; }, at(t) { hold = true; while (f.air.time < t) f.step(1 / 60); draw(); cloudy(); } };          // for looking into it from the console (homepage_forest_source/checks)
}

// ── the wind in the navbar ──
async function navbar() {
  const { breeze } = await import('/homepage_forest/breeze.js?v=4'), air = await breeze(nav, { dark: now() === 'night' }); if (!air) return; let hold = false, usual = 16, slow = 0, asked = false, soon;
  function part(d) {
    if (hold || !d || d > 400) return; air.step(Math.min(.034, d / 1000), forestTime ? forestTime() : air.T + 4); air.draw(); usual += (d - usual) * .04; slow = usual > 45 ? slow + d : 0; if (slow > 4000 && !forestTime) { root.dataset.breeze = 'slow'; lay(); }
  }
  // the threads and leaves stand still for visitors who asked for less movement. The leaves can still be carried somewhere else
  function lay() {
    const rests = still.matches || root.dataset.breeze === 'slow', other = air.lay(); if (rests && (other || !air.still)) { air.still = false; for (let i = 0; i < 240; i++) air.step(1 / 60, 4 + i / 60); } air.still = rests; air.draw(); air.show(true); if (rests) parts.delete(part); else join(part);
    clearTimeout(soon); if (phone.matches) soon = setTimeout(() => air.prepare().catch(() => 0), 900);          // (the wind in the menu, for when it is opened)
  }
  air.arrived = lay; air.wake = () => { if (air.still && !asked) { asked = true; requestAnimationFrame(() => { asked = false; air.step(.016, 9); air.draw(); if (air.busy) air.wake(); }); } };
  breath = () => air.light(now() === 'night'); breath(); lay(); let wait; const again = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(lay); }; addEventListener('resize', again); new MutationObserver(again).observe(root, { attributeFilter: ['style'] }); addEventListener('load', lay); still.addEventListener('change', lay); air.canvas.addEventListener('webglcontextlost', () => { parts.delete(part); air.show(false); });
  new MutationObserver(lay).observe(document.getElementById('navHamburger'), { attributeFilter: ['class'] });          // the menu on phones is opened or closed
  window.homeBreeze = { air, get ms() { return usual; }, set hold(v) { hold = v; }, at(t, dt = 1 / 60) { hold = true; const n = Math.round(t / dt); for (let i = 0; i < n; i++) air.step(dt, air.T + 4); air.draw(); } };          // for looking into it from the console
}
let aired = false; const start = () => { if (aired || sparing()) return; aired = true; navbar().catch(e => console.warn('No wind in the navbar:', e.message)); }; start(); addEventListener('resize', start);

// the forest comes after everything else on the page
let tried = false; const begin = () => { if (tried || still.matches || small()) return; tried = true; blow().catch(e => console.warn('The forest stays still:', e.message)); };
if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true }); addEventListener('resize', begin); still.addEventListener('change', begin);
