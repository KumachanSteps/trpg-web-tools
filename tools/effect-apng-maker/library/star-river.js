// 白い天の川・水面・星空（TK 2026-12-31）：透過の背景に、帯になって流れる星々と、時折の流れ星。色は白だけ。t は秒、RT 秒でつながる
import { TAU, cl, ss, fr, rng, fbm, tri } from './starry-void.js';
import { spark, meteor1 } from './stars.js';
export const RT = 6;
const WH = [255, 255, 255], WC = [WH, WH, WH], gs = r => (r() + r() + r() + r() - 2) * .87;
// 帯の道すじ：s は左端 0〜右端 1。中心の高さと幅
const mid = (s, t) => .044 * Math.sin(TAU * (s * .95 + .06)) + .020 * Math.sin(TAU * (s * 2.1 + .48)) + .010 * Math.sin(TAU * (s * 1.4 - t / RT));
const wid = s => .112 * Math.pow(Math.max(0, Math.sin(Math.PI * cl(s))), .55) * (.86 + .14 * Math.sin(TAU * (s * 1.7 + .2)));
// 「模様を変える」で星の並びともやを変える（1 が基本の並び）
const sh = n => ((n || 1) - 1) % 97 * 7.3;
export function prepRiver(W, H, o = {}) { const r = rng(3 + (o.seed || 1)), O = sh(o.seed), P = [], B = [], q = { W, H, cy: o.cy ?? .5, k: o.k ?? 1, x0: .06, x1: .94, met: o.met ?? 1, O };
  for (let i = 0; P.length < 2900 && i < 60000; i++) { const s = r(), far = r() < .26, d = gs(r) * (far ? 2.1 : 1), c = fbm(s * 9 + 3 + O, d * 1.4 + 8, 4); if (!far && r() > ss(.36, .68, c) + .10) continue; P.push({ s, d, p: r(), z: .36 + .85 * Math.pow(r(), 5), a: .30 + .65 * r() ** 2, f: 1 + (r() * 4 | 0), h: r() * TAU }); }
  for (let i = 0; i < 84; i++) { const m = i < 7 ? .75 + .25 * r() : i < 32 ? .34 + .3 * r() : .10 + .16 * r(); let s, d, k = 0; do { s = .02 + .96 * r(); d = gs(r) * 1.7; k++; } while (k < 60 && B.some(b => b.m > .3 && Math.hypot((b.s - s) * 1.7, (b.d - d) * .09) < (m > .3 ? .115 : .03))); B.push({ s, d, m, f: 1 + (r() * 3 | 0), h: r() * TAU, g: r() }); }
  q.P = P; q.B = B; q.w = W / 2 | 0; q.h = H / 2 | 0; q.mist = new OffscreenCanvas(q.w, q.h);
  const u = H / 540, M = (t0, a, b, c, d, w, br, dur) => ({ t0, x: a * W, y: (q.cy + b * q.k) * H, ang: Math.atan2((d - b) * q.k * H, (c - a) * W), L: Math.hypot((c - a) * W, (d - b) * q.k * H), dur, w: w * u, b: br, C: WC });
  q.M = [M(.9, .11, -.17, .60, .03, 3.4, .86, 1.0), M(3.9, .60, -.20, .90, -.05, 2.5, .75, .7)]; q.G = q.M.map((m, i) => Array.from({ length: i ? 40 : 95 }, () => ({ s: .12 + .85 * r(), d: gs(r), l: .5 + .9 * r(), z: .4 + .7 * r() ** 2, h: r() * TAU, v: r() }))); return q; }
