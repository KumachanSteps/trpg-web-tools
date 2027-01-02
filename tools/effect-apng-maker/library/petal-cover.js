// 花びらと羽の場面転換（TK 2027-01-02）。一色の花びらの影が、隅からバッと舞い上がり、そのまま画面を埋める。
// 花びらは反りのある立体の輪郭を「形 × 向き」の小さな絵にしておき、毎コマはそれを並べるだけにする
import { rng } from './kit.js';
const TAU = Math.PI * 2, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const canvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const POSES = 48, VARS = 7, NT = 40, NL = 16;

// 花びら 1 枚の網目。桜は先に切れこみ。薔薇は付け根が細く先が広い、なめらかな輪郭で、縁がゆるく波うつ
const centre = V => { const m = [0, 0, 0]; for (const p of V) for (let k = 0; k < 3; k++) m[k] += p[k] / V.length; return V.map(p => p.map((c, k) => c - m[k])); };
function sakura(r) {
  const sd = r() * 9, W = .33 + .05 * r(), lean = (r() - .5) * .30, bend = .55 + .75 * r(), cup = .5 + .7 * r(), tw = (r() - .5) * 1.1, V = [], half = v => W * Math.pow(Math.sin(Math.PI * Math.pow(v, .78) * .93), .80);
  for (let i = 0; i <= NL; i++) for (let j = 0; j <= NT; j++) { const u = j / NT * 2 - 1, v = i / NL, hw = Math.max(.012, half(v)), tip = .10 * Math.sqrt(Math.max(0, 1 - ((Math.abs(u) - .42) / .6) ** 2)) - .115 * Math.exp(-((u / .25) ** 2));
    const y0 = v + tip * v ** 5, x0 = u * hw * (1 + .03 * Math.sin(v * 9 + sd)) + lean * v * v, a = bend * (y0 - .35), x = x0 * Math.cos(tw * (v - .4)), z = (1 - Math.cos(a)) / bend * .9 + cup * x0 * x0 * 1.5 + x0 * Math.sin(tw * (v - .4)) - .03 * ss(.78, 1, v) * (1 + .5 * Math.sin(u * 4 + sd)); V.push([x, -Math.sin(a) / bend, z]); }
  return centre(V);
}
function rose(r) {
  const sd = r() * 9, W = .41 + .05 * r(), lean = (r() - .5) * .34, bend = .7 + .8 * r(), cup = .55 + .6 * r(), tw = (r() - .5) * 1.1, V = [];
  for (let i = 0; i <= NL; i++) for (let j = 0; j <= NT; j++) { const f = i / NL, th = j / NT * TAU - Math.PI, up = (1 + Math.cos(th)) / 2, e = 1 + .05 * Math.exp(-((th / .30) ** 2)) + .16 * Math.exp(-(((Math.PI - Math.abs(th)) / .42) ** 2)) + up * .014 * Math.sin(th * 5 + sd), Y = Math.cos(th) * .5 * f * e, t = .66 + .34 * ss(-.60, .30, Y), x0 = Math.sin(th) * W * f * e * t + lean * (Y + .5) ** 2 * .8, a = bend * (Y + .12), q = tw * (Y + .1), roll = ss(.74, 1, f) * up;
    V.push([x0 * Math.cos(q), -Math.sin(a) / bend, (1 - Math.cos(a)) / bend * .9 + cup * x0 * x0 * 1.4 + x0 * Math.sin(q) - roll * roll * (.06 + .04 * Math.sin(th * 3 + sd))]); }
  return centre(V);
}
// 羽 1 枚：弓なりの羽軸と、先の丸いなめらかな羽弁。毛の流れに沿った細い切れこみと、付け根の綿毛。[整った羽・櫛のように割れた羽・細く反った羽] の 3 種
function feather(r, kind) {
  const S = [], comb = kind === 1, slim = kind === 2, dir = r() < .5 ? -1 : 1, turn = dir * (slim ? 1.15 + .5 * r() : .55 + .85 * r()), W = slim ? .095 + .02 * r() : .140 + .035 * r(), asym = dir * (.10 + .14 * r()), arch = .35 + .45 * r(), twist = (r() - .5) * .7, M = 40, A = [];
  // 羽軸：先へ行くほど曲がりが変わる弧を、少しずつ足して作る
  for (let i = 0, x = 0, y = 0, k = .7 + .8 * r(); i <= M; i++) { const v = i / M, a = turn * (Math.pow(v, k) - .5); A.push([x, y, a]); x += Math.sin(a) / M; y -= Math.cos(a) / M; }
  const at = v => { const f = cl(v) * M, i = Math.min(M - 1, f | 0), t = f - i, a = A[i], b = A[i + 1], e = Math.min(0, v), g = mix(a[2], b[2], t); return [mix(a[0], b[0], t) + Math.sin(g) * e, mix(a[1], b[1], t) - Math.cos(g) * e, g]; };
  const put = (v, o) => { const [x, y, g] = at(v); return [x + Math.cos(g) * o, y + Math.sin(g) * o, arch * (v - .5) ** 2 * .55 + o * o * 2.6 * arch + o * Math.sin(twist * (v - .4))]; };
  const half = v => W * Math.pow(ss(.03, slim ? .50 : .30, v), .62) * mix(.80, 1, ss(.15, .62, v)) * Math.sqrt(Math.max(0, 1 - Math.pow(cl((v - .66) / .34), 2.3))), line = (P, w0, w1) => { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = mix(w0, w1, i / (P.length - 1)) / 2; Q.push([P[i][0] - dy / l * w, P[i][1] + dx / l * w, P[i][2]], [P[i][0] + dy / l * w, P[i][1] - dx / l * w, P[i][2]]); } S.push(Q); };
  const q = []; for (let i = 0; i <= 14; i++) q.push(put(mix(-.11, .93, i / 14), 0)); line(q, .019, .005);
  const N = 60, v0 = .05;
  for (const sg of [-1, 1]) {
    // 切れこみ：境目ごとに [深さ, 幅]
    const cut = Array.from({ length: N + 1 }, () => null); let c = 3 + r() * 5; while (c < N - 2) { const v = c / N; cut[c | 0] = comb ? [.25 + .45 * r(), .010 + .010 * r()] : [.45 + .40 * r(), .010 + .020 * r() * (1 - .4 * v)]; c += comb ? 2 + 1.4 * r() : 4 + 8 * r(); }
    const edge = (i, t, side) => { const u = i / N, v = mix(v0, .995, u), sw = Math.min(.17, (1 - v) * .92) * Math.pow(t, 1.35), k = cut[i]; let e = 0; if (k && t > k[0]) e = side * k[1] * Math.pow((t - k[0]) / (1 - k[0]), 1.15); const V = Math.min(1, v + sw + e); return put(V, sg * half(V) * (1 + sg * asym) * t); };
    for (let i = 0; i < N; i++) { const Q = []; for (let k = 0; k <= 5; k++) { const t = k / 5; Q.push(edge(i, t, 1), edge(i + 1, t, -1)); } S.push(Q); }
  }
  // 綿毛
  for (let i = 0, n = slim ? 10 : 30; i < n; i++) { const v = .01 + .15 * r(), sg = i % 2 ? 1 : -1, L = (slim ? .035 : .05) + .065 * r(), a0 = (.25 + 1.35 * r()) * sg, cu = (r() - .5) * 3.4, P = []; let [x, y, z] = put(v, 0), g = at(v)[2] + a0; for (let k = 0; k <= 5; k++) { P.push([x, y, z]); x += Math.sin(g) * L / 5; y -= Math.cos(g) * L / 5; g += cu / 5; } line(P, .0060, .0025); }
  const V = S.flat(), m = [0, 0, 0]; for (const p of V) for (let k = 0; k < 3; k++) m[k] += p[k] / V.length; return S.map(Q => Q.map(p => p.map((c, k) => c - m[k])));
}
// 面を 1 枚ずつ同じ向きの道にして、まとめて塗る（重なっても継ぎ目や穴が出ない）
function paint(M, rx, ry, D, color) {
  const c = canvas(D, D), g = c.getContext('2d'), K = D / 1.5, cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), pr = ([x, y, z]) => { const y1 = y * cX - z * sX, z1 = y * sX + z * cX; return [(x * cY + z1 * sY) * K + D / 2, y1 * K + D / 2]; };
  const quad = q => { let s = 0; for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } if (s < 0) q.reverse(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); };
  g.fillStyle = g.strokeStyle = color; g.lineWidth = Math.max(.7, D / 190); g.lineJoin = 'round'; g.beginPath();
  if (M.strips) for (const S of M.strips) { const Q = S.map(pr); for (let i = 0; i + 3 < Q.length; i += 2) quad([Q[i], Q[i + 1], Q[i + 3], Q[i + 2]]); }
  else { const Q = M.map(pr), n = NT + 1; for (let i = 0; i < NL; i++) for (let j = 0; j < NT; j++) quad([Q[i * n + j], Q[i * n + j + 1], Q[(i + 1) * n + j + 1], Q[(i + 1) * n + j]]); }
  g.fill(); if (!M.strips) g.stroke(); return c;
}

