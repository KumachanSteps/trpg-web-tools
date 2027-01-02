// 花びらの場面転換（TK 2027-01-02）。一色の花びらの影が、隅からバッと舞い上がり、そのまま画面を埋める。
// 花びらは反りのある立体の輪郭を「形 × 向き」の小さな絵にしておき、毎コマはそれを並べるだけにする
import { rng } from './kit.js';
const TAU = Math.PI * 2, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const canvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const POSES = 48, VARS = 7, NT = 40, NL = 16;

// 花びら 1 枚：長さ方向 v（0 = 付け根、1 = 先）の幅と、反り。桜は先に切れこみ、薔薇は幅広で先がゆるく波うつ
function petal(kind, r) {
  const sk = kind === 'sakura', sd = r() * 9, W = sk ? .33 + .05 * r() : .43 + .07 * r(), lean = (r() - .5) * .30, bend = .55 + .75 * r(), cup = .5 + .7 * r(), tw = (r() - .5) * 1.1, V = [];
  const half = v => sk ? W * Math.pow(Math.sin(Math.PI * Math.pow(v, .78) * .93), .80) : W * Math.pow(Math.sin(Math.PI * Math.pow(v, .88) * .86), .72);
  for (let i = 0; i <= NL; i++) for (let j = 0; j <= NT; j++) { const u = j / NT * 2 - 1, v = i / NL, hw = Math.max(.012, half(v)), tip = sk ? (.10 * Math.sqrt(Math.max(0, 1 - ((Math.abs(u) - .42) / .6) ** 2)) - .115 * Math.exp(-((u / .25) ** 2))) : .10 * Math.sqrt(Math.max(0, 1 - u * u * .95)) + .020 * Math.sin(u * 5 + sd);
    const y0 = v + tip * v ** 5, x0 = u * hw * (1 + .03 * Math.sin(v * 9 + sd)) + lean * v * v, a = bend * (y0 - .35), x = x0 * Math.cos(tw * (v - .4)), z = (1 - Math.cos(a)) / bend * .9 + cup * x0 * x0 * 1.5 + x0 * Math.sin(tw * (v - .4)) - (sk ? .03 : .10) * ss(.78, 1, v) * (1 + .5 * Math.sin(u * 4 + sd)); V.push([x, .5 - Math.sin(a) / bend - .35 , z]); }
  let m = [0, 0, 0]; for (const p of V) for (let k = 0; k < 3; k++) m[k] += p[k] / V.length; return V.map(p => p.map((c, k) => c - m[k]));
}
// 面を 1 枚ずつ同じ向きの道にして、まとめて塗る（重なっても継ぎ目や穴が出ない）
function paint(V, rx, ry, D, color) {
  const c = canvas(D, D), g = c.getContext('2d'), K = D / 1.5, cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), Q = V.map(([x, y, z]) => { const y1 = y * cX - z * sX, z1 = y * sX + z * cX; return [(x * cY + z1 * sY) * K + D / 2, y1 * K + D / 2]; }), n = NT + 1;
  g.fillStyle = g.strokeStyle = color; g.lineWidth = Math.max(.7, D / 190); g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i < NL; i++) for (let j = 0; j < NT; j++) { const q = [Q[i * n + j], Q[i * n + j + 1], Q[(i + 1) * n + j + 1], Q[(i + 1) * n + j]]; let s = 0; for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } if (s < 0) q.reverse(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); }
  g.fill(); g.stroke(); return c;
}