const at = (q, s, d, t) => [(q.x0 + (q.x1 - q.x0) * s) * q.W, (q.cy + (mid(s, t) + d * wid(s)) * q.k) * q.H];
export function drawRiver(c, q, t) { const { W, H, w, h } = q, u = H / 540, a = t / RT * TAU, x = q.mist.getContext('2d'), im = x.createImageData(w, h), D = im.data, q1 = fr(t / RT), q2 = fr(t / RT + .5), w1 = tri(q1);
  // もや：帯に沿ってゆっくり流れる
  for (let i = 0; i < w; i++) { const s = ((i + .5) / w - q.x0) / (q.x1 - q.x0); if (s <= 0 || s >= 1) continue; const m = mid(s, t), v = wid(s), e = ss(0, .12, s) * (1 - ss(.88, 1, s)), j0 = Math.max(0, (q.cy + (m - v * 2.1) * q.k) * h | 0), j1 = Math.min(h, (q.cy + (m + v * 2.1) * q.k) * h | 0);
    for (let j = j0; j < j1; j++) { const d = (((j + .5) / h - q.cy) / q.k - m) / v, g = Math.exp(-d * d * 1.0) * e, n = z => { const X = (s - z * .10) * 9 + d * .5, Y = d * 1.25; return fbm(X + 20 + q.O + 1.1 * fbm(X * 1.2, Y * 1.2 + 5, 3), Y + 4, 5); }, f = n(q1) * w1 + n(q2 + 0) * (1 - w1), A = g * Math.pow(cl((f - .40) * 2.9), 1.5) * .30; const k = (j * w + i) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = 255 * A; } }
  x.putImageData(im, 0, 0); c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; c.drawImage(q.mist, 0, 0, W, H);
  // 細かな星：流れながら現れて消える
  c.fillStyle = '#fff'; for (const p of q.P) { const e = fr(t / RT + p.p), s = p.s + (e - .5) * .055; if (s <= 0 || s >= 1) continue; const [X, Y] = at(q, s, p.d, t), al = p.a * Math.pow(Math.sin(Math.PI * e), .7) * (.72 + .28 * Math.sin(a * p.f + p.h)); if (al < .02) continue; c.globalAlpha = cl(al); c.beginPath(); c.arc(X, Y, p.z * u * 1.12, 0, TAU); c.fill(); }
  // 光る星：それぞれの調子で瞬く
  for (const b of q.B) { const [X, Y] = at(q, b.s, b.d, t), n = .5 + .34 * Math.sin(a * b.f + b.h) + .16 * Math.sin(a * (b.f + 3) + b.h * 2), e = fr(t / RT - b.g), gl = Math.exp(-(((e - .5) / .05) ** 2)); spark(c, X, Y, (8 + 44 * b.m) * u * (1 + .2 * gl), WH, .42 + .5 * n + .3 * gl, (.22 + .5 * n) * (.4 + .6 * b.m) + .45 * gl); }
  c.globalAlpha = 1; c.restore();
  // 流れ星と、通り道に残る細かなきらめき
  if (q.met) drawMets(c, q, t, RT); }
