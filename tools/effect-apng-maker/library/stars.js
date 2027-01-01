// 透過の星と流星（TK 2026-12-31）。背景は描かず、光だけを重ねる。t は秒、LOOP 秒でつながる
import { TAU, LOOP as D4, cl, ss, fr, rng, px } from './starry-void.js';
export { LOOP } from './starry-void.js';
const SPR = new Map();
// 星の絵：芯とにじみ（glow）、細い光条（ray）を別々に持ち、瞬きで光条だけ伸び縮みさせる
function sprite(C, kind) { const key = C + kind; let o = SPR.get(key); if (o) return o; const n = 480, h = n / 2; o = px(n, n, (i, j, p) => { const x = (i + .5 - h) / h, y = (j + .5 - h) / h, r = Math.hypot(x, y), fade = 1 - ss(.55, 1, r); let I = 0, w = 0;
    if (kind === 'glow') { const core = Math.exp(-((r / .032) ** 2)), g = .0022 / (r * r + .0022) ; I = core * 1.4 + g * .75 + Math.exp(-r * 7) * .10; w = cl(core * 1.2 + g * .8); }
    else { const f = (a, b, L, th) => { const q = Math.abs(a), t = th * (1 - .75 * cl(q / .95)); return Math.exp(-q / L) * Math.exp(-((b / t) ** 2)); }; const d = Math.SQRT1_2, u = (x + y) * d, v = (x - y) * d; const m = f(x, y, .27, .0085) + f(y, x, .27, .0085), s = f(u, v, .075, .0075) + f(v, u, .075, .0075); I = m * 1.05 + s * .6; w = cl(m * .9); }
    I *= fade; p[0] = C[0] + (255 - C[0]) * w; p[1] = C[1] + (255 - C[1]) * w; p[2] = C[2] + (255 - C[2]) * w; p[3] = 1 - Math.exp(-I * 1.6); }, 0); SPR.set(key, o); return o; }
export function spark(c, x, y, R, C, a, ray) { if (a <= .004) return; c.globalAlpha = cl(a); c.drawImage(sprite(C, 'glow'), x - R, y - R, R * 2, R * 2); if (ray > .02) { const q = R * (.55 + .75 * ray); c.globalAlpha = cl(a * Math.min(1, ray * 1.2)); c.drawImage(sprite(C, 'ray'), x - q, y - q, q * 2, q * 2); } }
const TEMP = [[150, 186, 255], [190, 214, 255], [236, 240, 255], [255, 236, 206], [255, 204, 150], [255, 168, 120]];
// 1：輝く星ひとつ
export function prepOne(W, H, C = [150, 190, 255], size = 1) { return { W, H, C, size }; }
export function drawOne(c, s, t) { const { W, H, C } = s, a = t / D4 * TAU, u = H / 540 * s.size, b = .80 + .12 * Math.sin(a) + .08 * Math.sin(a * 3 + 1.2), g = Math.pow(.5 + .5 * Math.sin(a * 2 - .6), 3); c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; spark(c, W / 2, H / 2, 215 * u * (.94 + .06 * b), C, b, .55 + .45 * g); c.restore(); }
// 2：煌めく星々。明るさに差をつけ、1 つずつ別の調子で瞬く
export function prepField(W, H, n = 420, sky = false, seed = 1) { const r = rng(11 + seed), S = [], A = W / H; for (let i = 0; i < n; i++) { const m = Math.pow(r(), 7), q = r(), C = TEMP[q < .22 ? 0 : q < .5 ? 1 : q < .74 ? 2 : q < .88 ? 3 : q < .96 ? 4 : 5]; S.push({ x: r() * A, y: r(), m, C, f: [1 + (r() * 3 | 0), 3 + (r() * 5 | 0)], p: [r() * TAU, r() * TAU], g: r(), gl: r() < .5 }); }
  // 明るい星どうしは近づけすぎない
  S.sort((a, b) => b.m - a.m); for (let i = 1; i < Math.min(26, S.length); i++) for (let k = 0; k < 30; k++) { if (S.slice(0, i).every(o => Math.hypot(o.x - S[i].x, o.y - S[i].y) > .17)) break; S[i].x = .04 + r() * (A - .08); S[i].y = .05 + r() * .9; } return { H, S, sky }; }
