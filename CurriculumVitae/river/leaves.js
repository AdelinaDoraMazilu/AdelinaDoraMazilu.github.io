// ── THE LEAVES ON THE NAVBAR ──
// Three ginkgo leaves float on the water (bar.js). The swell rocks them, rings push them, and a slow current carries each one
// to and fro around its own place, never onto a word. A leaf can be picked up, carried anywhere and put down again: it lifts off,
// its shadow moves away from it, a few drops fall, and where it comes down rings run out over the water and rock the other leaves.
// The place where it was put down is its new place. Let go beside the bar it sails back to the water.
// While a leaf is in the air it is drawn on a small canvas of its own (.nav-leaf in cv_navbar.css) that lies above the words.
// All lengths are CSS pixels, all times seconds.
import { inside, edges, tools, LEAFLIGHT, LAMP } from './bar.js?v=5';

const HIGH = 46, NEARER = 1 / 300;                                       // how high a leaf is lifted, and how much larger that makes it
const HOME = 26, ROCK = 1.15, PUSH = 110;                                // the fastest a leaf floats back to its place; how much the water tilts it; how much waves push it
const FAR = 64, UP = 26;                                                 // how far the current carries it from its place, sideways and up or down
const EDGE = .47, ROOM = .50;                                            // a leaf rests with its middle so far from the edge of the water, and from every word (1: as far as the leaf is long)
const BOX = 240;                                                         // the canvas of a leaf in the air, with room for its shadow (same number in cv_navbar.css)

const AIR = `#version 300 es
precision highp float; precision highp sampler2D;
out vec4 o; uniform sampler2D uLeaves, uForm; uniform vec4 uNow, uAir; uniform vec2 uMiddle; uniform vec3 uSun; uniform float uDpr, uEdge, uNight;      // uNow: turned, size, which leaf; uAir: tilt x, tilt y, height, 1 on the water
${LEAFLIGHT}
// where the point p lies on the leaf; a tilted leaf looks narrower from above
vec3 onLeaf(vec2 p) { float t = length(uAir.xy), s = sin(uNow.x), c = cos(uNow.x); if (t > 1e-3) { vec2 d = uAir.xy / t; p += d * dot(d, p) * (sqrt(1. + t * t) - 1.); }
  vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y) / uNow.y + uMiddle + .5; return vec3((q.x + uNow.z) / 3., q.y, step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.)); }
float leafAt(vec2 p, float lod) { vec3 q = onLeaf(p); return q.z * textureLod(uLeaves, q.xy, lod).a; }
void main() {
  vec2 p = (gl_FragCoord.xy / uDpr - ${(BOX / 2).toFixed(1)}) * vec2(1., -1.); float lod = max(0., log2(320. / (uNow.y * uDpr)) - .15); vec3 u = onLeaf(p); vec4 a = u.z * textureLod(uLeaves, u.xy, lod);
  vec2 lean = uAir.xy + p * mix(.0022, .0105, smoothstep(0., 24., uAir.z));           // in the air a leaf is curled a little
  vec3 c = leafLight(a.rgb / max(u.z, .5), textureLod(uForm, u.xy, lod).xyz, uNow.x, lean, uAir.w, 1. - smoothstep(.80, .98, leafAt(p, 2.4)), uSun);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  // its shadow on the words and on the page; in the water of the bar it is drawn by bar.js
  float sh = leafAt(p + uSun.xy / uSun.z * uAir.z * .95, 2.3 + uAir.z * .035) * smoothstep(1., 16., uAir.z) * mix(.20, .38, smoothstep(uEdge - 4., uEdge + 5., p.y));
  o = vec4(c * a.a, a.a + sh * (1. - a.a));
}`;

