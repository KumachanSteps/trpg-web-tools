// 花びらの場面転換（TK 2027-01-02）。一色の花びらの影が、隅からバッと舞い上がり、そのまま画面を埋める。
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
// 羽 1 枚：曲がった羽軸の両側に、先へ向かって流れる細い毛の束を並べる。束の間に割れ目、付け根に綿毛
function feather(r) {
  const S = [], sd = r() * 9, bend = (r() < .5 ? -1 : 1) * (.25 + .45 * r()), arch = .5 + .7 * r(), fluff = r() < .3 ? 1 : 0, W = fluff ? .20 + .05 * r() : .15 + .05 * r(), asym = .16 * (r() - .5), twist = (r() - .5) * .8, spine = v => { const a = bend * (v - .25); return [Math.sin(a * 1.1) * (v - .1) * .62, .5 - v, arch * (v - .5) ** 2 * .5]; };
  const vane = v => Math.pow(cl((v - .12) / (fluff ? .16 : .26)), .55) * Math.pow(cl((1.10 - v) / .48), .55), strip = (P, w0, w1) => { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = mix(w0, w1, i / (P.length - 1)) / 2; Q.push([P[i][0] - dy / l * w, P[i][1] + dx / l * w, P[i][2]], [P[i][0] + dy / l * w, P[i][1] - dx / l * w, P[i][2]]); } S.push(Q); };
  const q = []; for (let i = 0; i <= 12; i++) q.push(spine(-.06 + 1.04 * i / 12)); strip(q, .017, .004);
  for (const sg of [-1, 1]) { let gap = 0, next = .30 + .2 * r(), lift = 0; const N = 66;
    for (let i = 0; i < N; i++) { const v = .10 + .875 * i / (N - 1); if (v > next) { gap = .5 + .9 * r(); next = v + .10 + .22 * r(); } else gap *= .62; lift = gap * .11;
      const down = Math.max(ss(.36, .14, v), fluff * (.30 - .2 * v)), top = ss(.80, 1, v), L = W * (1 + sg * asym) * vane(v) * (1 - .30 * gap * (.6 + .4 * r())) * (1 + .07 * (r() - .5) + .05 * Math.sin(i * .9 + sd) + down * (r() - .40) * .60), B = [], sweep = mix(1.15, .55, down) + .75 * top;
      for (let k = 0; k <= 4; k++) { const t = k / 4, [x, y, z] = spine(Math.min(1, v + 0)), o = sg * L * t * (1 - .52 * top * top), up = L * (sweep * t * t * .75 + .25 * t) - lift * t * .35 + down * .035 * Math.sin(t * 5 + i * 1.7) * t; B.push([x + o * (1 - .10 * t), y - up, z + o * o * 3.4 * arch + o * Math.sin(twist * (v - .4))]); }
      strip(B, .0200, mix(.0135, .0035, down)); } }
  const V = S.flat(), m = [0, 0, 0]; for (const p of V) for (let k = 0; k < 3; k++) m[k] += p[k] / V.length; return S.map(Q => Q.map(p => p.map((c, k) => c - m[k])));
}
// 面を 1 枚ずつ同じ向きの道にして、まとめて塗る（重なっても継ぎ目や穴が出ない）
function paint(M, rx, ry, D, color) {
  const c = canvas(D, D), g = c.getContext('2d'), K = D / 1.5, cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), pr = ([x, y, z]) => { const y1 = y * cX - z * sX, z1 = y * sX + z * cX; return [(x * cY + z1 * sY) * K + D / 2, y1 * K + D / 2]; };
  const quad = q => { let s = 0; for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } if (s < 0) q.reverse(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); };
  g.fillStyle = g.strokeStyle = color; g.lineWidth = M.strips ? Math.max(.35, D / 700) : Math.max(.7, D / 190); g.lineJoin = 'round'; g.beginPath();
  if (M.strips) for (const S of M.strips) { const Q = S.map(pr); for (let i = 0; i + 3 < Q.length; i += 2) quad([Q[i], Q[i + 1], Q[i + 3], Q[i + 2]]); }
  else { const Q = M.map(pr), n = NT + 1; for (let i = 0; i < NL; i++) for (let j = 0; j < NT; j++) quad([Q[i * n + j], Q[i * n + j + 1], Q[(i + 1) * n + j + 1], Q[(i + 1) * n + j]]); }
  g.fill(); g.stroke(); return c;
}