export function drawField(c, s, t) { const { H, S, sky } = s, a = t / D4 * TAU; c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high';
  for (const o of S) { const n = .5 + .3 * Math.sin(a * o.f[0] + o.p[0]) + .2 * Math.sin(a * o.f[1] + o.p[1]), e = fr(t / D4 - o.g), gl = o.gl ? Math.exp(-(((e - .5) / .055) ** 2)) : 0, b = (.34 + .5 * o.m) * (.35 + .85 * n) + gl * (.25 + .5 * o.m), R = (3.4 + 44 * o.m) * H / 540 * (1 + .25 * gl); spark(c, o.x * H, o.y * H, R, o.C, b * 1.15 * (sky ? 1 - ss(.48, .74, o.y) : 1), o.m > .12 ? (.25 + .5 * n * o.m + .7 * gl) : gl * .6 * (o.m > .02)); } c.restore(); }
// 流星 1 本を、進む向きに寝かせた細長い絵として描く。k は進み（秒）
export function meteor1(c, m, k) { const { x, y, ang, L, dur, w, b, C } = m; if (k <= 0 || k > dur + 1.3) return; const pos = s => 1 - Math.pow(1 - cl(s / dur), 1.18), hd = pos(k), alive = k < dur, bw = Math.ceil(w * 11), n = Math.ceil(L) + 4, o = new OffscreenCanvas(n, bw * 2), q = o.getContext('2d'), im = q.createImageData(n, bw * 2), d = im.data;
  const light = s => ss(0, .22, s) * (.35 + .5 * s) * (1 + 1.25 * Math.exp(-(((s - .80) / .07) ** 2)) + .35 * Math.exp(-(((s - .56) / .035) ** 2))) * (1 - ss(.93, 1, s));
  for (let i = 0; i < n; i++) { const s = i / L; if (s > hd || s < 0) continue; const age = k - dur * (1 - Math.pow(1 - s, 1 / 1.18)), lg = light(s) * b, hot = Math.exp(-age / .13), end = 1 - ss(0, 1, age / 1.15), even = ss(0, .30, s) * (.45 + .55 * s) * (1 - ss(.90, 1, s)) * b, I = lg * hot * 1.4 + even * Math.exp(-age / .36) * end * .62; // 尾はむらのない光だけを残す if (I < .003) continue;
    const taper = .35 + .65 * Math.min(1, s * 2.2), wd = w * taper * (.62 + .5 * (lg / b) * hot) * (1 - .72 * ss(0, .95, age)), cg = ss(.05, .55, s), g = ss(.6, .95, s);
    for (let j = 0; j < bw * 2; j++) { const v = (j + .5 - bw) / wd, core = Math.exp(-v * v * 3.2), halo = Math.exp(-Math.abs(v) * .95) * .24, P = I * (core + halo); if (P < .003) continue; const wh = cl(core * hot * 1.4 * lg / b + core * .15), e = (j * n + i) * 4;
      for (let z = 0; z < 3; z++) { const base = C[0][z] + (C[1][z] - C[0][z]) * cg, bb = base + (C[2][z] - base) * g * .7; d[e + z] = bb + (255 - bb) * wh; } d[e + 3] = 255 * (1 - Math.exp(-P * 1.7)); } }
  q.putImageData(im, 0, 0); c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; c.translate(x, y); c.rotate(ang); c.drawImage(o, 0, -bw);
  if (alive) { const lg = light(hd); spark(c, hd * L, 0, w * (13 + 19 * lg), C[1], cl(lg * b * 1.05), 0); }
  c.restore(); }