// the shape of every leaf, read from its picture: its middle, and points on its rim
function shapes(img) {
  const c = document.createElement('canvas'), w = c.width = img.width, n = c.height = img.height, pen = c.getContext('2d', { willReadFrequently: true }); pen.drawImage(img, 0, 0); const px = pen.getImageData(0, 0, w, n).data;
  return [0, 1, 2].map(which => { const at = (x, y) => x >= 0 && y >= 0 && x < n && y < n ? px[((y | 0) * w + which * n + (x | 0)) * 4 + 3] / 255 : 0; let all = 0, mx = 0, my = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = at(x, y); all += a; mx += a * (x + .5); my += a * (y + .5); } mx /= all; my /= all;
    const rim = [], stem = [0, 0]; for (let i = 0; i < 14; i++) { const dx = Math.cos(i / 14 * 6.2832), dy = Math.sin(i / 14 * 6.2832); let far = 0; for (let r = 0; r < n; r++) if (at(mx + dx * r, my + dy * r) > .5) far = r; rim.push([dx * far / n, dy * far / n]); }
    for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) if (at(x, y) > .5 && Math.hypot(x - mx, y - my) > Math.hypot(...stem) * n) { stem[0] = (x - mx) / n; stem[1] = (y - my) / n; }
    return { mx: mx / n - .5, my: my / n - .5, rim: rim.filter(r => Math.hypot(...r) < Math.hypot(...stem) * .8), stem }; });
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, slow = (t, a) => (Math.sin(t * .37 + a) + Math.sin(t * .61 + a * 2.3) + Math.sin(t * .23 + a * 4.1)) / 3;           // wanders slowly between -1 and 1

