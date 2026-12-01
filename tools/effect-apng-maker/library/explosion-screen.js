/*
 * 演出APNGメーカー — 爆発（TK 2026-12-01 キュー #5：閃光、火球、衝撃波、破片）
 * 実写寄り：火球はノイズ（fBm）でもくもくした炎を1ピクセルずつ計算し、温度で白→黄→橙→赤→黒い煙に色づける。
 *   閃光 → 火球がふくらむ（衝撃波の輪・破片・火の粉）→ 熱が冷めて黒い煙になり、上へのぼって消える
 * prepareExplosion(opts) → st、drawExplosion(ctx, sec, st)
 */
import { rng, clamp, TAU } from './kit.js';
import { drawFlash } from './flash-screen.js';

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

/* 3D の値ノイズと fBm（x, y, 時間） */
function makeNoise(seed) {
  const P = new Uint8Array(512), r = rng(seed * 131 + 7);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const V = new Float32Array(256); for (let i = 0; i < 256; i++) V[i] = r();
  const f = t => t * t * (3 - 2 * t);
  const n3 = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const xf = x - X, yf = y - Y, zf = z - Z, u = f(xf), v = f(yf), w = f(zf);
    const xi = X & 255, yi = Y & 255, zi = Z & 255;
    const h = (a, b, c) => V[P[P[P[a] + b] + c]];
    const x1 = xi + 1 & 255, y1 = yi + 1 & 255, z1 = zi + 1 & 255;
    const a = h(xi, yi, zi) + (h(x1, yi, zi) - h(xi, yi, zi)) * u;
    const b = h(xi, y1, zi) + (h(x1, y1, zi) - h(xi, y1, zi)) * u;
    const c = h(xi, yi, z1) + (h(x1, yi, z1) - h(xi, yi, z1)) * u;
    const d = h(xi, y1, z1) + (h(x1, y1, z1) - h(xi, y1, z1)) * u;
    const e = a + (b - a) * v, g = c + (d - c) * v;
    return e + (g - e) * w;
  };
  const fbm = (x, y, z, oct = 5) => { let s = 0, a = 0.5, fr = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * n3(x * fr, y * fr, z * fr + i * 7.1); n += a; a *= 0.5; fr *= 2.03; } return s / n; };
  // もくもく（ビロー）ノイズ：|2n-1| を重ねると、カリフラワーのような盛り上がりと暗い溝ができる
  const billow = (x, y, z, oct = 5) => { let s = 0, a = 0.5, fr = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * Math.abs(2 * n3(x * fr, y * fr, z * fr + i * 3.7) - 1); n += a; a *= 0.42; fr *= 2.1; } return s / n; };
  return { n3, fbm, billow };
}

/* 温度 → 色（白熱 … 黄 … 橙 … 赤 … 煤） */
const RAMP = [
  [0.00, 26, 26, 28], [0.16, 58, 56, 56], [0.30, 112, 38, 16], [0.46, 214, 78, 16],
  [0.60, 250, 140, 36], [0.74, 255, 196, 82], [0.88, 255, 236, 170], [1.0, 255, 252, 236]
];
function ramp(T, out) {
  T = clamp(T);
  for (let i = 1; i < RAMP.length; i++) if (T <= RAMP[i][0]) {
    const a = RAMP[i - 1], b = RAMP[i], k = (T - a[0]) / (b[0] - a[0]);
    out[0] = a[1] + (b[1] - a[1]) * k; out[1] = a[2] + (b[2] - a[2]) * k; out[2] = a[3] + (b[3] - a[3]) * k; return;
  }
}

/**
 * opts: w, h, seed, x/y（中心、0..1）, size（火球の大きさ、画面の高さに対して）, ground（地面で起きた爆発：下半分が地面）,
 *       debris, sparks, smoke（0..2）, res（火球を計算する解像度の割合）
 */