// o: { shape, color, size, spin, style, band }
export function prepPetalCover(w, h, seed, o) {
  const k = h / 540, W = w / k, cell = o.size * 540, full = cell * 2.5, D = Math.min(300, Math.ceil(full * 1.5 * k)), r = rng(seed * 31 + 5), A = [], B = [];
  for (let v = 0; v < VARS; v++) { const M = petal(o.shape, r), e = r() < .5 ? -1 : 1, row = [], cut = []; for (let i = 0; i < POSES; i++) { const a = i / POSES * TAU; row.push(paint(M, a, e * .9 * Math.sin(a), D, o.color)); } A.push(row); B.push(cut); }
  const P = [], nx = Math.ceil(W / cell) + 2, ny = Math.ceil(540 / (cell * .88)) + 2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push(one((i - .5 + (j % 2 ? .5 : 0) + (r() - .5) * .5) * cell, (j - .5 + (r() - .5) * .5) * cell * .88));
  // 先に舞う花びら：画面の外まで飛んでいく
  const F = []; for (let i = 0, n = Math.round(9 / o.size); i < n; i++) F.push(one(r() * W, r() * 540));
  function one(x, y) { return { x, y, v: r() * VARS | 0, rz: r() * TAU, sp: (r() < .5 ? -1 : 1) * (.6 + 1.8 * r()), n: (1 + r() * 1.6), a: r(), b: r(), c: r(), d: r(), z: r(), ph: r() * TAU }; }
  return { k, W, A, P, F, o, full };
}
const FLIP = { bottomleft: [0, 0], bottomright: [1, 0], topleft: [0, 1], topright: [1, 1] };
// p：覆い具合 0..1。rev：現れる側。花びらは来た向きのまま、反対の隅へ吹き抜けていく
export function drawPetalCover(ctx, st, p, from, rev) {
  const { k, W, A, P, F, o, full } = st, H = 540, f = FLIP[from] || FLIP.bottomleft, fx = f[0] ^ (rev ? 1 : 0), fy = f[1] ^ (rev ? 1 : 0), X = x => fx ? W - x : x, Y = y => fy ? H - y : y;
  ctx.save(); ctx.scale(k, k); ctx.imageSmoothingQuality = 'high';
  const put = (q, x, y, s, rz, turn) => { if (s <= .01) return; const fr = (turn % 1 + 1) % 1, im = A[q.v][Math.round(fr * POSES) % POSES], z = full * 1.5 * s; ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(rz); ctx.drawImage(im, -z / 2, -z / 2, z, z); ctx.restore(); };
  STYLES[o.style || 'burst']({ p: p * .88, P, F, W, H, o, full, put, spin: o.spin === false ? .12 : 1 });
  const e = ss(.955, .995, p); if (e > 0) { ctx.globalAlpha = e; ctx.fillStyle = o.color; ctx.fillRect(-2, -2, W + 4, H + 4); }
  ctx.restore();
}
const out = (l, n) => 1 - Math.pow(1 - l, n), diag = (q, W, H) => cl((q.x / W + 1 - q.y / H) / 2);
const STYLES = {
  // 突風：隅から弾けた花びらが、ゆるい S 字の風に乗って走り、途中から帯をほどいて全体へ散り、重なって埋まる。band が大きいほど長く帯のまま
  gust({ p, P, F, W, H, o, put, spin }) {
    const L = Math.hypot(W, H), ux = W / L, uy = -H / L, K = o.band ?? 2.2, at = (s, off, c) => [ux * s * L - uy * (off + c), H + uy * s * L + ux * (off + c)], wave = s => 92 * Math.sin(s * TAU * .80 + .5 - p * 1.6), pos = (x, y) => [(x * ux + (y - H) * uy) / L, -x * uy + (y - H) * ux];
    for (const q of [...F, ...F.map(q => ({ ...q, a: q.b, b: q.c, c: q.d, d: q.a, rz: q.rz + 2, ph: q.ph + 2.6 }))]) { const t0 = -.03 + .60 * q.a ** 1.5, l = (p - t0) / (.52 + .22 * q.b); if (l <= 0 || l >= 1) continue; const g = .72 * out(l, 2.6) + .28 * l, s = -.10 + 1.34 * g, f = (q.c + q.d - 1) * L * (.10 + .52 * Math.pow(g, K)) * (.6 + .8 * p); const [x, y] = at(s, f + 15 * Math.sin(l * 9 + q.ph), wave(s) * (1 - .5 * g)); put(q, x, y, mix(.13, .26 + .40 * q.z ** 2, out(l, 2.5)), q.rz + q.sp * 2.8 * out(l, 1.6), q.n * 1.7 * l * spin + q.ph); }
    for (const q of P.map(q => { const [s, f] = pos(q.x, q.y); return { ...q, s, f, t: .03 + .36 * (.20 * s + .30 * Math.min(1, Math.abs(f) / (L * .42)) + .50 * q.a) }; }).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.01 - q.t - .14 * q.b)); if (l <= 0) continue; const g = out(l, 3.6), b = 1 - out(l, 2), s = mix(-.12, q.s, g), [x, y] = at(s, (q.f + (q.c - .5) * 90 * b) * Math.pow(g, K) + 14 * Math.sin(l * 7 + q.ph) * b, wave(s) * (1 - ss(.15, .85, l)) * Math.min(1, K / 2)); put(q, x, y, mix(.14 + .2 * q.z, 1, ss(.14, 1, l) ** 1.35), q.rz + q.sp * 2.6 * b, q.n * b * spin); }
  },
  // 1 舞い上がり：隅から扇のように一気に弾け、宙にただよう間に次々と重なって埋まる
  burst({ p, P, F, W, H, put, spin }) {
    const ox = -50, oy = H + 50, go = (q, l, len, bend) => { const g = out(l, 4.2), tx = ox + (q.x - ox) * len, ty = oy + (q.y - oy) * len, dx = tx - ox, dy = ty - oy, c = bend * (4 * g * (1 - g)); return [ox + dx * g - dy * c + 9 * Math.sin(l * 7 + q.ph), oy + dy * g + dx * c + 12 * Math.cos(l * 6 + q.ph) - 26 * l * (1 - g)]; };
    for (const q of F) { const t0 = -.02 + .24 * q.a * q.a, l = (p - t0) / 1.0; if (l <= 0 || l >= 1) continue; const [x, y] = go(q, l, 1.0 + .35 * q.b, .16 * (q.c - .35)); put(q, x, y, mix(.16, .30 + .40 * q.z ** 2, out(l, 3)), q.rz + q.sp * 3 * out(l, 2), q.n * 1.5 * out(l, 1.8) * spin + q.ph); }
    for (const q of P.map(q => ({ ...q, t: .03 + .34 * (.25 * diag(q, W, H) + .75 * q.a) })).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.02 - q.t - .14 * q.b)); if (l <= 0) continue; const [x, y] = go(q, l, 1, .20 * (q.c - .35)), b = 1 - out(l, 2); put(q, x, y, mix(.14 + .2 * q.z, 1, ss(.10, 1, l) ** 1.3), q.rz + q.sp * 2.6 * b, q.n * b * spin); }
  },
  // 2 渦：弧を描いて巻き上がりながら広がる
  swirl({ p, P, F, W, H, put, spin }) {
    const go = (q, l, pw, th) => { const g = out(l, pw), w = 1 - g, kx = mix(-90, W / 2, ss(0, 1, g) * .5 + g * .5), ky = mix(H + 60, H / 2, g), a = -th * w, X = (q.x - W / 2) * g, Y = (q.y - H / 2) * g * 1, m = 230 * Math.sin(Math.PI * Math.pow(g, .7)) * (.5 + .5 * q.d), c = Math.cos(a), s = Math.sin(a), e = q.ph * .25 - 1.2 - th * w * .6; return [kx + X * c - Y * s + Math.cos(e) * m, ky + X * s + Y * c + Math.sin(e) * m]; };
    for (const q of F) { const t0 = -.05 + .34 * q.a, l = (p - t0) / .95; if (l <= 0 || l >= 1) continue; const Q = { ...q, x: W / 2 + (q.x - W / 2) * 1.35, y: H / 2 + (q.y - H / 2) * 1.5 }, [x, y] = go(Q, l, 2.4, 3.4); put(q, x, y, mix(.14, .28 + .36 * q.z ** 2, l), q.rz - 3.6 * l, q.n * 1.8 * l * spin + q.ph); }
    for (const q of P.map(q => ({ ...q, t: .0 + .30 * (.3 * Math.hypot(q.x / W - .5, q.y / H - .5) * 1.4 + .7 * q.a) })).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.0 - q.t - .14 * q.b)); if (l <= 0) continue; const [x, y] = go(q, l, 2.7, 3.1), b = 1 - out(l, 1.8); put(q, x, y, mix(.14 + .16 * q.z, 1, ss(.22, 1, l) ** 1.3), q.rz + 3.2 * b + q.sp * b, q.n * b * spin); }
  },
  // 3 花吹雪：S 字の風の帯が隅から隅へ走り、帯が太って画面を埋める
  stream({ p, P, F, W, H, put, spin }) {
    const L = Math.hypot(W, H), ux = W / L, uy = -H / L, at = (s, off, t) => { const c = 88 * Math.sin(s * TAU * .85 + .6 - t * 2.4) * (1 - .55 * ss(.5, 1, t)); return [ux * s * L - uy * (off + c), H + uy * s * L + ux * (off + c)]; }, wide = t => mix(95, L * .66, ss(.05, .80, t));
    for (const q of [...F, ...F.map(q => ({ ...q, a: q.c, b: q.a, c: q.b, v: q.v, rz: q.rz + 2, ph: q.ph + 2 }))]) { const t0 = -.04 + .74 * q.a, l = (p - t0) / (.34 + .16 * q.b); if (l <= 0 || l >= 1) continue; const s = -.12 + 1.26 * mix(l, out(l, 1.7), .6), [x, y] = at(s, (q.c + q.d - 1) * 1.25 * wide(p) + 16 * Math.sin(l * 9 + q.ph), p); put(q, x, y, .17 + .36 * q.z ** 2, q.rz + q.sp * 2.4 * l, q.n * 1.6 * l * spin + q.ph); }
    for (const q of P.map(q => { const X = q.x, Y = q.y - H, s = (X * ux + Y * uy) / L, f = X * -uy + Y * ux; return { ...q, s, f, t: .34 + .30 * Math.min(1, Math.abs(f) / (L * .46)) + .04 * s + .26 * q.a }; }).sort((a, b) => a.t - b.t)) { const d = .42, l = cl((p - q.t + d * .55) / d); if (l <= 0) continue; const g = out(l, 1.9), s = mix(-.14 + .1 * q.b, q.s, g), [x0, y0] = at(s, q.f * mix(.45, 1, g), p), [cx, cy] = at(q.s, q.f, p), w = ss(.5, 1, l), x = x0 + (q.x - cx) * w, y = y0 + (q.y - cy) * w, b = 1 - g; put(q, x, y, mix(.16 + .2 * q.z, 1, ss(.35, 1, l) ** 1.2), q.rz + q.sp * 2.4 * b, q.n * b * spin); }
  },
  // 4 迫る：弾けた花びらが、こちらへ飛んでくる。近づくほど大きくなり、視界をふさぐ
  rush({ p, P, F, W, H, put, spin }) {
    const ox = -30, oy = H + 30, G = [...F, ...F.map(q => ({ ...q, a: q.b, b: q.c, c: q.d, d: q.a, z: q.a, rz: q.rz + 1.7, ph: q.ph + 2.6 }))], L = [];
    for (const q of G) { const t = -.06 + .74 * q.a, l = (p - t) / (.60 - .12 * q.z); if (l <= 0 || l >= 1) continue; const g = out(l, 2.4), e = l * l * l, an = .10 + 1.36 * q.c + .5 * (l - .4) * (q.d - .5), R = (180 + 980 * Math.sqrt(q.b)) * (g + .55 * e); L.push([q, ox + Math.cos(an) * R, oy - Math.sin(an) * R * .86 + 14 * Math.sin(l * 8 + q.ph), mix(.12, .40, g) + (.25 + 1.5 * q.z ** 3) * e, q.rz + q.sp * 3 * l, q.n * 1.5 * l * spin + q.ph]); }
    for (const q of P) { const t = .16 + .34 * (.3 * diag(q, W, H) + .7 * q.a), l = cl((p - t) / (.99 - t - .12 * q.b)); if (l <= 0) continue; const g = out(l, 3), b = 1 - out(l, 1.8); L.push([q, mix(ox, q.x, g) - 60 * (g * b) * (q.c - .5), mix(oy, q.y, g) - 70 * g * b, mix(.12, 1.06, ss(.30, 1, l) ** 1.6) + .1 * g * b, q.rz + q.sp * 2.4 * b, q.n * b * spin]); }
    L.sort((a, b) => a[3] - b[3]); for (const a of L) put(...a);
  }
};
