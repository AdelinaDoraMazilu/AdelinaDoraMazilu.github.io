// ── THE WIND ON THE HOMEPAGE ──
// A light breeze, and every few seconds a gust. A gust runs through the forest from the left to the right, so the trees on the left bend first.
// Every trunk and every limb is a spring: the wind pushes it, it swings back a little too far, and calms down again - long ones slowly, short ones quickly.
// The branches, twigs and leaves move after them on the graphics card (/homepage_forest/forest.js).
// Lengths are metres: x to the right, y to the top of the picture, z the height above the ground.
export const WIND = {
  gust: 9.5,                    // seconds from one gust to the next, on average
  breeze: .13,                  // how much it blows between the gusts (a strong gust is 1)
  speed: 7,                     // how fast a gust runs through the forest, metres a second
  trunk: [.24, .15, .15],       // how far a treetop bends in a strong gust, metres: pine, green ginkgo, golden ginkgo
  limb: [.040, .052, .052],     // how far a limb of 2 m turns in a strong gust (radians)
};

const TAU = Math.PI * 2;
const chance = n => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n = Math.imul(n ^ n >>> 13, 0xc2b2ae35); return ((n ^ n >>> 16) >>> 0) / 4294967296; };       // a number from 0 to 1 for every whole number, always the same one
const noise = (t, k = 0) => { const i = Math.floor(t), f = t - i, a = chance(i + k * 7919), b = chance(i + 1 + k * 7919); return a + (b - a) * f * f * (3 - 2 * f); };        // wavers slowly from 0 to 1

// how hard it blows at the left edge of the forest, at the time t (seconds)
export function gust(t) {
  let g = WIND.breeze * (.6 + .8 * noise(t / 2.7, 1)); const n = Math.floor(t / WIND.gust);
  for (let i = n - 2; i <= n; i++) {
    const s = t - (i + .32 * chance(i * 5 + 11)) * WIND.gust, rise = 1. + .9 * chance(i * 5 + 12), fall = 2.2 + 1.6 * chance(i * 5 + 13); if (s <= 0 || i < 0) continue;
    g += (.50 + .50 * chance(i * 5 + 14)) * (1 - Math.exp(-((s / rise) ** 2))) * Math.exp(-Math.max(0, s - rise) / fall);
  }
  return g * (.82 + .36 * noise(t * .8, 2));
}
// where it blows to: mostly to the right, a little to the top, always turning a bit
export const heading = t => { const a = .20 + .42 * (noise(t / 19, 3) - .5); return [Math.cos(a), Math.sin(a)]; };

// trees: [x, y, height, kind (0 pine, 1 green, 2 golden ginkgo)] ...      limbs: [x, y, z of its root, number of its tree, direction x, y, z, length] ...
export function wind(trees, limbs) {
  const T = trees.length / 4, L = limbs.length / 8, state = new Float32Array((T + L) * 4), speed = new Float32Array((T + L) * 3), last = new Float32Array(T + L);          // state: first the trees (bend x, y, how hard it blows there, height), then the limbs (push x, y, z, how hard)
  const own = Array.from({ length: T + L }, (_, i) => {
    if (i < T) { const [x, y, h, k] = trees.subarray(i * 4, i * 4 + 4), pine = k === 0; state[i * 4 + 3] = h; return { x, y, w: TAU * (pine ? .27 : .46) * (17 / h) ** (pine ? 1 : .4) * (.88 + .24 * chance(i + 100)), z: .11, far: WIND.trunk[k], q: i * 3.7 }; }
    const j = (i - T) * 8, x = limbs[j], y = limbs[j + 1], long = limbs[j + 7]; return { x, y, w: TAU * Math.min(2.1, 2.3 / Math.max(long, .4)) * (.85 + .3 * chance(i + 100)), z: .13, far: 1, q: i * 3.7 };
  });
  const s = {
    state, trees: T, limbs: L, time: 0, heading: () => heading(s.time),
    // how far a limb of this length turns, for the shader
    stiff: (kind, long) => WIND.limb[kind] * (2 / Math.max(long, .5)) ** .35,
    step(dt) {
      const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
      for (let k = 0; k < n; k++) {
        const t = s.time += h, [wx, wy] = heading(t);
        for (let i = 0; i < T + L; i++) {
          const o = own[i], a = i * 4, v = i * 3, tree = i < T, f = gust2(t, o.x * wx + o.y * wy) * (.80 + .40 * noise(t * .45 + o.q, 4)), q = t * (tree ? .55 : 1.25) + o.q, u = tree ? .38 : .62;
          const px = o.far * f * (wx + u * (2 * noise(q, 5) - 1)), py = o.far * f * (wy + u * (2 * noise(q, 6) - 1)), w2 = o.w * o.w, c = 2 * o.z * o.w;
          speed[v] += h * (w2 * (px - state[a]) - c * speed[v]); state[a] += h * speed[v]; speed[v + 1] += h * (w2 * (py - state[a + 1]) - c * speed[v + 1]); state[a + 1] += h * speed[v + 1];
          if (tree) state[a + 2] = f;
          else { const pz = f * .8 * (2 * noise(q, 7) - 1); speed[v + 2] += h * (w2 * (pz - state[a + 2]) - c * speed[v + 2]); state[a + 2] += h * speed[v + 2]; last[i] += (f - last[i]) * h * 5; state[a + 3] = last[i]; }
        }
      }
    },
  };
  // the wind at a place: the same as at the left edge, only later. (worked out once for a whole step in small stretches, because a thousand limbs ask for it)
  let at = -1; const G = new Float32Array(64); const gust2 = (t, along) => { if (t !== at) { at = t; for (let i = 0; i < 64; i++) G[i] = gust(t - i * .1); } const d = Math.min(62.9, Math.max(0, (along + 18) / WIND.speed * 10)), i = d | 0; return G[i] + (G[i + 1] - G[i]) * (d - i); };
  return s;
}
