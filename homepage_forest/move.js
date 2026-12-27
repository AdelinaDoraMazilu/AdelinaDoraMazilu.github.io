// ── HOW EVERY PIECE OF THE FOREST MOVES ── (for the graphics card; used by /homepage_forest/forest.js, and by the tools that cut the forest into pieces)
// A trunk bends. The limbs hang on the trunk, the branches on the limbs, the twigs and leaves on the branches: each one goes along with what it hangs on, and
// turns a little around its own root as well. Every twig and every bunch of leaves stays in one piece, nothing is stretched.
// skeleton: two texels for every tree, limb and branch, in this order. blow: what the wind (/homepage_forest/wind.js) does to every tree and limb just now
export const MOVE = `
uniform highp sampler2D skeleton, blow; uniform highp float time; uniform highp vec2 heading; uniform highp ivec2 count; uniform highp vec4 shake;     // count: trees, trees and limbs. shake: how much branches turn, how much twigs and leaves turn, how much their light changes, how much everything moves
const vec3 EYE = vec3(853.5, 465., 716.);                       // the camera lies on the ground and looks straight up: the middle of the picture, and how large 1 metre is seen from 1 metre
vec4 bone(int n, int k) { int i = n * 2 + k; return texelFetch(skeleton, ivec2(i & 1023, i >> 10), 0); }
vec4 wind(int n) { return texelFetch(blow, ivec2(n & 1023, n >> 10), 0); }
vec3 metres(vec2 p, float z) { return vec3((p.x - EYE.x) * z / EYE.z, (EYE.y - p.y) * z / EYE.z, z); }
vec2 picture(vec3 q) { return vec2(EYE.x + EYE.z * q.x / q.z, EYE.y - EYE.z * q.y / q.z); }
vec4 dice(int n) { uvec4 h = uvec4(n) * uvec4(1597334677u, 3812015801u, 2798796415u, 1979697957u) + uvec4(7u, 77u, 777u, 7777u); h ^= h >> 16; h *= 2246822519u; h ^= h >> 13; h *= 3266489917u; h ^= h >> 16; return vec4(h >> 8) / 16777216.; }       // four numbers from 0 to 1, always the same for the same piece
float bend(float u) { return .45 + .55 * min(u, 1.); }          // a limb turns less at its root than at its end
// a point q of the wood n: how far it goes (d), how much it turns there (w), and how hard it blows (f). First its trunk, then its limb, then the branch itself
// (written in one line, without calling anything twice: graphics cards need long to translate it otherwise)
void wood(int n, vec3 q, out vec3 d, out vec3 w, out float f) {
  bool isBranch = n >= count.y, isLimb = n >= count.x; int m = isBranch ? int(bone(n, 0).w) : n; vec3 at = isBranch ? bone(n, 0).xyz : q;          // m: the limb (or the trunk). at: the point of it that counts
  vec4 p = bone(m, 0); int t = isLimb ? int(p.w) : m; vec4 a = wind(t); float s = max(isLimb ? p.z : q.z, 0.) / a.w, k = pow(s, .7);
  d = vec3(a.xy * k * s, 0); w = vec3(-a.y, a.x, 0) * 1.7 * k / a.w; f = a.z;
  if (isLimb) { vec4 l = bone(m, 1), g = wind(m); vec3 r = at - p.xyz; w += cross(l.xyz, g.xyz) * bend(length(r) * l.w); d += cross(w, r); f = g.w; }
  if (isBranch) {
    vec4 l = bone(n, 1), h = dice(n); vec3 r = q - at, o = time * mix(vec3(8.5, 9., 8.), vec3(14., 15., 13.), h.xyz) + h.yzw * 6.283; o += 1.2 * sin(o.yzx * .31);
    vec3 push = f * (vec3(heading, 0) * .45 + .8 * sin(o)); w += cross(l.xyz, push) * shake.x * bend(length(r) * l.w); d += cross(w, r);
  }
}
// a point p of the still picture (px), z metres above the ground. on: the wood it belongs to; own: 0 for the wood itself, else how much this twig or bunch of leaves turns around its root c; id: its number. light: how bright it is just now
vec3 moved(vec2 p, float z, int on, float own, vec3 c, int id, out float light) {
  vec3 q = metres(p, z), at = own == 0. ? q : c, d, w; float f; light = 1.; wood(on, at, d, w, f);
  if (own > 0.) {
    vec4 h = dice(id), g = h.wzxy; float calm = .5 + .5 * sin(time * mix(.5, 1.2, h.x) + 6.283 * h.y), a = own * shake.y * (f * (.35 + .65 * calm) + .02);
    vec4 s = sin(time * vec4(mix(10., 17., h.z), mix(19., 31., h.w), mix(8., 14., g.x), mix(9., 16., g.y)) + 6.283 * g); w += a * vec3(s.z * .8, s.w * .8, s.x + .5 * s.y); light = 1. + shake.z * a * (s.y * .6 + s.z);
  }
  return q + (d + cross(w, q - at)) * shake.w;
}
`;