/** nav: the navbar; colours, forms: the pictures of the leaves; wake: called when somebody touches a leaf */
export function leaves(nav, colours, forms, wake) {
  let s, water, words = [], grid = [], edge = 0, room = 0, time = 0, touched = -99, air = null; const g = [0, 0, 0];
  const all = shapes(colours).map((shape, which) => { const el = document.createElement('canvas'); el.className = 'nav-leaf'; el.setAttribute('aria-hidden', 'true');
    return { ...shape, which, el, pen: el.getContext('2d'), how: 'away', size: 80, x: 0, y: 0, a: 0, z: 0, vx: 0, vy: 0, va: 0, vz: 0, tx: 0, ty: 0, ux: 0, uy: 0, homeX: 0, homeY: 0, rest: 0, show: 0, drips: 0, next: 0, breeze: 3 + which * 2.1, shownX: 0, shownY: 0 }; }), order = [...all];
  const turn = (l, [x, y], k = l.size) => { const c = Math.cos(l.a) * k, n = Math.sin(l.a) * k; return [c * x - n * y, n * x + c * y]; };
  // may a leaf rest here? In the water, and not on a word or on the switch
  const clear = (x, y) => inside(s, x, y) > edge && words.every(([l, t, r, b]) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)) > room);
  const nearest = (x, y) => { if (clear(x, y)) return [x, y]; let best = [x, y], d = 1e9; for (const q of grid) { const f = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (f < d) { d = f; best = q; } } return best; };                // the nearest place where it may
  const land = (x, y) => { const [a, , b] = s.bar; x = clamp(x, a + edge, b - edge); for (let i = 0; i < 9; i++) { const [up, low] = edges(s, x), m = (up + low) / 2; y = clamp(y, Math.min(up + edge, m), Math.max(low - edge, m)); const d = edge - inside(s, x, y); if (d < .5) break; x += Math.sign((a + b) / 2 - x) * d * .6; } return [x, y]; };       // the nearest place in the water, also on a word

  // ── on the water ──
  function floats(l, dt, pool) {
    const c = Math.cos(l.a), n = Math.sin(l.a), m = l.rim.length; let gx = 0, gy = 0, twist = 0, ax = 0, ay = 0, aa = 0;
    for (const [x, y] of l.rim) { const X = (c * x - n * y) * l.size * .7, Y = (n * x + c * y) * l.size * .7; pool.at(l.x + X, l.y + Y, g); gx += g[0] / m; gy += g[1] / m; twist += (Y * g[0] - X * g[1]) / m; }
    // a slow current: to and fro around its place, as far as there is no word in the way. After it has landed a leaf first lies still for a moment
    l.rest = Math.max(0, l.rest - dt); const go = 1 - clamp(l.rest, 0, 1), k = l.which * 2.6 + 1, wx = slow(time * .45, k) * FAR, wy = slow(time * .45, k + 9) * UP; let f = 0; while (f < .95 && clear(l.homeX + wx * (f + .1), l.homeY + wy * (f + .1))) f += .1;
    ax = (clamp((l.homeX + wx * f - l.x) * .32, -HOME, HOME) * go - l.vx) / 1.1; ay = (clamp((l.homeY + wy * f - l.y) * .32, -HOME, HOME) * go - l.vy) / 1.1; aa = (slow(time * .8, k + 5) * .10 - l.va) / 1.2;
    ax -= gx * PUSH; ay -= gy * PUSH; aa += twist * PUSH / 1000;
    // the edge of the water keeps it in, and turns it if it does not fit
    for (const q of [...l.rim, l.stem]) { const soft = q === l.stem ? .12 : 1, X = (c * q[0] - n * q[1]) * l.size, Y = (n * q[0] + c * q[1]) * l.size, x = l.x + X, y = l.y + Y, d = inside(s, x, y) - 5; if (d < 0) { const fx = (inside(s, x + 2, y) - inside(s, x - 2, y)) / 4 * -d * 8 * soft, fy = (inside(s, x, y + 2) - inside(s, x, y - 2)) / 4 * -d * 8 * soft; ax += fx; ay += fy; aa += (X * fy - Y * fx) / 1500; } }
    for (const o of all) if (o !== l && o.how === 'floats') { const dx = l.x - o.x, dy = l.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < 62) { ax += dx / d * (62 - d) * .9; ay += dy / d * (62 - d) * .9; const hx = l.homeX - o.homeX, hy = l.homeY - o.homeY, h = Math.hypot(hx, hy); if (h < 90) { const q = nearest(l.homeX + (h > 1 ? hx / h : l.which - o.which) * dt * 14, l.homeY + (h > 1 ? hy / h : 0) * dt * 14); if (Math.hypot(q[0] - o.homeX, q[1] - o.homeY) > h) [l.homeX, l.homeY] = q; } } }
    l.vx += ax * dt; l.vy += ay * dt; l.va += aa * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.va * dt;
    // now and then the breeze touches it, and it trembles
    l.breeze -= dt; if (l.breeze < 0) { l.breeze = 4 + Math.random() * 6; rings(l, pool, .10 + Math.random() * .10, 15); l.ux += (Math.random() - .3) * .8; l.uy += (Math.random() - .5) * .6; }
    l.ux += ((gx * ROCK - l.tx) * 150 - l.ux * 5.5) * dt; l.uy += ((gy * ROCK - l.ty) * 150 - l.uy * 5.5) * dt; l.tx += l.ux * dt; l.ty += l.uy * dt;   }

  // ── rings ── start from the rim of a leaf that touches the water, leaves it or trembles. A fan is wider than it is high
  const rings = (l, pool, strong, width = 19) => pool.start(l.x, l.y, strong, l.size * .33, width, l.a, .34);

  // ── in the hand ── the finger holds one spot of the leaf, the rest trails behind it in the air
  function held(l, dt, still, pool) {
    const ease = 1 - Math.exp(-dt * 45), ox = l.hx, oy = l.hy; l.hx += (l.px - l.hx) * ease; l.hy += (l.py - l.hy) * ease; const f = 1 - Math.exp(-dt * 14); l.vx += ((l.hx - ox) / dt - l.vx) * f; l.vy += ((l.hy - oy) / dt - l.vy) * f;
    const r = turn(l, l.grip); if (!still) { l.va += ((r[0] * l.vy - r[1] * l.vx) * .0017 - l.va * 4.5) * dt; l.va = clamp(l.va, -9, 9); l.a += l.va * dt; }
    l.vz += ((HIGH - l.z) * 130 - l.vz * 17) * dt; l.z += l.vz * dt; hold(l); lean(l, dt, still ? 0 : -l.vx * .0010 + slow(time * 3, l.which) * .05, still ? 0 : -l.vy * .0010 + slow(time * 3.4, l.which + 4) * .05, 170, 13);
    if (l.drips > 0 && l.z > 18 && !still) { l.next -= dt; if (l.next < 0) { l.next = .12 + Math.random() * .5 / l.drips; l.drips--; const q = turn(l, Math.random() < .4 ? l.stem : l.rim[Math.floor(Math.random() * l.rim.length)]), x = l.x + q[0], y = l.y + q[1]; if (inside(s, x, y) > 6) pool.start(x, y, .34 + Math.random() * .2, 3, 10); } }
  }
  const hold = l => { const r = turn(l, l.grip, l.size * (1 + l.z * NEARER)); l.x = l.hx - r[0]; l.y = l.hy - r[1]; };
  const lean = (l, dt, x, y, k, d) => { l.ux += ((x - l.tx) * k - l.ux * d) * dt; l.uy += ((y - l.ty) * k - l.uy * d) * dt; l.tx = clamp(l.tx + l.ux * dt, -.8, .8); l.ty = clamp(l.ty + l.uy * dt, -.8, .8); };

  // ── on its way down ── it sails to its landing place and sways a little
  function falls(l, dt, still, pool) {
    const dx = l.toX - l.x, dy = l.toY - l.y, far = Math.hypot(dx, dy), near = clamp(1 - (far - 14) / 60, 0, 1); l.vx += (dx * 64 - l.vx * 15) * dt; l.vy += (dy * 64 - l.vy * 15) * dt; l.x += (l.vx - (still ? 0 : l.tx * 60)) * dt; l.y += (l.vy - (still ? 0 : l.ty * 30)) * dt;
    l.va -= l.va * 1.8 * dt; if (!still) l.a += l.va * dt; lean(l, dt, 0, 0, 95, still ? 20 : 4); l.vz += (-900 * near - l.vz * (near ? 6 : 12)) * dt; l.z += l.vz * dt;
    if (l.z <= 0) { l.z = 0; l.how = 'floats'; l.vx *= .25; l.vy *= .25; l.va = clamp(l.va, -.6, .6); if (!still) rings(l, pool, 1.2, 20); l.rest = 2.2; [l.homeX, l.homeY] = nearest(l.x, l.y); l.breeze = 5 + Math.random() * 4; if (still) { l.x = l.homeX; l.y = l.homeY; l.tx = l.ty = l.ux = l.uy = 0; } }
  }

  function pick(l, e) {
    if (e.button || l.how === 'held' || l.how === 'away' || !open()) return; e.preventDefault(); l.el.setPointerCapture(e.pointerId); l.finger = e.pointerId; l.above = e.pointerType === 'touch' ? 34 : 0;                    // a finger would hide the leaf: it is held a little above it
    l.hx = e.clientX; l.hy = e.clientY; l.px = l.hx; l.py = l.hy - l.above; const k = l.size * (1 + l.z * NEARER), c = Math.cos(l.a) / k, n = Math.sin(l.a) / k, x = l.hx - l.x, y = l.hy - l.y; l.grip = [c * x + n * y, -n * x + c * y];
    if (l.how === 'floats' && !quietly()) rings(l, water, .7, 17); l.how = 'held'; l.vx = l.vy = 0; l.drips = 4; l.next = .05; l.show = 1; l.ux += .8 * (Math.random() - .5); order.splice(order.indexOf(l), 1); order.push(l); document.documentElement.classList.add('leaf-held'); touched = time; wake(); }
  function drop(l, e) {
    if (l.how !== 'held' || e.pointerId !== l.finger) return; l.how = 'falls'; const x = l.x + clamp(l.vx * .10, -60, 60), y = l.y + clamp(l.vy * .10, -60, 60); [l.toX, l.toY] = land(x, y); if (quietly()) [l.toX, l.toY] = nearest(l.toX, l.toY);
    l.vx = clamp(l.vx * .5, -500, 500); l.vy = clamp(l.vy * .5, -500, 500); l.ux += (Math.random() < .5 ? -1 : 1) * (2.2 + Math.random() * 1.5); l.uy += (Math.random() - .5) * 2.4; l.va += (Math.random() - .5) * 1.2; l.vz = Math.min(0, l.vz); document.documentElement.classList.remove('leaf-held'); touched = time; wake(); }
  let quietly = () => false;
  for (const l of all) { const el = l.el; el.addEventListener('pointerdown', e => pick(l, e)); el.addEventListener('pointermove', e => { if (l.how === 'held' && e.pointerId === l.finger) { l.px = e.clientX; l.py = e.clientY - l.above; } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => drop(l, e));
    el.addEventListener('pointerenter', e => { if (l.how === 'floats' && e.pointerType === 'mouse') { if (!quietly()) rings(l, water, .22, 15); l.ux += .5; } }); }         // it trembles when the mouse touches it

  // the leaf in the air has a small WebGL of its own, made when it is first needed
  function open() { if (air !== null) return air; const c = document.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, antialias: false, depth: false }); if (!gl) return air = false; const t = tools(gl);
    return air = { c, gl, t, look: t.program(AIR), uLeaves: t.texture(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, colours, 0, 0, true), uForm: t.texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, forms, 0, 0, true) }; }

  return {
    all, open, clear, elements: all.map(l => l.el),
    get held() { return all.some(l => l.how === 'held'); }, get busy() { return all.some(l => l.how === 'held' || l.how === 'falls' || l.show > 0); }, get lately() { return time - touched < 9; },
    /** a new size of the window. state and pool: see bar.js, spots: [x, y, turned, size] where every leaf should lie (it takes the nearest free place), taken: [left, top, right, bottom] of everything a leaf must not rest on, still: () => true if nothing should move by itself */
    lay(state, pool, spots, taken, still) { s = state; water = pool; words = taken; quietly = still; edge = EDGE * Math.max(...spots.map(f => f[3])); room = edge / EDGE * ROOM; grid = []; for (let y = s.bar[1] + edge; y < s.bar[3] - edge; y += 3) for (let x = s.bar[0] + edge; x < s.bar[2] - edge; x += 5) if (clear(x, y)) grid.push([x, y]);
      for (const l of all) { const [x, y, a, size] = spots[l.which]; if (l.how === 'held') document.documentElement.classList.remove('leaf-held'); l.a = a; l.size = size; [l.homeX, l.homeY] = x < 0 ? [x, y] : nearest(x, y); l.x = l.homeX; l.y = l.homeY; l.how = x < 0 ? 'away' : 'floats'; l.z = l.vx = l.vy = l.va = l.vz = l.tx = l.ty = l.ux = l.uy = l.show = 0; } },
    step(dt, pool, still) { time += dt; if (dt > 0) for (const l of all) { if (l.how === 'held') held(l, dt, still, pool); else if (l.how === 'falls') falls(l, dt, still, pool); else if (l.how === 'floats') { if (!still) floats(l, dt, pool); l.show = Math.max(0, l.show - dt / .14); } }
      for (const l of all) l.on = l.how === 'away' ? 0 : clamp(1 - l.z / 9, 0, 1); },
    /** tells bar.js where the leaves are */
    tell() { order.forEach((l, i) => { const m = turn(l, [l.mx, l.my]); s.leaf[i] = l.how === 'away' ? [-900, 0, 0, 1] : [l.x - m[0], l.y - m[1], l.a, l.size]; s.float[i] = [l.on, l.z, l.how === 'floats' ? 1 : 0]; s.lean[i] = [l.tx, l.ty, l.which]; }); },
    draw() { const k = Math.min(devicePixelRatio || 1, 2), n = Math.round(BOX * k);
      for (const l of all) { const up = l.show > 0, x = Math.round(l.x * 10) / 10, y = Math.round(l.y * 10) / 10; if (l.up !== up) l.el.classList.toggle('up', l.up = up); if (l.loose !== (up && l.how !== 'held')) l.el.classList.toggle('loose', l.loose = up && l.how !== 'held'); if (l.gone !== (l.how === 'away')) l.el.hidden = l.gone = l.how === 'away';
        if (up || Math.abs(x - l.shownX) + Math.abs(y - l.shownY) > 2.5) {          // the invisible handle of a floating leaf follows in small steps: moving it makes the browser paint the bar again
          l.el.style.transform = `translate(${x}px,${y}px)`; l.shownX = x; l.shownY = y; } if (!up) { if (l.drawn) { l.pen.clearRect(0, 0, l.el.width, l.el.height); l.drawn = false; } continue; }
        const { c, gl, t } = air; if (c.height !== n) c.width = c.height = n; if (l.el.height !== n) l.el.width = l.el.height = n; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, n, n);
        t.paint(air.look, { uLeaves: air.uLeaves, uForm: air.uForm }, { uNow: [l.a, l.size * (1 + l.z * NEARER), l.which, 0], uAir: [l.tx, l.ty, l.z, l.on], uMiddle: [l.mx, l.my], uSun: LAMP[s.night], uNight: s.night, uDpr: n / BOX, uEdge: edges(s, l.x)[1] - l.y }); l.pen.globalCompositeOperation = 'copy'; l.pen.globalAlpha = l.show; l.pen.drawImage(c, 0, 0); l.drawn = true; } },
  };
}