export function prepareExplosion({ w, h, seed = 1, x = 0.5, y = 0.55, size = 0.36, ground = false, debris = 1, sparks = 1, smoke = 1, res = 0.5, flash = 1, delay = 0 }) {
  const r = rng(seed * 977 + 3), u = h / 360;
  const cx = x * w, cy = y * h, R = size * h;
  const noise = makeNoise(seed);
  const chunks = Array.from({ length: Math.round(30 * debris) }, () => {
    const a = ground ? -Math.PI / 2 + (r() - 0.5) * 2.6 : r() * TAU, sp = (260 + r() * 620) * u * Math.min(1.4, Math.sqrt(size / 0.36));
    const n = 5 + Math.floor(r() * 3), s = (1 + Math.pow(r(), 3) * 5.5) * u;
    return { a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s, spin: (r() - 0.5) * 14, rot: r() * TAU,
      poly: Array.from({ length: n }, (_, i) => { const b = i / n * TAU + (r() - 0.5) * 0.8, rr = s * (0.55 + r() * 0.6); return [Math.cos(b) * rr, Math.sin(b) * rr]; }),
      hot: r() < 0.35, d0: 0.02 + r() * 0.06 };
  });
  const sp = Array.from({ length: Math.round(80 * sparks) }, () => {
    const a = ground ? -Math.PI / 2 + (r() - 0.5) * 2.9 : r() * TAU, v = (300 + Math.pow(r(), 0.7) * 900) * u * Math.min(1.4, Math.sqrt(size / 0.36));
    return { a, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + r() * 1.1, wdt: (0.6 + r() * 1.2) * u, d0: r() * 0.08 };
  });
  return { w, h, u, cx, cy, R, ground, noise, chunks, sp, smoke, res, seed, flash, delay, field: null };
}

/* 時刻ごとの火球の状態 */
function ballState(sec, st) {
  const { R } = st;
  const grow = 1 - Math.exp(-sec / 0.16);                       // すぐに大きくなる
  const rad = R * (0.25 + 0.85 * grow + 0.22 * Math.max(0, sec - 0.4)); // その後はゆっくりふくらむ（煙）
  const heat = Math.exp(-sec / (st.smoke > 0 ? 0.75 : 0.42));                            // 冷めていく
  const rise = Math.max(0, sec - 0.15) * R * 0.1;                // ほとんど上らない（TK：漂わせず、その場で消える）
  const fade = st.smoke > 0 ? clamp(1 - (sec - 0.9) / 1.0)        // 煙は1秒ほどで薄れて消える（TK 2026-12-01）
    : clamp(1 - (sec - 0.3) / 0.45);                               // 煙なし：火が燃えつきて消える
  return { rad, heat, rise, fade };
}

/* 火球と煙を1ピクセルずつ（縮小した解像度で）計算 */
function renderBall(sec, st) {
  const { w, h, cx, cy, ground, noise, smoke, res } = st;
  const { rad, heat, rise, fade } = ballState(sec, st);
  const W = Math.ceil(w * res), H = Math.ceil(h * res);
  if (!st.field || st.field.width !== W) { st.field = makeCanvas(W, H); st.img = st.field.getContext('2d').createImageData(W, H); }
  const img = st.img, D = img.data, col = [0, 0, 0];
  D.fill(0);
  const bx = cx * res, by = (cy - rise) * res, br = rad * res;
  const x0 = Math.max(0, Math.floor(bx - br * 1.9)), x1 = Math.min(W, Math.ceil(bx + br * 1.9));
  const y0 = Math.max(0, Math.floor(by - br * 2.0)), y1 = Math.min(H, Math.ceil(by + br * (ground ? 1.1 : 1.8)));
  const sc = 1.5 / Math.min(br, 0.42 * h * res), tz = sec * 0.9; // 大きな爆発ほど、もくもくの数が増える（形がぼやけて大味にならない）
  for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
    let dx = (px - bx) / br, dy = (py - by) / br;
    if (ground && dy > 0) dy *= 1.9;                 // 地面の爆発は下がつぶれる（半球）
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 2.1) continue;
    // ドメインワープで、もくもくとめくれ上がる形に
    const qx = px * sc, qy = py * sc - sec * 0.9;
    const wx = noise.fbm(qx * 0.55, qy * 0.55, tz, 3), wy = noise.fbm(qx * 0.55 + 5.2, qy * 0.55 + 1.3, tz, 3);
    const ux = qx + wx * 1.1, uy = qy + wy * 1.1;
    const bl = noise.billow(ux, uy, tz, st.oct || 5);                    // もくもくの盛り上がり（0..1）
    const n = noise.fbm(ux * 0.8 + 9, uy * 0.8, tz, 4);        // 熱のむら
    const shape = 1 - d + (bl - 0.33) * 1.1 + (n - 0.5) * 0.3;
    const dens = clamp((shape - (1 - fade) * 0.55) / 0.26); // 消えるときは薄い所から穴があくように
    if (dens <= 0.002) continue;
    // 上から光が当たった凹凸：光の方向にずらした所との差で陰影
    const bl2 = noise.billow(ux - 0.06, uy - 0.09, tz, 4);
    const lit = clamp(0.7 + (bl - bl2) * 6 + (bl - 0.45) * 0.8, 0.12, 1.3);
    // 内側ほど・盛り上がりの谷（溝）は冷めた煤
    const core = clamp(shape * 1.1);
    let T = core * (0.3 + 1.0 * heat) - (0.6 - bl) * 0.45 * (1 - heat * 0.3) + (n - 0.5) * 0.3 * heat;
    T = clamp(T * (0.35 + 0.65 * heat) + heat * 0.2 - 0.04);
    ramp(T, col);
    const smokeK = 1 - clamp((T - 0.1) / 0.3);
    const k = (1 - smokeK) * (0.85 + 0.3 * lit) + smokeK * lit;
    // 煙の内側が火に照らされる（下からの橙の照り返し）
    const glow = smokeK * clamp(heat * 1.4) * clamp(1 - d) * 0.3;
    const a = dens * fade * (smoke > 0 ? (smokeK > 0.5 ? clamp(0.6 + 0.4 * smoke) : 1) : Math.pow(1 - smokeK, 1.5)); // 煙なしは煤を描かない
    col[0] = col[0] * k + 200 * glow; col[1] = col[1] * k + 70 * glow; col[2] = col[2] * k + 20 * glow;
    const i = (py * W + px) * 4;
    D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = a * 255;
  }
  st.field.getContext('2d').putImageData(img, 0, 0);
  return { heat, rad, rise, fade };
}

