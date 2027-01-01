// 花びらの場面転換（TK 2027-01-01）。白い薔薇と同じ、くぼんで縁の反り返った花びらが、翻りながら風に乗って画面を覆う。
// 花びらは立体の網目を自前で塗って「形 × 向き」の小さな絵にしておき、毎コマはそれを並べるだけにする
import { rng } from './kit.js';
const TAU = Math.PI * 2, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const canvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = c => { const n = parseInt(String(c).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const POSES = 32, VARS = 6, NF = 10, NT = 72;

// 形：th = 0 が先、π が付け根
function shapeOf(kind, r) {
  const sd = r() * 9, wd = .9 + .2 * r(), lean = (r() - .5) * .22, cup = .28 + .22 * r();
  if (kind === 'sakura') {
    const edge = th => { const s = Math.sin(th), c = Math.cos(th), up = (1 + c) / 2; return .5 / Math.sqrt((s / (.74 * wd)) ** 2 + c * c) * (1 - .17 * Math.exp(-((th / .17) ** 2))) * (1 + .02 * up * Math.sin(th * 5 + sd)) * (1 + .05 * Math.exp(-(((Math.abs(th) - .42) / .25) ** 2))); };
    return { lean: lean * .8, taper: Y => .62 + .38 * ss(-.5, .1, Y), edge, z: (p, q, f, th) => cup * 1.1 * (p * p * 2.2 + q * q * 1.3) - .07 * ss(.75, 1, f) * (1 + Math.cos(th)) / 2 + .03 * Math.sin(p * 9 + sd) * q };
  }
  const edge = th => { const c = Math.cos(th), up = (1 + c) / 2; return (.50 + .07 * Math.sin(th) ** 2 * wd + .035 * Math.exp(-((th / .22) ** 2)) - .05 * Math.pow(1 - up, 3)) * (1 + up * (.022 * Math.sin(th * 5 + sd) + .016 * Math.sin(th * 9 + sd * 2))); };
  return { lean, taper: Y => .52 + .48 * ss(-.62, .16, Y), edge, z: (p, q, f, th) => { const d = Math.hypot(p, q), e = ss(.74, 1.02, f) * ss(-.5, .5, Math.cos(th)); return cup * (d * d * 2.1 + .5 * p * p) - e * e * (.13 + .10 * Math.sin(th * 3 + sd)) + .05 * f * f * Math.sin(th * 2 + sd * 3) + .05 * p * q * Math.sin(sd) + .02 * Math.sin(th * 4 + sd) * f * f; } };
}
function mesh(kind, r) {
  const s = shapeOf(kind, r), sd0 = r() * 9, V = [], T = [], id = (i, j) => i * NT + j % NT;
  for (let i = 0; i <= NF; i++) for (let j = 0; j < NT; j++) { const f = Math.pow(i / NF, .8), th = j / NT * TAU - Math.PI, d = f * s.edge(th), p = Math.sin(th) * d, q = Math.cos(th) * d; V.push([p * s.taper(q) + s.lean * (q * q - .1), q, s.z(p, q, f, th), f, (1 + Math.cos(th)) / 2, Math.sin(p / (.62 + q * .45) * 34 + sd0) * .6 + Math.sin(p / (.62 + q * .45) * 71 + sd0 * 2) * .4]); }
  for (let i = 0; i < NF; i++) for (let j = 0; j < NT; j++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); T.push([a, b, c], [a, c, d]); }
  const N = V.map(() => [0, 0, 0]);
  for (const t of T) { const [A, B, C] = t.map(i => V[i]), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of t) for (let k = 0; k < 3; k++) N[i][k] += n[k]; }
  for (let j = 1; j < NT; j++) for (let k = 0; k < 3; k++) N[0][k] += N[j][k]; for (let j = 1; j < NT; j++) N[j] = N[0].slice();
  const z0 = V.reduce((m, v) => m + v[2], 0) / V.length; V.forEach((v, i) => { v[2] -= z0; const l = Math.hypot(...N[i]) || 1; N[i] = N[i].map(x => x / l); });
  return { V, N, T };
}
// 1 枚を 2 倍の細かさで塗り、半分に縮める。flat のときは影絵
function paint(M, rx, ry, D, col, flat) {
  const R = D * 2, zb = new Float32Array(R * R).fill(-9), lb = new Float32Array(R * R), cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), K = R / 1.5;
  const rot = ([x, y, z]) => { const y1 = y * cX - z * sX, z1 = y * sX + z * cX; return [x * cY + z1 * sY, y1, z1 * cY - x * sY]; };
  const Q = M.V.map((v, i) => { const p = rot(v), n = rot(M.N[i]), nz = Math.abs(n[2]), w = n[2] < 0 ? -1 : 1, li = cl((n[0] * -.46 + n[1] * -.58) * w + nz * .67), f = v[3], up = v[4];
    return [p[0] * K + R / 2, p[1] * K + R / 2, p[2], cl(.16 + .84 * Math.pow(li, 1.15) + (w < 0 ? .08 : 0) + .05 * v[5] * ss(.1, .4, f) * (1 - .5 * f) - .16 * up * ss(.50, .80, f) * (1 - ss(.80, .96, f)) + .26 * up * ss(.90, 1, f) - .25 * ss(.45, 0, up) * ss(0, .7, f))]; });
  for (const [a, b, c] of M.T) { const A = Q[a], B = Q[b], C = Q[c], ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 1e-6) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - .5)), x1 = Math.min(R - 1, Math.floor(Math.max(A[0], B[0], C[0]) - .5)), y0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - .5)), y1 = Math.min(R - 1, Math.floor(Math.max(A[1], B[1], C[1]) - .5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + .5 - A[0], Y = y + .5 - A[1], u = (X * (C[1] - A[1]) - Y * (C[0] - A[0])) / ar, v = ((B[0] - A[0]) * Y - (B[1] - A[1]) * X) / ar; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const w = 1 - u - v, z = w * A[2] + u * B[2] + v * C[2], i = y * R + x; if (z > zb[i]) { zb[i] = z; lb[i] = w * A[3] + u * B[3] + v * C[3]; } } }
  const c = canvas(D, D), g = c.getContext('2d'), im = g.createImageData(D, D), d = im.data, lum = (col[0] * .3 + col[1] * .59 + col[2] * .11) / 255, dk = [.93, .96, 1.03].map((t, i) => col[i] * .64 * mix(1, t, lum)), lt = col.map(v => Math.min(255, v * (1 + .30 * (1 - lum)) + 22 * (1 - lum)));
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { let n = 0, s = 0; for (const o of [0, 1, R, R + 1]) { const i = y * 2 * R + x * 2 + o; if (zb[i] > -8) { n++; s += lb[i]; } } if (!n) continue; const l = s / n, i = (y * D + x) * 4; for (let k = 0; k < 3; k++) d[i + k] = flat ? col[k] : mix(dk[k], lt[k], l); d[i + 3] = n * 63.75 * (flat ? 1 : .58 + .40 * l); }
  g.putImageData(im, 0, 0); return c;
}