function drawMets(c, q, t, T) { const u = q.H / 540; q.M.forEach((m, i) => { for (const z of [0, T]) { const k = t - m.t0 + z; meteor1(c, m, k); if (k <= 0 || k > 3) continue; c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#fff'; for (const g of q.G[i]) { const ag = k - m.dur * g.s; if (ag < 0 || ag > g.l) continue; const e = ag / g.l, sd = g.d * (1.6 + 5 * e) * m.w * (.4 + g.s), X = m.x + Math.cos(m.ang) * m.L * g.s - Math.sin(m.ang) * sd, Y = m.y + Math.sin(m.ang) * m.L * g.s + Math.cos(m.ang) * sd + 5 * u * e * e, al = (1 - e) ** 1.4 * (.65 + .35 * Math.sin(ag * 26 + g.h)) * m.b; if (g.v > .86) spark(c, X, Y, 11 * u * g.z, WH, al, .4); else { c.globalAlpha = cl(al); c.beginPath(); c.arc(X, Y, g.z * u, 0, TAU); c.fill(); } } c.restore(); } }); }
// 水面だけの版（TK 2026-12-31：天の川とは別の素材に）。画面全体が水面で、映り込んだ天の川が波紋でゆがむ。上下を返した同じ天の川なので、帯の素材と並べても動きが合う
const WD = [[.4, .33, .46], [1.9, .69, .60], [3.2, .17, .74], [4.4, .53, .30], [5.3, .85, .40]];
export function prepWater(W, H, o = {}) { return { q: prepRiver(W, H, { cy: .52, k: 1.0, seed: o.seed }), W, H, sky: new OffscreenCanvas(W, H), low: new OffscreenCanvas(W, H) }; }
export function drawWater(c, o, t) { const { q, W, H, sky, low } = o, u = H / 540, S = sky.getContext('2d', { willReadFrequently: true }); S.clearRect(0, 0, W, H); drawRiver(S, q, t); const src = S.getImageData(0, 0, W, H).data, L = low.getContext('2d'), im = L.createImageData(W, H), D = im.data, a = t / RT * TAU, SC = 760 * u, KZ = 6, zz = p => KZ / (p * .25 + .85);
  const R = []; for (const [t0, x, p] of WD) for (const z of [0, RT]) { const k = t - t0 + z; if (k > 0 && k < 4.6) { const Z = zz(p); R.push({ X: (x - .5) * W / SC * Z / KZ, Z, f: k * .175, A: Math.exp(-k * .75) * (1 - ss(3.4, 4.6, k)) * ss(0, .12, k) }); } }
  const smp = (x, y) => { if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) return 0; const i = x | 0, j = y | 0, f = x - i, g = y - j, n = (j * W + i) * 4 + 3; return (src[n] * (1 - f) + src[n + 4] * f) * (1 - g) + (src[n + W * 4] * (1 - f) + src[n + W * 4 + 4] * f) * g; };
  for (let j = 0; j < H; j++) { const p = (j + .5) / H, Z = zz(p), near = .55 + .75 * p, ey = ss(0, .12, p) * (1 - ss(.86, 1, p)); for (let i = 0; i < W; i++) { const X = (i - W / 2) / SC * Z / KZ; let sx = 0, sz = 0, hi = 0;
      for (const r of R) { const dx = X - r.X, dz = Z - r.Z, d = Math.sqrt(dx * dx + dz * dz) + 1e-4, e = d - r.f; if (e > .05 || e < -.22) continue; const en = Math.exp(-((e / (e > 0 ? .022 : .105)) ** 2)) * r.A, sl = Math.cos(e * 128) * en; sx += sl * dx / d; sz += sl * dz / d; hi += Math.max(0, sl * (.55 - .45 * dz / d)) ** 1.6; }
      const w1 = Math.sin(Z * 33 + X * 5 + a * 2) * .5 + Math.sin(Z * 52 - X * 9 - a * 3 + 1) * .3 + Math.sin(X * 15 + Z * 22 + a + 2) * .3, ox = (w1 * 1.7 + sx * 17) * near * u, oy = (w1 * 2.6 + sz * 19) * near * u, Y = H - 1 - j; let v = 0; for (const b of [-1.4, 0, 1.4]) v += smp(i + ox + b * w1 * .5, Y + oy + b * u * near); v /= 3;
      const ex = Math.min(1, i / (W * .08), (W - i) / (W * .08)), A = v * .95 + 255 * cl(hi * .95) * ex * ey; if (A < 1) continue; const n = (j * W + i) * 4; D[n] = D[n + 1] = D[n + 2] = 255; D[n + 3] = Math.min(255, A); } }
  L.putImageData(im, 0, 0); c.drawImage(low, 0, 0);
  // 着水の小さな光
  c.save(); c.globalCompositeOperation = 'lighter'; for (const [t0, x, p] of WD) for (const z of [0, RT]) { const k = t - t0 + z; if (k >= -.08 && k < .5) spark(c, x * W, p * H, 26 * u * (1 - .4 * cl(k)), WH, k < 0 ? 1 + k / .08 : (1 - k / .5) ** 1.5, .5); } c.restore(); }
// 画面いっぱいの星空（TK 2026-12-31）：帯も反射もなし。細かな星の濃淡、うすいもや、瞬く星。o.met で時折の流れ星
export const SKYT = 4;
export function prepSky(W, H, o = {}) { const r = rng(20 + (o.seed || 1)), O = sh(o.seed), P = [], B = [], u = H / 540, q = { W, H, met: o.met ?? 0, haze: o.haze ?? 1, O }, dens = (x, y) => fbm(x * 5.2 + 3 + O + y * 1.4, y * 3.4 + 7, 4);
  for (let i = 0; P.length < 3800 && i < 90000; i++) { const x = r() * 1.04 - .02, y = r() * 1.04 - .02; if (r() > ss(.40, .66, dens(x, y)) ** 1.5 + .07) continue; P.push({ x, y, p: r(), z: .38 + .85 * Math.pow(r(), 5), a: .32 + .66 * r() ** 2, f: 1 + (r() * 4 | 0), h: r() * TAU }); }
  for (let i = 0; i < 150; i++) { const m = i < 11 ? .72 + .28 * r() : i < 48 ? .32 + .3 * r() : .10 + .16 * r(), gap = m > .7 ? .17 : m > .3 ? .07 : .025; let x, y, k = 0; do { x = .015 + .97 * r(); y = .025 + .95 * r(); k++; } while (k < 80 && B.some(b => Math.hypot((b.x - x) * 1.78, b.y - y) < Math.min(gap * 1.4, m > .7 && b.m > .7 ? .26 : gap))); B.push({ x, y, m, f: 1 + (r() * 3 | 0), h: r() * TAU, g: r() }); }
  q.P = P; q.B = B; q.w = W / 3 | 0; q.h = H / 3 | 0; q.mist = new OffscreenCanvas(q.w, q.h);
  const M = (t0, a, b, c, d, w, br, dur) => ({ t0, x: a * W, y: b * H, ang: Math.atan2((d - b) * H, (c - a) * W), L: Math.hypot((c - a) * W, (d - b) * H), dur, w: w * u, b: br, C: WC });
  q.M = [M(.5, .12, .16, .58, .36, 3.2, .86, 1), M(2.5, .55, .50, .87, .66, 2.4, .7, .7)]; q.G = q.M.map((m, i) => Array.from({ length: i ? 40 : 95 }, () => ({ s: .12 + .85 * r(), d: gs(r), l: .5 + .9 * r(), z: .4 + .7 * r() ** 2, h: r() * TAU, v: r() }))); return q; }
export function drawSky(c, q, t) { const { W, H, w, h } = q, u = H / 540, a = t / SKYT * TAU, x = q.mist.getContext('2d'), im = x.createImageData(w, h), D = im.data, q1 = fr(t / SKYT), q2 = fr(q1 + .5), w1 = tri(q1);
  if (q.haze) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = i / w, Y = j / h, n = z => { const A = (X - z * .028) * 5.2 + Y * 1.4, B = Y * 3.4; return fbm(A + 3 + q.O + .5 * fbm(A * 1.4, B * 1.4 + 5, 3), B + 7, 5); }, f = n(q1) * w1 + n(q2) * (1 - w1), A = Math.pow(cl((f - .43) * 2.8), 1.6) * .21, k = (j * w + i) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = 255 * A; }
  x.putImageData(im, 0, 0); c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; if (q.haze) c.drawImage(q.mist, 0, 0, W, H);
  c.fillStyle = '#fff'; for (const p of q.P) { const e = fr(t / SKYT + p.p), al = p.a * Math.pow(Math.sin(Math.PI * e), .7) * (.72 + .28 * Math.sin(a * p.f + p.h)); if (al < .02) continue; c.globalAlpha = cl(al); c.beginPath(); c.arc((p.x + (e - .5) * .018) * W, p.y * H, p.z * u * 1.12, 0, TAU); c.fill(); }
  for (const b of q.B) { const n = .5 + .34 * Math.sin(a * b.f + b.h) + .16 * Math.sin(a * (b.f + 3) + b.h * 2), e = fr(t / SKYT - b.g), gl = Math.exp(-(((e - .5) / .05) ** 2)); spark(c, b.x * W, b.y * H, (8 + 44 * b.m) * u * (1 + .2 * gl), WH, .42 + .5 * n + .3 * gl, (.22 + .5 * n) * (.4 + .6 * b.m) + .45 * gl); }
  c.globalAlpha = 1; c.restore(); if (q.met) drawMets(c, q, t, SKYT); }