export function drawExplosion(ctx, sec, st) {
  sec -= st.delay || 0;
  const { w, h, u, cx, cy, R, ground, chunks, sp } = st;
  // 動画の終わり（st.end 秒）には、火の粉も破片も残さない
  const ef = st.end ? clamp((st.end - sec) / 0.25) : 1;
  if (sec < 0) return;
  // 1) 閃光：画面全体が白く焼ける
  const flash = Math.exp(-sec / 0.07) * clamp(sec / 0.015);
  if (flash > 0.01) {
    const fr = st.flash >= 1 ? Math.max(w, h) : R * 2 + Math.max(w, h) * st.flash, fk = Math.min(1, st.flash * 1.6); // 小さな爆発は閃光もその周りだけ
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
    g.addColorStop(0, `rgba(255,252,240,${0.98 * flash * fk})`);
    g.addColorStop(0.35, `rgba(255,226,170,${0.8 * flash * fk})`);
    g.addColorStop(1, `rgba(255,190,120,${(st.flash >= 1 ? 0.45 : 0) * flash})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  // 2) 衝撃波：砂ぼこりの輪が広がって薄れる
  const sk = Math.min(1.6, R / (0.36 * h)), sw = sec * 1500 * u * sk, swa = clamp(1 - sec / 0.45) * 0.5 * Math.min(1, sk * 1.5); // 衝撃波は爆発の大きさに合わせる
  if (swa > 0.01) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ground ? 0.28 : 1);
    const g = ctx.createRadialGradient(0, 0, sw * 0.82, 0, 0, sw);
    g.addColorStop(0, 'rgba(235,225,210,0)');
    g.addColorStop(0.8, `rgba(235,225,210,${swa})`);
    g.addColorStop(1, 'rgba(235,225,210,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, sw, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 3) 火球と煙
  const { heat, rad, rise, fade } = renderBall(sec, st);
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(st.field, 0, 0, w, h);
  // 光のにじみ（ブルーム）
  if (heat > 0.15) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, heat * 0.9) * fade;
    ctx.filter = `blur(${Math.round(14 * u)}px)`;
    ctx.drawImage(st.field, 0, 0, w, h);
    ctx.filter = 'none';
    const g = ctx.createRadialGradient(cx, cy - rise, 0, cx, cy - rise, rad * 2.4);
    g.addColorStop(0, `rgba(255,170,70,${0.35 * heat})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  // 4) 火の粉：放射状の光の筋、減速しながら落ちて消える
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const s of sp) {
    const t = sec - s.d0; if (t <= 0 || t > s.life) continue;
    const k = 1 - t / s.life, drag = (1 - Math.exp(-t * 2.2)) / 2.2, drag2 = (1 - Math.exp(-(t - 0.03) * 2.2)) / 2.2;
    const x = cx + s.vx * drag, y = cy + s.vy * drag + 160 * u * t * t;
    const x2 = cx + s.vx * Math.max(0, drag2), y2 = cy + s.vy * Math.max(0, drag2) + 160 * u * Math.max(0, t - 0.03) ** 2;
    ctx.strokeStyle = `rgba(255,${Math.round(150 + 90 * k)},${Math.round(60 + 80 * k)},${Math.min(1, k * 1.4) * ef})`;
    ctx.lineWidth = s.wdt * (0.5 + k * 0.5); ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
  }
  ctx.restore();
  // 5) 破片：黒いかけら（一部は赤く焼けている）が飛んで落ちる
  for (const c of chunks) {
    const t = sec - c.d0; if (t <= 0) continue;
    const drag = (1 - Math.exp(-t * 1.4)) / 1.4;
    const x = cx + c.vx * drag, y = cy + c.vy * drag + 0.5 * 700 * u * t * t;
    if (y > h + 30 * u || x < -30 * u || x > w + 30 * u) continue;
    const a = clamp(1 - (sec - 1.2) / 0.5) * ef;
    if (a <= 0) continue;
    for (let i = 2; i >= 0; i--) { // 残像
      const tt = Math.max(0, t - i * 0.02), dr = (1 - Math.exp(-tt * 1.4)) / 1.4;
      ctx.save();
      ctx.globalAlpha = a * (i ? 0.18 : 1);
      ctx.translate(cx + c.vx * dr, cy + c.vy * dr + 0.5 * 700 * u * tt * tt); ctx.rotate(c.rot + c.spin * tt);
      ctx.beginPath(); c.poly.forEach(([px, py], j) => j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath();
      ctx.fillStyle = c.hot && t < 0.8 ? `rgb(${Math.round(120 + 120 * clamp(1 - t))},${Math.round(40 + 40 * clamp(1 - t))},20)` : 'rgb(22,19,18)';
      ctx.fill();
      ctx.restore();
    }
  }
}

/* いくつも続けて起きる小さな火球（煙なし）。count 個を、少しずつ時間をずらして画面のあちこちに */
export function prepareFireballs({ w, h, seed = 1, count = 3, size = 0.2, spread = 1, span = 0.9, res = 0.6, total = 0 }) {
  const r = rng(seed * 433 + 21), list = [];
  for (let i = 0; i < count; i++) {
    const x = 0.5 + (r() - 0.5) * 0.7 * spread * (count > 1 ? 1 : 0), y = 0.5 + (r() - 0.5) * 0.5 * spread * (count > 1 ? 1 : 0);
    const delay = count > 1 ? (i / (count - 1)) * span * (0.7 + r() * 0.3) : 0;
    const e = prepareExplosion({ w, h, seed: seed * 17 + i, x, y, size: size * (0.75 + r() * 0.5), smoke: 0, debris: 0.35, sparks: 0.5, res, flash: 0.12, delay });
    if (total) e.end = total - delay; // 最後の爆発の火の粉も、動画の終わりまでに消える
    list.push(e);
  }
  return { list };
}
export function drawFireballs(ctx, sec, st) { for (const e of st.list) drawExplosion(ctx, sec, e); }

/* ツールに登録する2つ（TK 2026-12-01） */
const EXP_SIZES = { normal: { size: 0.36, debris: 1, sparks: 1 }, big: { size: 0.62, debris: 1.6, sparks: 1.8 }, huge: { size: 0.9, debris: 2.2, sparks: 2.5 } };
export const explosionEffect = {
  setup(P, S) {
    const Z = EXP_SIZES[P.size] || EXP_SIZES.normal;
    const st = prepareExplosion({ w: S.w, h: S.h, seed: S.seed || 1, x: P.x ?? 0.5, y: P.y ?? 0.55, size: Z.size, debris: Z.debris * (P.debris ?? 1), sparks: Z.sparks * (P.debris ?? 1), res: 0.55 });
    st.end = S.duration;
    st.fb = P.flashbang || 'none'; // 爆発のあとの閃光（TK 2026-12-01）：none / fade（白→2回ぶり返して戻る）/ stay（白いまま）
    st.fbAt = 0.3;                  // 火球が見えてから、バンッと白くなる
    return st;
  },
  draw(ctx, t, P, st, S) {
    const sec = t * S.duration;
    drawExplosion(ctx, sec, st);
    if (st.fb === 'none' || sec < st.fbAt) return;
    const hold = 0.25, attack = 0.1;
    drawFlash(ctx, sec - st.fbAt, { w: st.w, h: st.h, cx: st.cx / st.w, cy: st.cy / st.h, attack, hold,
      style: st.fb === 'stay' ? 'stay' : 'ring', fade: Math.max(0.3, S.duration - st.fbAt - attack - hold - 0.05) });
  }
};
export const fireballsEffect = {
  setup(P, S) {
    return prepareFireballs({ w: S.w, h: S.h, seed: S.seed || 1, count: Math.round(P.count ?? 3), size: 0.2 * (P.size ?? 1), spread: P.spread ?? 1, span: Math.max(0, S.duration - 0.85), res: 0.6, total: S.duration });
  },
  draw(ctx, t, P, st, S) { drawFireballs(ctx, t * S.duration, st); }
};