// o: { shape, color, size, spin, flat }
export function prepPetalCover(w, h, seed, o) {
  const k = h / 540, cell = o.size * 540, W = w / k, full = cell * 2.45, D = Math.min(260, Math.ceil(full * 1.5 * k)), r = rng(seed * 31 + 5), col = hex(o.color), A = [];
  for (let v = 0; v < VARS; v++) { const M = mesh(o.shape, r), e = r() < .5 ? -1 : 1, row = []; for (let i = 0; i < POSES; i++) { const a = i / POSES * TAU; row.push(paint(M, a + .12, e * .8 * Math.sin(a), D, col, o.flat)); } A.push(row); }
  const P = [], nx = Math.ceil(W / cell) + 2, ny = Math.ceil(540 / (cell * .88)) + 2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push({ x: (i - .5 + (j % 2 ? .5 : 0) + (r() - .5) * .35) * cell, y: (j - .5 + (r() - .5) * .35) * cell * .88, v: r() * VARS | 0, rz: r() * TAU, sp: (r() < .5 ? -1 : 1) * (.8 + 1.6 * r()), n: 1 + (r() * 2 | 0), jl: r(), js: r(), am: 18 + 46 * r(), fq: .8 + .9 * r(), ph: r() * TAU, z: r(), off: (r() - .5) * 2, tl: (r() - .5) * .15 });
  const F = [], nf = Math.round(3.4 / o.size); for (let i = 0; i < nf; i++) { const b = i % 9 === 4; F.push({ v: r() * VARS | 0, rz: r() * TAU, sp: (r() - .5) * 5, n: (.8 + 1.5 * r()) * (r() < .5 ? -1 : 1), t: -.10 + .62 * Math.pow(i / nf, .9), d: .42 + .24 * r() - (b ? .1 : 0), s: b ? .95 + .25 * r() : .24 + .42 * r() ** 1.5, off: (i * .618 % 1) * 2.1 - 1.05, am: 20 + 45 * r(), fq: .8 + r(), ph: r() * TAU }); }
  F.sort((a, b) => a.s - b.s);
  return { k, W, A, P, F, o, full };
}
const DIR = { left: [1, 0], right: [-1, 0], top: [0, 1], bottom: [0, -1], topleft: [.87, .49], topright: [-.87, .49], bottomleft: [.87, -.49], bottomright: [-.87, -.49] };
// p：覆い具合 0..1。rev：現れる側。花びらは来た向きのまま吹き抜けていく（逆戻りさせない）
export function drawPetalCover(ctx, st, p, from, rev) {
  const { k, W, A, P, F, o, full } = st, mid = from === 'center', g0 = DIR[from] || DIR.left, H = 540, cx = W / 2, cy = H / 2;
  ctx.save(); ctx.scale(k, k); ctx.imageSmoothingQuality = 'high';
  const put = (q, x, y, s, rz, turn) => { const f = (turn % 1 + 1) % 1, im = A[q.v][Math.round(f * POSES) % POSES], z = full * 1.5 * s; ctx.save(); ctx.translate(x, y); ctx.rotate(rz); ctx.drawImage(im, -z / 2, -z / 2, z, z); ctx.restore(); };
  const L = P.map(q => { let dx, dy, or, far; const X = q.x - cx, Y = q.y - cy;
    if (mid) { const d = Math.hypot(X, Y) || 1, m = Math.hypot(cx, cy); dx = X / d; dy = Y / d; or = cl(d / m); far = d; if (rev) { far = m * 1.15 - d + full; or = 1 - or; dx = -dx; dy = -dy; } }
    else { [dx, dy] = g0; if (rev) { dx = -dx; dy = -dy; } const ex = Math.abs(dx) * cx + Math.abs(dy) * cy, a = X * dx + Y * dy; or = cl((a / ex + 1) / 2); far = a + ex + full * .45; }
    const land = .27 + .58 * or + .05 * q.jl, t0 = land - (.22 + .30 * or + .22 * q.js * q.js); return { q, dx, dy, far, land, t0: Math.max(0, t0) }; }).sort((a, b) => a.land - b.land);
  for (const { q, dx, dy, far, land, t0 } of L) { const l = cl((p - t0) / (land - t0)); if (l <= 0) continue; const b = 1 - l, g = 1 - Math.pow(b, 1.45), sw = Math.sin(TAU * q.fq * b + q.ph) - Math.sin(q.ph) * l, m = Math.pow(b, .7), side = q.am * sw * m + q.off * (mid ? 60 : 130) * b * l * 2.2;
    const x = q.x - dx * far * (1 - g) - dy * side, y = q.y - dy * far * (1 - g) + dx * side + (rev ? -26 : 26) * Math.sin(TAU * b * q.fq * 1.3) * m, s = mix(.26 + .34 * q.z, 1, ss(.45, 1, l)) * (mid && !rev ? ss(0, .18, l) : 1);
    put(q, x, y, s, q.rz + q.sp * (o.spin ? 1.5 : .25) * b, q.tl * l + (o.spin ? q.n * b * 1.05 : .13 * Math.sin(TAU * b * 1.5) * m)); }
  // 先に舞っていく、ばらけた花びら
  if (!mid) for (const q of F) { const l = (p - q.t) / q.d; if (l <= 0 || l >= 1) continue; const [dx, dy] = g0, u = (l * 2 - 1) * (rev ? -1 : 1), ex = Math.abs(dx) * cx + Math.abs(dy) * cy + full * .75 * q.s, ey = Math.abs(dy) * cx + Math.abs(dx) * cy, sw = q.am * Math.sin(TAU * q.fq * l + q.ph); put(q, cx + dx * ex * u - dy * (q.off * ey + sw), cy + dy * ex * u + dx * (q.off * ey + sw), q.s, q.rz + q.sp * l, o.spin ? q.n * l + q.ph : .1 * Math.sin(l * 6 + q.ph)); }
  const e = ss(.90, .995, p); if (e > 0) { ctx.globalAlpha = e; ctx.fillStyle = o.color; ctx.fillRect(-2, -2, W + 4, H + 4); }
  ctx.restore();
}