// o: { shape: 'sakura' | 'rose' | 'feather', color, size, spin, style: 'gust' | 'swirl' | 'fall' }
export function prepPetalCover(w, h, seed, o) {
  const k = h / 540, W = w / k, cell = o.size * 540, fe = o.shape === 'feather', full = cell * (fe ? 3.5 : 2.5), D = Math.min(fe ? 360 : 300, Math.ceil(full * 1.5 * k)), r = rng(seed * 31 + 5), A = [];
  for (let v = 0; v < VARS; v++) { const M = o.shape === 'feather' ? { strips: feather(r, [0, 1, 2, 0, 1, 0, 1][v]) } : (o.shape === 'rose' ? rose : sakura)(r), e = r() < .5 ? -1 : 1, row = []; for (let i = 0; i < POSES; i++) { const a = i / POSES * TAU; row.push(paint(M, a, e * .9 * Math.sin(a), D, o.color)); } A.push(row); }
  const P = [], nx = Math.ceil(W / cell) + 2, ny = Math.ceil(540 / (cell * .88)) + 2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push(one((i - .5 + (j % 2 ? .5 : 0) + (r() - .5) * .5) * cell, (j - .5 + (r() - .5) * .5) * cell * .88));
  if (fe) for (let i = 0, n = P.length * .75 | 0; i < n; i++) P.push(one((r() * 1.1 - .05) * W, (r() * 1.1 - .05) * 540));
  // 先に舞う花びら：画面の外まで飛んでいく
  const F = []; for (let i = 0, n = Math.round(9 / o.size); i < n * (fe ? .7 : 1); i++) F.push(one(r() * W, r() * 540));
  function one(x, y) { return { x, y, v: r() * VARS | 0, rz: r() * TAU, sp: (r() < .5 ? -1 : 1) * (.6 + 1.8 * r()), n: (1 + r() * 1.6) * (fe ? .6 : 1), a: r(), b: r(), c: r(), d: r(), z: r(), ph: r() * TAU }; }
  return { k, W, A, P, F, o, full };
}
const FLIP = { bottomleft: [0, 0], bottomright: [1, 0], topleft: [0, 1], topright: [1, 1] };
// p：覆い具合 0..1。rev：現れる側。花びらは来た向きのまま、反対の隅へ吹き抜けていく
export function drawPetalCover(ctx, st, p, from, rev) {
  const { k, W, A, P, F, o, full } = st, H = 540, f = (o.style === 'fall' ? 0 : FLIP[from]) || FLIP.bottomleft, turn = rev && o.style !== 'fall' ? 1 : 0, fx = f[0] ^ turn, fy = f[1] ^ turn, X = x => fx ? W - x : x, Y = y => fy ? H - y : y;
  ctx.save(); ctx.scale(k, k); ctx.imageSmoothingQuality = 'high';
  const put = (q, x, y, s, rz, tb) => { if (s <= .01) return; const fr = (tb % 1 + 1) % 1, im = A[q.v][Math.round(fr * POSES) % POSES], z = full * 1.5 * s; ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(rz); ctx.drawImage(im, -z / 2, -z / 2, z, z); ctx.restore(); };
  (STYLES[o.style] || STYLES.gust)({ p: p * .88, P, F, W, H, rev, put, spin: o.spin === false ? .12 : 1 });
  const e = ss(.955, .995, p); if (e > 0) { ctx.globalAlpha = e; ctx.fillStyle = o.color; ctx.fillRect(-2, -2, W + 4, H + 4); }
  ctx.restore();
}
const out = (l, n) => 1 - Math.pow(1 - l, n);
const STYLES = {
  // 舞い上がり：隅から弾けた花びらが、ゆるい S 字の風に乗って走り、帯をほどいて全体へ散り、重なって埋まる
  gust({ p, P, F, W, H, put, spin }) {
    const L = Math.hypot(W, H), ux = W / L, uy = -H / L, K = 1.3, at = (s, off, c) => [ux * s * L - uy * (off + c), H + uy * s * L + ux * (off + c)], wave = s => 92 * Math.sin(s * TAU * .80 + .5 - p * 1.6), pos = (x, y) => [(x * ux + (y - H) * uy) / L, -x * uy + (y - H) * ux];
    for (const q of [...F, ...F.map(q => ({ ...q, a: q.b, b: q.c, c: q.d, d: q.a, rz: q.rz + 2, ph: q.ph + 2.6 }))]) { const t0 = -.03 + .60 * q.a ** 1.5, l = (p - t0) / (.52 + .22 * q.b); if (l <= 0 || l >= 1) continue; const g = .72 * out(l, 2.6) + .28 * l, s = -.10 + 1.34 * g, f = (q.c + q.d - 1) * L * (.10 + .52 * Math.pow(g, K)) * (.6 + .8 * p); const [x, y] = at(s, f + 15 * Math.sin(l * 9 + q.ph), wave(s) * (1 - .5 * g)); put(q, x, y, mix(.13, .26 + .40 * q.z ** 2, out(l, 2.5)), q.rz + q.sp * 2.8 * out(l, 1.6), q.n * 1.7 * l * spin + q.ph); }
    for (const q of P.map(q => { const [s, f] = pos(q.x, q.y); return { ...q, s, f, t: .03 + .36 * (.20 * s + .30 * Math.min(1, Math.abs(f) / (L * .42)) + .50 * q.a) }; }).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.01 - q.t - .14 * q.b)); if (l <= 0) continue; const g = out(l, 3.6), b = 1 - out(l, 2), s = mix(-.12, q.s, g), [x, y] = at(s, (q.f + (q.c - .5) * 90 * b) * Math.pow(g, K) + 14 * Math.sin(l * 7 + q.ph) * b, wave(s) * (1 - ss(.15, .85, l)) * Math.min(1, K / 2)); put(q, x, y, mix(.14 + .2 * q.z, 1, ss(.14, 1, l) ** 1.35), q.rz + q.sp * 2.6 * b, q.n * b * spin); }
  },
  // 渦：弧を描いて巻き上がりながら広がる
  swirl({ p, P, F, W, H, put, spin }) {
    const go = (q, l, pw, th) => { const g = out(l, pw), w = 1 - g, kx = mix(-90, W / 2, ss(0, 1, g) * .5 + g * .5), ky = mix(H + 60, H / 2, g), a = -th * w, X = (q.x - W / 2) * g, Y = (q.y - H / 2) * g * 1, m = 230 * Math.sin(Math.PI * Math.pow(g, .7)) * (.5 + .5 * q.d), c = Math.cos(a), s = Math.sin(a), e = q.ph * .25 - 1.2 - th * w * .6; return [kx + X * c - Y * s + Math.cos(e) * m, ky + X * s + Y * c + Math.sin(e) * m]; };
    for (const q of F) { const t0 = -.05 + .34 * q.a, l = (p - t0) / .95; if (l <= 0 || l >= 1) continue; const Q = { ...q, x: W / 2 + (q.x - W / 2) * 1.35, y: H / 2 + (q.y - H / 2) * 1.5 }, [x, y] = go(Q, l, 2.4, 3.4); put(q, x, y, mix(.14, .28 + .36 * q.z ** 2, l), q.rz - 3.6 * l, q.n * 1.8 * l * spin + q.ph); }
    for (const q of P.map(q => ({ ...q, t: .0 + .30 * (.3 * Math.hypot(q.x / W - .5, q.y / H - .5) * 1.4 + .7 * q.a) })).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.0 - q.t - .14 * q.b)); if (l <= 0) continue; const [x, y] = go(q, l, 2.7, 3.1), b = 1 - out(l, 1.8); put(q, x, y, mix(.14 + .16 * q.z, 1, ss(.22, 1, l) ** 1.3), q.rz + 3.2 * b + q.sp * b, q.n * b * spin); }
  },
  // 舞い落ちる：左右にゆれながら上からハラハラと落ちてきて、上から下へ埋まる。現れる側では、ふわっと浮いて上へ舞い上がる（p は 1 → 0 と逆に進む）
  fall({ p, P, F, W, H, rev, put, spin }) {
    const ss2 = (q, l) => { // 振り子のようなゆれ。[横のずれ, 傾き, 浮き沈み]
      const b = 1 - l, n = (rev ? .55 : 1.05) + .55 * q.b, w = TAU * n * b + q.ph, A = (rev ? 70 + 90 * q.z : 62 + 74 * q.z) * Math.min(1, b * 2.4) * (.55 + .45 * b); return [A * Math.sin(w) + (rev ? 130 * (q.c - .5) * b * b * 2 : 0), Math.cos(w) * Math.min(1, b * 2.2), -15 * Math.cos(2 * w) * Math.min(1, b * 2.4)]; };
    for (const q of F) { const t0 = rev ? -.14 + .56 * q.a : -.22 + .76 * q.a, l = (p - t0) / ((rev ? .50 : .62) + .25 * q.c); if (l <= 0 || l >= 1) continue; const [dx, k, dy] = ss2(q, l * .8); put(q, q.x + dx, mix(-120, H + 160, rev ? out(l, 1.5) : l) + dy, .18 + .30 * q.z ** 2, q.rz * .5 + .85 * k, (.13 * k + q.v * .11) * spin); }
    for (const q of P.map(q => ({ ...q, t: (rev ? 0 : -.05) + (rev ? .44 : .48) * (.42 * cl(q.y / H) + .58 * q.a) })).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.0 - q.t - .12 * q.c)); if (l <= 0) continue; const [dx, k, dy] = ss2(q, l), g = rev ? out(l, 2.3) : out(l, 1.25); put(q, q.x + dx, mix(-130, q.y, g) + dy, mix(.19 + .15 * q.z, 1, ss(rev ? .30 : .42, 1, l) ** 1.3), q.rz * mix(.6, 1, l) + .85 * k, (.15 * k + (rev ? .5 : .35) * q.n * (1 - l) * (q.d - .3)) * spin); }
  }
};