// o: { shape, color, size, spin, style }
export function prepPetalCover(w, h, seed, o) {
  const k = h / 540, W = w / k, cell = o.size * 540, fe = o.shape === 'feather', full = cell * (fe ? 3.5 : 2.5), D = Math.min(fe ? 360 : 300, Math.ceil(full * 1.5 * k)), r = rng(seed * 31 + 5), A = [];
  for (let v = 0; v < VARS; v++) { const M = o.shape === 'feather' ? { strips: feather(r) } : (o.shape === 'rose' ? rose : sakura)(r), e = r() < .5 ? -1 : 1, row = []; for (let i = 0; i < POSES; i++) { const a = i / POSES * TAU; row.push(paint(M, a, e * .9 * Math.sin(a), D, o.color)); } A.push(row); }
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
  const { k, W, A, P, F, o, full } = st, H = 540, f = (o.style === 'fall' || o.style === 'wing' ? 0 : FLIP[from]) || FLIP.bottomleft, fx = f[0] ^ (rev ? 1 : 0), fy = f[1] ^ (rev ? 1 : 0), X = x => fx ? W - x : x, Y = y => fy ? H - y : y;
  ctx.save(); ctx.scale(k, k); ctx.imageSmoothingQuality = 'high';
  const put = (q, x, y, s, rz, turn) => { if (s <= .01) return; const fr = (turn % 1 + 1) % 1, im = A[q.v][Math.round(fr * POSES) % POSES], z = full * 1.5 * s; ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(rz); ctx.drawImage(im, -z / 2, -z / 2, z, z); ctx.restore(); };
  (STYLES[o.style] || STYLES.gust)({ p: p * .88, P, F, W, H, put, spin: o.spin === false ? .12 : 1 });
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
  // 舞い落ちる：左右にゆれながら次々と落ちてきて、降り積もるように埋まる
  fall({ p, P, F, W, H, put, spin }) {
    const go = (q, l, y0, x1, y1) => { const w = TAU * (.9 + .8 * q.b) * l + q.ph, b = 1 - l, A = (46 + 70 * q.z) * Math.pow(b, .6); return [x1 + A * (Math.sin(w) - Math.sin(q.ph + TAU * (.9 + .8 * q.b)) * l), mix(y0, y1, out(l, 1.5)) + 16 * Math.cos(2 * w) * b, Math.cos(w) * b]; };
    for (const q of F) { const t0 = -.10 + .62 * q.a, l = (p - t0) / (.55 + .25 * q.c); if (l <= 0 || l >= 1) continue; const [x, y, k] = go(q, l, -110, q.x, H + 190); put(q, x, y, .20 + .34 * q.z ** 2, q.rz * .35 + 1.1 * k, .10 * k * spin + q.n * .55 * l * spin + q.ph); }
    for (const q of P.map(q => ({ ...q, t: .02 + .36 * (.35 * (1 - q.y / H) + .65 * q.a) })).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.0 - q.t - .14 * q.c)); if (l <= 0) continue; const [x, y, k] = go(q, l, -120, q.x, q.y); put(q, x, y, mix(.20 + .16 * q.z, 1, ss(.28, 1, l) ** 1.3), q.rz + 1.0 * k, q.n * .8 * (1 - out(l, 1.6)) * spin); }
  },
  // 羽ばたき：下の中央から左右へ、翼を広げるように開いて埋まる
  wing({ p, P, F, W, H, put, spin }) {
    const ox = W / 2, oy = H + 70, go = (q, x1, y1, g, l) => { const X = x1 - ox, Y = oy - y1, R = Math.hypot(X, Y), th = Math.atan2(X, Y), a = th * (mix(.12, 1, ss(0, .95, g)) + .16 * Math.sin(l * TAU * 1.15) * (1 - l)), d = R * g; return [ox + Math.sin(a) * d + 150 * (q.d * 2 - 1) * (1 - g), oy - Math.cos(a) * d, a]; };
    for (const q of F) { const t0 = -.05 + .46 * q.a ** 1.4, l = (p - t0) / (.60 + .25 * q.b); if (l <= 0 || l >= 1) continue; const s = q.x < ox ? -1 : 1, [x, y, a] = go(q, ox + s * (60 + Math.abs(q.x - ox) * 1.5), q.y * 1.1 - 150, .75 * out(l, 2.8) + .25 * l, l); put(q, x, y + 40 * l * l, .18 + .36 * q.z ** 2, a + s * .5 * l + .5 * (q.c - .5) + q.sp * .8 * l, (q.n * .8 * l + .06 * Math.sin(q.ph)) * spin); }
    for (const q of P.map(q => ({ ...q, t: .02 + .34 * (.35 * Math.hypot((q.x - ox) / W, (oy - q.y) / H) / 1.1 + .65 * q.a) })).sort((a, b) => a.t - b.t)) { const l = cl((p - q.t) / (1.0 - q.t - .14 * q.b)); if (l <= 0) continue; const g = out(l, 3.3), b = 1 - out(l, 2), [x, y, a] = go(q, q.x, q.y, g, l); put(q, x, y, mix(.16 + .2 * q.z, 1, ss(.16, 1, l) ** 1.3), a + .9 * (q.c - .5) + q.sp * .7 * b, q.n * .9 * b * spin); }
  }
};