const HUE = { teal: [[70, 210, 190], [150, 232, 235], [255, 226, 180]], blue: [[90, 120, 255], [150, 195, 255], [226, 236, 255]], gold: [[255, 120, 60], [255, 190, 110], [255, 236, 190]], white: [[170, 190, 220], [225, 235, 255], [255, 250, 240]], violet: [[120, 80, 255], [190, 150, 255], [240, 220, 255]], red: [[200, 30, 40], [255, 95, 80], [255, 200, 160]] };
// 3：流星（1〜3・5・10 本）。2 本目からは少し小さく、時間と位置をずらして同じ向きに流す。METT は数ごとの一巡の秒数
const PATH = { left: [.86, .06, .17, .70], right: [.14, .06, .83, .70], west: [.92, .27, .10, .37], east: [.08, .27, .90, .37], down: [.53, .03, .47, .80] };
export const METT = { 1: 2.5, 2: 3.3, 3: 4, 5: 4, 10: 4.6 };
// 5 本と 10 本は画面全体に散らす。[始まる時刻, 長さ, 太さ, 明るさ, 横へのずれ（＋が画面の下側）, 進む向きへのずれ, 角度]。大きい 1 本を主役に、遠くの小さな流れをまぜる
const MANY = {
  5: [[.1, .50, .60, .66, -.15, -.20, .02], [.50, 1, 1, 1, .05, .02, 0], [1.15, .44, .55, .60, .36, .20, -.02], [1.62, .66, .76, .82, -.13, .16, .02], [2.25, .54, .62, .70, .30, -.20, -.025]],
  10: [[.1, .42, .52, .60, .30, -.16, -.02], [.38, .62, .72, .80, -.13, .10, .02], [.74, .30, .42, .46, -.06, .38, .01], [.92, 1, 1, 1, .09, .02, 0], [1.34, .36, .46, .52, -.20, -.24, .025], [1.58, .50, .62, .70, .42, .10, -.025], [1.98, .32, .44, .48, .36, -.40, .01], [2.18, .74, .82, .88, -.02, -.16, .015], [2.62, .44, .54, .62, .18, .30, -.015], [2.96, .54, .62, .70, .24, -.24, -.02]] };
export function prepMet(W, H, hue = 'teal', dir = 'left', len = 1, n = 1) { const u = H / 540, [a, b, c, d] = PATH[dir], x = a * W, y = b * H, dx = c * W - x, dy = d * H - y, D = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), M = [];
  // [始まる時刻, 長さ, 太さ, 明るさ, 横へのずれ, 進む向きへのずれ, 角度]
  const Q = MANY[n], dn = dir === 'down';
  for (const [t0, l, w, br, sd, on, da] of Q || [[.1, 1, 1, 1, 0, 0, 0], [.85, .68, .78, .8, .19, .04, .025], [1.55, .56, .66, .68, -.17, -.05, -.02]].slice(0, n)) { const side = !Q ? sd : dn ? (sd - .1) * 2 : sd * Math.sign(dx), L = D * l * len, mx = x + dx * (.5 + on) - dy / D * side * H, my = y + dy * (.5 + on) + dx / D * side * H, g = ang + da; M.push({ t0, x: mx - Math.cos(g) * L / 2, y: my - Math.sin(g) * L / 2, ang: g, L, dur: .95 * (.6 + .4 * l), w: 4.1 * u * w, b: br, C: HUE[hue] }); }
  return { M }; }
export function drawMet(c, s, t) { for (const m of s.M) meteor1(c, m, t - m.t0); }
// 4：流星群。空の一点（放射点）から四方へ流れる。ループ
export function prepShower(W, H, hue = 'teal', N = 22, loop = true, seed = 1) { const r = rng(30 + seed), u = H / 540, RX = .66 * W, RY = -.22 * H, M = []; for (let i = 0; i < N; i++) { const th = .32 + (i * .618 % 1) * 2.45, a = th, d0 = (.34 + .34 * r()) * H, big = i % 7 === 2, k = big ? 1 : .32 + .35 * r(); M.push({ t0: (loop ? D4 : D4 - 2.1) * (i + .7 * r()) / N, x: RX + Math.cos(a) * d0, y: RY + Math.sin(a) * d0, ang: a, L: Math.min((big ? 360 : 150 + 170 * r()) * u * (d0 / H + .35), Math.abs((.74 * H - RY - Math.sin(a) * d0) / Math.sin(a))), dur: big ? .8 : .42 + .25 * r(), w: (big ? 2.9 : 1.5 + .7 * r()) * u, b: k, C: HUE[hue] }); } return { M, loop }; }
export function drawShower(c, s, t) { for (const m of s.M) for (const z of s.loop ? [-1, 0] : [0]) meteor1(c, m, t - m.t0 - z * D4); }
