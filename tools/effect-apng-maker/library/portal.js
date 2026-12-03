/*
 * 演出APNGメーカー — ポータル（ゲート）（TK キュー #12、魔法・神秘）。渦を巻いて門が開く。背景に重ねるだけ。
 *   preparePortal({ w, h, seed, style }) / drawPortal(ctx, sec, st, { open })
 * style: arcane 青白い渦の門 / abyss 紫の縁と暗い中心（異界） / ember 火の粉の渦の門（橙） / rift 縦に裂けた光の裂け目（白）
 * open: 0..1（門の開き具合）
 */
import { rng, clamp, TAU } from './kit.js';

function canvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

export const STYLES = {
  arcane: { rim: [150, 215, 255], hot: [235, 250, 255], arm: [80, 150, 255], core: [6, 10, 30], coreA: 0.85, sx: 1, arms: 3, twist: 3.2, spark: [190, 230, 255] },
  abyss:  { rim: [190, 110, 255], hot: [240, 215, 255], arm: [110, 40, 190], core: [2, 0, 6], coreA: 0.97, sx: 1, arms: 2, twist: 4.5, spark: [210, 160, 255] },
  ember:  { rim: [255, 150, 60], hot: [255, 240, 200], arm: [230, 80, 20], core: [20, 6, 2], coreA: 0.8, sx: 1, arms: 4, twist: 2.6, spark: [255, 190, 90] },
  rift:   { rim: [235, 240, 255], hot: [255, 255, 255], arm: [180, 200, 255], core: [255, 255, 255], coreA: 0.9, sx: 0.28, arms: 2, twist: 1.5, spark: [240, 245, 255], light: true }
};

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`;

/** なめらかな値ノイズ（角度方向にくり返す） */
function noiseFn(seed) {
  const r = rng(seed), N = 256, T = Array.from({ length: N * N }, () => r());
  const at = (i, j) => T[((j % N + N) % N) * N + ((i % N + N) % N)];
  const sm = t => t * t * (3 - 2 * t);
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  return (x, y, o = 4) => { let s = 0, k = 1, t = 0; for (let i = 0; i < o; i++) { s += n(x * k, y * k) / k; t += 1 / k; k *= 2; } return s / t; };
}

/** 渦のテクスチャ（正方形、半径 R）。中心は暗く、腕は明るい */
function vortexTex(R, S, seed) {
  const D = Math.ceil(R * 2.6), c = canvas(D, D), x = c.getContext('2d'), img = x.createImageData(D, D), P = img.data, nz = noiseFn(seed), m = D / 2;
  for (let y = 0; y < D; y++) for (let X = 0; X < D; X++) {
    const dx = (X - m) / R, dy = (y - m) / R, q = Math.hypot(dx, dy);
    if (q > 1.28) continue;
    const a = Math.atan2(dy, dx), phi = a + S.twist * Math.log(q + 0.08);
    // 角度方向にくり返すよう、phi を円の上の点にしてノイズを読む
    const u = Math.cos(phi) * 2.2, v = Math.sin(phi) * 2.2;
    const f = nz(u + 7, v + 3 + q * 1.5, 5);
    const arm = 0.5 + 0.5 * Math.sin(S.arms * phi + f * 5);
    const f2 = nz(u * 4 + 11, v * 4 + q * 9, 3); // 細かいすじ
    const streak = clamp((arm ** 2.2) * (0.6 + 0.8 * f) * (0.45 + 1.0 * f2));
    // 縁（q≈1）がいちばん明るく、内へ入るほど腕が細く暗く、外は急に消える
    const inner = clamp((q - 0.12) / 0.6) ** 1.3, outer = clamp((1.22 - q) / 0.3);
    const lum = streak * inner * outer;
    const hot = clamp((lum - 0.55) * 2.2);
    const col = [0, 1, 2].map(k => S.arm[k] + (S.hot[k] - S.arm[k]) * hot);
    const o = (y * D + X) * 4; P[o] = col[0]; P[o + 1] = col[1]; P[o + 2] = col[2]; P[o + 3] = clamp(lum * 1.25) * 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function preparePortal({ w, h, seed = 1, style = 'arcane' }) {
  const S = STYLES[style] || STYLES.arcane, u = h / 540, R = h * 0.36;
  const r = rng(seed * 5 + 1);
  return {
    w, h, u, S, R, style, cx: w / 2, cy: h / 2,
    tex: [vortexTex(R, S, seed * 11 + 1), vortexTex(R, S, seed * 11 + 2)],
    sparks: Array.from({ length: 70 }, () => ({ a: r() * TAU, q: 0.75 + r() * 0.6, sp: 0.4 + r() * 1.2, s: 0.6 + r() ** 3 * 2.4, ph: r() })),
    rimN: Array.from({ length: 7 }, () => r() * TAU),
    layer: canvas(w, h), glow: canvas(w, h)
  };
}

export function drawPortal(ctx, sec, st, opts = {}) {
  const { w, h, u, S, R, cx, cy } = st, open = opts.open ?? 1, L = st.layer, x = L.getContext('2d');
  if (open <= 0) return;
  const Rr = R * (0.15 + 0.85 * open);
  x.clearRect(0, 0, w, h);
  x.save(); x.translate(cx, cy); x.scale(S.sx, 1);
  // 1) 外側の光のもや
  const halo = x.createRadialGradient(0, 0, Rr * 0.7, 0, 0, Rr * 1.7);
  halo.addColorStop(0, rgba(S.rim, 0.28 * open)); halo.addColorStop(0.45, rgba(S.arm, 0.1 * open)); halo.addColorStop(1, rgba(S.arm, 0));
  x.fillStyle = halo; x.beginPath(); x.arc(0, 0, Rr * 1.7, 0, TAU); x.fill();
  // 2) 中心：暗い穴（rift は白く光る）
  const core = x.createRadialGradient(0, 0, 0, 0, 0, Rr * 1.02);
  core.addColorStop(0, rgba(S.core, S.coreA * open)); core.addColorStop(0.7, rgba(S.core, S.coreA * 0.85 * open)); core.addColorStop(1, rgba(S.core, 0));
  x.fillStyle = core; x.beginPath(); x.arc(0, 0, Rr * 1.02, 0, TAU); x.fill();
  // 3) 渦（2枚を逆向きに回して重ねる）
  const T0 = st.tex[0], k = Rr / R;
  for (let i = 0; i < 2; i++) {
    x.save(); x.rotate((i ? -0.6 : 1) * sec * (i ? 0.9 : 1.6)); x.scale(k, k);
    x.globalAlpha = (i ? 0.55 : 1) * open; x.drawImage(st.tex[i], -T0.width / 2, -T0.height / 2);
    x.restore();
  }
  x.globalAlpha = 1;
  // 4) 縁：ゆらぐ明るい輪
  for (const [lw, col, a] of [[12 * u, S.rim, 0.18], [4 * u, S.rim, 0.4], [1.2 * u, S.hot, 0.6]]) {
    x.strokeStyle = rgba(col, a * open); x.lineWidth = lw; x.beginPath();
    for (let s = 0; s <= 120; s++) {
      const t = s / 120 * TAU, n = st.rimN, rr = Rr * (1 + 0.01 * Math.sin(t * 5 + n[0] + sec * 2) + 0.007 * Math.sin(t * 9 + n[1] - sec * 3) + 0.004 * Math.sin(t * 17 + n[2]));
      s ? x.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) : x.moveTo(Math.cos(t) * rr, Math.sin(t) * rr);
    }
    x.closePath(); x.stroke();
  }
  x.restore();
  // 5) 火花：縁のまわりを回りながら内へ吸いこまれる
  for (const p of st.sparks) {
    const life = (p.ph + sec * p.sp * 0.5) % 1, q = p.q * (1 - life * 0.75), a = p.a + sec * p.sp * 1.4 + life * 2.5;
    const px = cx + Math.cos(a) * q * Rr * S.sx, py = cy + Math.sin(a) * q * Rr, al = Math.sin(life * Math.PI) * open;
    const tx = -Math.sin(a) * 6 * u * p.sp, ty = Math.cos(a) * 6 * u * p.sp;
    x.strokeStyle = rgba(S.spark, 0.85 * al); x.lineWidth = p.s * u; x.lineCap = 'round';
    x.beginPath(); x.moveTo(px - tx, py - ty); x.lineTo(px, py); x.stroke();
  }
  // 6) にじみ
  const G = st.glow, gx = G.getContext('2d');
  ctx.save();
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round(16 * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = 0.85; ctx.drawImage(G, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(L, 0, 0);
  ctx.restore();
}

/*
 * E 空間の裂け目（TK 2026-12-02）：何もない空中に、ガラスが割れたようなぎざぎざの裂け目が入り、向こう側がのぞく。
 *   prepareRift({ w, h, seed, look }) / drawRift(ctx, sec, st, { open })
 * look: void 暗い異界（紫の縁） / stars 向こうに星空 / light 白い光があふれる / blood 赤い縁の暗い裂け目
 */
export const RIFT_LOOKS = {
  void:  { rim: [200, 130, 255], hot: [245, 225, 255], in0: [4, 0, 10], in1: [40, 10, 70], stars: 0.25 },
  stars: { rim: [150, 200, 255], hot: [235, 245, 255], in0: [2, 4, 14], in1: [20, 30, 80], stars: 1 },
  light: { rim: [255, 250, 235], hot: [255, 255, 255], in0: [255, 255, 250], in1: [255, 236, 200], stars: 0, light: true },
  blood: { rim: [255, 70, 60], hot: [255, 210, 190], in0: [6, 0, 0], in1: [60, 4, 8], stars: 0.1 }
};

/** ぎざぎざの線（a から b、細かく折れる） */
function jag(r, ax, ay, bx, by, n, amp) {
  const pts = [[ax, ay]], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  for (let i = 1; i < n; i++) { const t = i / n, o = (r() - 0.5) * 2 * amp * Math.sin(Math.PI * t) ** 0.5; pts.push([ax + dx * t + nx * o, ay + dy * t + ny * o]); }
  pts.push([bx, by]);
  return pts;
}

export function prepareRift({ w, h, seed = 1, look = 'void' }) {
  const r = rng(seed * 31 + 5), u = h / 540, K = RIFT_LOOKS[look] || RIFT_LOOKS.void, cx = w / 2, cy = h / 2;
  // 背骨：上から下へ、少し斜めに走るぎざぎざ
  const top = [cx + (r() - 0.5) * 60 * u, cy - h * 0.4], bot = [cx + (r() - 0.5) * 60 * u, cy + h * 0.4];
  const spine = jag(r, top[0], top[1], bot[0], bot[1], 46, 16 * u);
  // 幅：まん中が太く、両端は針のように細い。なめらかにゆらぎ、縁は細かく欠ける
  let wv = 1;
  const wid = spine.map((p, i) => { const t = i / (spine.length - 1); wv = clamp(wv + (r() - 0.5) * 0.35, 0.55, 1.35); return Math.sin(Math.PI * t) ** 1.6 * wv * 64 * u + 1.5 * u; });
  const nrm = i => { const p = spine[Math.max(0, i - 3)], q = spine[Math.min(spine.length - 1, i + 3)], a = Math.atan2(q[1] - p[1], q[0] - p[0]); return [-Math.sin(a), Math.cos(a)]; }; // ゆるやかな向き（縁が交差しない）
  let cw = 0.9; const chip = () => (cw = clamp(cw + (r() - 0.5) * 0.5, 0.45, 1.15)); // 縁の欠け：となりとつながったゆらぎ
  const left = spine.map((p, i) => { const n = nrm(i), k = wid[i] * chip() * 0.5; return [p[0] + n[0] * k, p[1] + n[1] * k]; });
  const right = spine.map((p, i) => { const n = nrm(i), k = wid[i] * chip() * 0.5; return [p[0] - n[0] * k, p[1] - n[1] * k]; });
  // 枝：背骨から外へのびる細いひび
  const branches = [];
  for (let k = 0; k < 18; k++) {
    const i = 4 + Math.floor(r() * (spine.length - 8)), p = spine[i], side = r() < 0.5 ? -1 : 1, n = nrm(i);
    const ang = Math.atan2(n[1] * side, n[0] * side) + (r() - 0.5) * 1.3, len = (50 + r() ** 1.5 * 190) * u;
    const pts = jag(r, p[0], p[1], p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len, 9, 10 * u);
    branches.push({ pts, wd: (0.5 + r() * 1.3) * u });
    if (r() < 0.6) { const q = pts[3 + Math.floor(r() * 4)], a2 = ang + (r() - 0.5) * 1.6, l2 = len * (0.3 + r() * 0.4); branches.push({ pts: jag(r, q[0], q[1], q[0] + Math.cos(a2) * l2, q[1] + Math.sin(a2) * l2, 6, 6 * u), wd: 0.5 * u }); }
  }
  // 浮かぶかけら：裂け目のまわりの、空間がはがれたような小さな破片
  const shards = Array.from({ length: 12 }, () => {
    const i = 8 + Math.floor(r() * (spine.length - 16)), p = spine[i], d = (25 + r() * 70) * u * (r() < 0.5 ? -1 : 1), s = (4 + r() ** 2 * 16) * u, n = 3 + Math.floor(r() * 2), asp = 0.25 + r() * 0.4;
    return { x: p[0] + d, y: p[1] + (r() - 0.5) * 30 * u, s, rot: r() * TAU, sp: (r() - 0.5) * 1.2, pts: Array.from({ length: n }, (_, k) => [Math.cos(k / n * TAU + r() * 0.8) * s, Math.sin(k / n * TAU + r() * 0.8) * s * asp]), ph: r() * TAU };
  });
  const stars = Array.from({ length: 160 }, () => ({ x: cx + (r() - 0.5) * 140 * u, y: cy + (r() - 0.5) * h * 0.85, s: (0.4 + r() ** 4 * 2.2) * u, tw: r() * TAU }));
  return { w, h, u, K, look, cx, cy, spine, left, right, wid, branches, shards, stars, layer: canvas(w, h), glow: canvas(w, h) };
}

export function drawRift(ctx, sec, st, opts = {}) {
  const { w, h, u, K, cx, cy } = st, open = opts.open ?? 1, L = st.layer, x = L.getContext('2d');
  if (open <= 0) return;
  x.clearRect(0, 0, w, h);
  // 開き具合：背骨に向かって縁を寄せる
  const ed = (side) => side.map((p, i) => [st.spine[i][0] + (p[0] - st.spine[i][0]) * open, st.spine[i][1] + (p[1] - st.spine[i][1]) * open]);
  const Lf = ed(st.left), Rt = ed(st.right);
  const path = () => { x.beginPath(); Lf.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); for (let i = Rt.length - 1; i >= 0; i--) x.lineTo(Rt[i][0], Rt[i][1]); x.closePath(); };
  // 1) まわりのもや
  const hz = x.createRadialGradient(cx, cy, 0, cx, cy, h * 0.5);
  hz.addColorStop(0, rgba(K.rim, 0.16 * open)); hz.addColorStop(1, rgba(K.rim, 0));
  x.save(); x.translate(cx, cy); x.scale(0.55, 1); x.translate(-cx, -cy); x.fillStyle = hz; x.beginPath(); x.arc(cx, cy, h * 0.5, 0, TAU); x.fill(); x.restore();
  // 2) 枝のひび（細く明るい）
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const b of st.branches) {
    const n = Math.max(2, Math.round(b.pts.length * clamp(open * 1.4 - 0.3)));
    if (n < 2) continue;
    for (const [lw, col, a] of [[b.wd * 4, K.rim, 0.18], [b.wd, K.hot, 0.6]]) {
      x.strokeStyle = rgba(col, a * open); x.lineWidth = lw; x.beginPath(); b.pts.slice(0, n).forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
    }
  }
  // 3) 裂け目の中：向こう側
  x.save(); path(); x.clip();
  const g = x.createLinearGradient(cx - 40 * u, 0, cx + 40 * u, 0);
  g.addColorStop(0, rgba(K.in1, 1)); g.addColorStop(0.5, rgba(K.in0, 1)); g.addColorStop(1, rgba(K.in1, 1));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (K.stars) for (const s of st.stars) { x.fillStyle = rgba([235, 240, 255], K.stars * (0.5 + 0.5 * Math.sin(sec * 3 + s.tw))); x.beginPath(); x.arc(s.x, s.y + sec * 6 * u, s.s, 0, TAU); x.fill(); }
  x.strokeStyle = rgba(K.rim, 0.55); x.lineWidth = 10 * u; path(); x.stroke(); // 内側に回りこむ縁の光
  x.strokeStyle = rgba(K.hot, 0.5); x.lineWidth = 3 * u; path(); x.stroke();
  if (K.light) { const lg = x.createRadialGradient(cx, cy, 0, cx, cy, h * 0.45); lg.addColorStop(0, 'rgba(255,255,255,1)'); lg.addColorStop(1, rgba(K.in1, 0.9)); x.fillStyle = lg; x.fillRect(0, 0, w, h); }
  x.restore();
  // 4) 縁：割れたガラスの断面のように明るい
  for (const [lw, col, a] of [[9 * u, K.rim, 0.35], [3 * u, K.rim, 0.75], [1.2 * u, K.hot, 1]]) {
    x.strokeStyle = rgba(col, a * open); x.lineWidth = lw;
    for (const side of [Lf, Rt]) { x.beginPath(); side.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
  }
  // 5) 浮かぶかけら
  for (const s of st.shards) {
    const bob = Math.sin(sec * 1.3 + s.ph) * 4 * u;
    x.save(); x.translate(s.x + (s.x - cx) * 0.1 * Math.sin(sec * 0.7 + s.ph), s.y + bob); x.rotate(s.rot + sec * s.sp);
    x.beginPath(); s.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
    x.fillStyle = rgba(K.light ? K.in1 : K.in1, 0.85 * open); x.fill();
    x.strokeStyle = rgba(K.rim, 0.9 * open); x.lineWidth = 1.2 * u; x.stroke();
    x.restore();
  }
  const G = st.glow, gx = G.getContext('2d');
  ctx.save();
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round(14 * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = 0.8; ctx.drawImage(G, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(L, 0, 0);
  ctx.restore();
}

/*
 * E 空間の裂け目・改（TK 2026-12-02 の参考画像）：空中が星形に割れて穴があく。
 *   中心は真っ黒な穴、その縁にシアンの光、まわりは奥へ落ちこむ紫の断面（切り子のような面）、
 *   外へは太い白いひびが画面の端まで走り、紫の結晶のかけらが浮かぶ。
 *   prepareBreach({ w, h, seed, look }) / drawBreach(ctx, sec, st, { open })
 * look: violet 紫とシアン（参考どおり） / crimson 赤と橙
 */
export const BREACH_LOOKS = {
  violet:  { wallHi: [150, 110, 230], wallLo: [40, 20, 100], glow: [40, 245, 255], glowHot: [210, 255, 255], crack: [245, 250, 255], crystal: [175, 140, 255], crystalHi: [235, 225, 255], void: [2, 0, 8] },
  crimson: { wallHi: [200, 70, 60], wallLo: [60, 8, 12], glow: [255, 140, 40], glowHot: [255, 235, 190], crack: [255, 240, 230], crystal: [230, 80, 70], crystalHi: [255, 210, 200], void: [6, 0, 0] }
};

export function prepareBreach({ w, h, seed = 1, look = 'violet' }) {
  const r = rng(seed * 97 + 13), u = h / 540, K = BREACH_LOOKS[look] || BREACH_LOOKS.violet, cx = w / 2, cy = h / 2;
  // 外の縁：星形（とがった先と、くぼみが交互）
  const N = 8, outer = [], inner = [];
  // 角度の間隔も、とがりの長さもばらばら。辺はまっすぐにせず、途中で折れる
  const angs = []; let acc = 0; for (let i = 0; i < N; i++) { acc += 0.6 + r() * 0.9; angs.push(acc); }
  angs.forEach((v, i) => angs[i] = v / acc * TAU + r() * 0.2);
  const rad = a => { const k = angs.reduce((b, v, j) => Math.abs(((a - v + Math.PI * 3) % TAU) - Math.PI) < Math.abs(((a - angs[b] + Math.PI * 3) % TAU) - Math.PI) ? j : b, 0); return k; };
  const spikeR = angs.map(() => (0.27 + r() ** 1.5 * 0.2) * h);
  for (let i = 0; i < N; i++) {
    const a0 = angs[i], a1 = angs[(i + 1) % N] + (i === N - 1 ? TAU : 0), am = (a0 + a1) / 2;
    outer.push([cx + Math.cos(a0) * spikeR[i] * 1.15, cy + Math.sin(a0) * spikeR[i]]);
    // 先から谷へ、谷から次の先へ、途中で2回ずつ折れる
    const vR = (0.15 + r() * 0.07) * h;
    for (const [t, fromR, toR, aa, bb] of [[1, spikeR[i], vR, a0, am], [2, vR, spikeR[(i + 1) % N], am, a1]]) {
      for (let k = 1; k <= 3; k++) {
        const f = k / 3, a = aa + (bb - aa) * f, R = (k === 3 && t === 1) ? vR : fromR + (toR - fromR) * (f ** (t === 1 ? 0.6 : 1.6)) + (r() - 0.5) * 0.03 * h;
        if (k === 3 && t === 2) break;
        outer.push([cx + Math.cos(a) * R * 1.15, cy + Math.sin(a) * R]);
      }
    }
  }
  // 内の穴：大きめで、ぎざぎざが大きい
  const M = 44;
  for (let i = 0; i < M; i++) {
    const a = (i / M) * TAU + (r() - 0.5) * 0.06, R = (0.11 + r() * 0.035 + (r() < 0.25 ? 0.03 + r() * 0.05 : 0)) * h;
    inner.push([cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R]);
  }
  // 断面の面：外の縁の各点と、内の穴のいちばん近い角度の点を結んで三角形にする
  const angOf = p => Math.atan2(p[1] - cy, (p[0] - cx) / 1.15);
  const near = a => { let best = 0, bd = 9; inner.forEach((p, j) => { let d = Math.abs(((angOf(p) - a + Math.PI * 3) % TAU) - Math.PI); if (d < bd) { bd = d; best = j; } }); return best; };
  const facets = [];
  for (let i = 0; i < outer.length; i++) {
    const A = outer[i], B = outer[(i + 1) % outer.length], ja = near(angOf(A)), jb = near(angOf(B));
    const tri = [A, B]; for (let j = jb; ; j = (j - 1 + M) % M) { tri.push(inner[j]); if (j === ja) break; if (tri.length > 14) break; }
    facets.push({ pts: tri, shade: 0.35 + r() * 0.65, split: r() < 0.6 ? [A, inner[ja], [(A[0] + B[0]) / 2 * 0.6 + inner[ja][0] * 0.4, (A[1] + B[1]) / 2 * 0.6 + inner[ja][1] * 0.4]] : null });
  }
  // 白いひび：とがった先から外へ、画面の端まで。太く、先へ細くなる
  const cracks = [];
  const spikes = angs.map((a, i) => [cx + Math.cos(a) * spikeR[i] * 1.15, cy + Math.sin(a) * spikeR[i]]);
  spikes.concat(outer.filter(() => r() < 0.05)).forEach((p, i) => {
    if (r() < 0.12) return;
    const a = Math.atan2(p[1] - cy, p[0] - cx) + (r() - 0.5) * 0.3, len = Math.hypot(w, h) * (0.35 + r() * 0.3);
    cracks.push({ pts: jag(r, p[0], p[1], p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len, 10, 14 * u), w0: (5 + r() * 7) * u, main: true });
    if (r() < 0.45) { const q = cracks[cracks.length - 1].pts[3 + Math.floor(r() * 4)], a2 = a + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.5), l2 = len * (0.2 + r() * 0.3); cracks.push({ pts: jag(r, q[0], q[1], q[0] + Math.cos(a2) * l2, q[1] + Math.sin(a2) * l2, 6, 8 * u), w0: (2 + r() * 2.5) * u }); }
  });
  // 細いひび：外の縁のまわりの、割れた空気の細かい線
  const fine = [];
  for (let k = 0; k < 16; k++) {
    const p = outer[Math.floor(r() * outer.length)], a = Math.atan2(p[1] - cy, p[0] - cx) + (r() - 0.5) * 2, len = (30 + r() * 120) * u;
    fine.push(jag(r, p[0], p[1], p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len, 6, 7 * u));
  }
  // 結晶：穴のまわりに浮かぶ、とがった紫のかけら（小さな群れも）
  const crystals = [];
  for (let k = 0; k < 9; k++) {
    const a = r() * TAU, d = (0.2 + r() * 0.28) * h, n = r() < 0.35 ? 3 : 1;
    const base = (r() - 0.5) * 1.2, s0 = (6 + r() ** 2 * 10) * u * (n > 1 ? 1.3 : 1);
    for (let m = 0; m < n; m++) { const fan = n > 1 ? (m - 1) * 0.5 : 0, sz = s0 * (m === 1 || n === 1 ? 1 : 0.7); crystals.push({ x: cx + Math.cos(a) * d * 1.15 - Math.sin(base + fan) * sz * 1.4 * (n > 1 ? 1 : 0), y: cy + Math.sin(a) * d + Math.cos(base + fan) * sz * 1.4 * (n > 1 ? 1 : 0), s: sz, rot: base + fan, ph: k * 1.7, el: 1.6 + r() * 0.8 }); }
  }
  return { w, h, u, K, look, cx, cy, outer, inner, facets, cracks, fine, crystals, layer: canvas(w, h), glow: canvas(w, h) };
}

/** 結晶ひとつ：細長いひし形を左右で明暗に塗りわけ、ふちを光らせる */
function crystal(x, c, K, u, a) {
  const s = c.s, L = s * c.el;
  const P = [[0, -L], [s * 0.5, -L * 0.62], [s * 0.5, L * 0.75], [0, L], [-s * 0.5, L * 0.75], [-s * 0.5, -L * 0.62]]; // 六角柱の結晶（先がとがる）
  x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
  const g = x.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, rgba(K.crystalHi, 0.95 * a)); g.addColorStop(0.5, rgba(K.crystal, 0.9 * a)); g.addColorStop(1, rgba(K.wallLo, 0.95 * a));
  x.fillStyle = g; x.fill();
  x.strokeStyle = rgba(K.crystalHi, 0.8 * a); x.lineWidth = 1 * u; x.stroke();
  x.strokeStyle = rgba(K.crystalHi, 0.6 * a); x.beginPath(); x.moveTo(0, -L); x.lineTo(0, L * 0.8); x.stroke(); // 稜線
}

export function drawBreach(ctx, sec, st, opts = {}) {
  const { w, h, u, K, cx, cy } = st, open = opts.open ?? 1, L = st.layer, x = L.getContext('2d');
  if (open <= 0) return;
  x.clearRect(0, 0, w, h);
  const sc = p => [cx + (p[0] - cx) * open, cy + (p[1] - cy) * open]; // 開き具合：中心から広がる
  const poly = pts => { x.beginPath(); pts.forEach((p, i) => { const q = sc(p); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); };
  x.lineCap = 'round'; x.lineJoin = 'round';
  // 1) 白いひび（太い→細い）：ひびは開くより先に端まで走る
  const reach = clamp(open * 1.6);
  for (const c of st.cracks) {
    const n = Math.max(2, Math.round(c.pts.length * reach)), p0 = c.pts[0], q0 = sc(p0), ox = q0[0] - p0[0], oy = q0[1] - p0[1];
    const kk = i => 1 - i / (c.pts.length - 1) * 0.6;
    for (const pass of [0, 1, 2]) for (let i = 0; i < n - 1; i++) {
      const t = i / (c.pts.length - 1), lw = c.w0 * (1 - t) ** 1.2 + 0.6 * u, a = c.pts[i], b = c.pts[i + 1];
      const ax = a[0] + ox * kk(i), ay = a[1] + oy * kk(i), bx = b[0] + ox * kk(i + 1), by = b[1] + oy * kk(i + 1);
      if (pass === 0) { x.strokeStyle = rgba(K.glow, 0.08); x.lineWidth = lw * 4; }
      else if (pass === 1) { x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = lw * 1.4 + 1.2 * u; }
      else { x.strokeStyle = rgba(K.crack, 0.97); x.lineWidth = lw; }
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
    }
  }
  x.strokeStyle = rgba(K.crack, 0.45 * reach); x.lineWidth = 0.9 * u;
  for (const f of st.fine) { x.beginPath(); f.forEach((p, i) => { const q = i ? p : sc(p); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.stroke(); }
  // 2) 断面：奥へ落ちこむ紫の面（外が明るく、内へ暗い）
  for (const f of st.facets) {
    const g = x.createRadialGradient(cx, cy, 0.08 * h * open, cx, cy, 0.42 * h * open);
    const hi = K.wallHi.map(v => v * (0.55 + 0.45 * f.shade)), lo = K.wallLo;
    g.addColorStop(0, rgba(lo, 1)); g.addColorStop(1, rgba(hi, 1));
    poly(f.pts); x.fillStyle = g; x.fill();
    x.strokeStyle = rgba(K.wallHi, 0.5); x.lineWidth = 1 * u; x.stroke();
    if (f.split) { poly(f.split); x.fillStyle = rgba(lo, 0.35); x.fill(); }
  }
  // 外の縁：割れ口のふち
  poly(st.outer); x.strokeStyle = rgba(K.crystalHi, 0.8); x.lineWidth = 1.6 * u; x.stroke();
  // 3) 穴：真っ黒
  poly(st.inner); x.fillStyle = rgba(K.void, 1); x.fill();
  // 4) 穴の縁のシアンの光（ゆらぐ）
  const fl = 0.85 + 0.15 * Math.sin(sec * 7) * Math.sin(sec * 3.1);
  for (const [lw, col, a] of [[22 * u, K.glow, 0.25], [9 * u, K.glow, 0.7], [3 * u, K.glowHot, 0.95]]) { poly(st.inner); x.strokeStyle = rgba(col, a * fl); x.lineWidth = lw * open; x.stroke(); }
  // 穴の中へ回りこむ光
  x.save(); poly(st.inner); x.clip();
  const ig = x.createRadialGradient(cx, cy, 0, cx, cy, 0.17 * h * open); ig.addColorStop(0, rgba(K.void, 0)); ig.addColorStop(0.7, rgba(K.void, 0)); ig.addColorStop(1, rgba(K.glow, 0.35 * fl));
  x.fillStyle = ig; x.fillRect(0, 0, w, h); x.restore();
  // 5) 結晶：ゆっくり浮かぶ
  for (const c of st.crystals) {
    x.save(); x.translate(cx + (c.x - cx) * (0.6 + 0.4 * open), cy + (c.y - cy) * (0.6 + 0.4 * open) + Math.sin(sec * 1.4 + c.ph) * 4 * u); x.rotate(c.rot + Math.sin(sec * 0.9 + c.ph) * 0.15);
    crystal(x, c, K, u, clamp(open * 1.5 - 0.3)); x.restore();
  }
  const G = st.glow, gx = G.getContext('2d');
  ctx.save();
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round(12 * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = 0.6; ctx.drawImage(G, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(L, 0, 0);
  ctx.restore();
}

/*
 * E 空間の裂け目・v4（TK 2026-12-02）：地割れ ＋ ガラスのひび。
 *   画面を縦に長く、右上へ少し傾いた斜めの裂け目が走る。縁は地割れのように角ばって欠け、
 *   内側には崩れた断面（壁）が奥へ落ちこみ、底は暗い異界。裂け目からは枝分かれした小さな割れ目と、
 *   ガラスのひび（放射するひび・それをつなぐ横のひび・細い髪の毛のようなひび）が画面じゅうに走る。
 *   prepareFissure({ w, h, seed, look }) / drawFissure(ctx, sec, st, { open, crack })
 *   open 0..1 裂け目の開き / crack 0..1 ひびの広がり
 */
export const FISSURE_LOOKS = {
  coldblue: { rim: [60, 140, 255], hot: [175, 240, 255], wallHi: [22, 38, 92], wallLo: [3, 5, 18], deep: [0, 1, 6], crack: [170, 225, 255], glow: [40, 190, 255], aura: 1 }, // 既定：ティンダロスの猟犬の青（TK 2026-12-03 案B）
  cyanviolet: { rim: [70, 215, 255], hot: [215, 250, 255], wallHi: [30, 40, 95], wallLo: [4, 5, 18], deep: [1, 1, 6], crack: [190, 240, 255], glow: [130, 70, 255], aura: 1 }, // シアンの縁＋紫のもや（TK 2026-12-03 案A）
  violet: { rim: [170, 70, 255], hot: [215, 160, 255], wallHi: [52, 30, 88], wallLo: [6, 2, 14], deep: [1, 0, 4], crack: [210, 170, 255], glow: [150, 50, 255], aura: 1 }, // TK 2026-12-03：全体を暗く、縁は怪しい紫の光
  toxic:  { rim: [60, 255, 185], hot: [205, 255, 230], wallHi: [18, 66, 56], wallLo: [2, 12, 10], deep: [0, 4, 3], crack: [180, 255, 220], glow: [25, 225, 140], aura: 1 }, // 毒々しい青緑（TK 2026-12-03）
  bluegray: { rim: [150, 180, 215], hot: [228, 236, 250], wallHi: [44, 54, 72], wallLo: [6, 8, 12], deep: [2, 3, 5], crack: [200, 215, 235], glow: [105, 135, 180], aura: 1 }, // 青灰色（TK 2026-12-03）
  white:  { rim: [235, 245, 255], hot: [255, 255, 255], wallHi: [150, 160, 185], wallLo: [25, 28, 40], deep: [4, 5, 10], crack: [250, 252, 255], glow: [200, 225, 255] },
  red:    { rim: [255, 110, 80], hot: [255, 230, 210], wallHi: [150, 50, 40], wallLo: [35, 4, 6], deep: [8, 0, 0], crack: [255, 235, 225], glow: [255, 90, 60] }
};

/** 角ばった地割れの縁：まっすぐな区間が角で折れる（ガラスより大きく、土より鋭い） */
function blocky(r, pts, amp) {
  return pts.map((p, i) => i === 0 || i === pts.length - 1 ? p : [p[0] + (r() - 0.5) * amp, p[1] + (r() - 0.5) * amp * 0.5]);
}

export function prepareFissure({ w, h, seed = 1, look = 'violet', wide = 1 }) {
  const r = rng(seed * 131 + 7), u = h / 540, K = FISSURE_LOOKS[look] || FISSURE_LOOKS.violet;
  // 背骨：右上から左下へ（上が右に傾く）。画面の上下をはみ出して走る
  const top = [w * (0.6 + r() * 0.06), -h * 0.06], bot = [w * (0.36 + r() * 0.06), h * 1.06];
  const S0 = jag(r, top[0], top[1], bot[0], bot[1], 9, 40 * u), S = [];
  for (let i = 0; i < S0.length - 1; i++) for (let k = 0; k < 4; k++) { const t = k / 4, a = S0[i], b = S0[i + 1]; S.push([a[0] + (b[0] - a[0]) * t + (k ? (r() - 0.5) * 7 * u : 0), a[1] + (b[1] - a[1]) * t]); }
  S.push(S0[S0.length - 1]);
  const dir = Math.atan2(bot[1] - top[1], bot[0] - top[0]), nx = -Math.sin(dir), ny = Math.cos(dir);
  // 幅：まん中ほど太いが、ふくらみとくびれが不規則（地割れ）
  let wv = 1; const W = S.map((p, i) => { const t = i / (S.length - 1); wv = clamp(wv + (r() - 0.5) * 0.4, 0.45, 1.45); return (0.3 + 0.7 * Math.sin(Math.PI * clamp(t * 1.1 - 0.05)) ** 0.8) * wv * 80 * u * wide; });
  let ka = 0.5, kb = 0.5; const wl = () => (ka = clamp(ka + (r() - 0.5) * 0.18, 0.32, 0.68)), wr = () => (kb = clamp(kb + (r() - 0.5) * 0.18, 0.32, 0.68));
  const edgeL = blocky(r, S.map((p, i) => { const k = W[i] * wl(); return [p[0] + nx * k, p[1] + ny * k]; }), 9 * u);
  const edgeR = blocky(r, S.map((p, i) => { const k = W[i] * wr(); return [p[0] - nx * k, p[1] - ny * k]; }), 9 * u);
  // 底（奥）の線：縁よりずっと細い
  const deepL = S.map((p, i) => [p[0] + nx * W[i] * 0.26, p[1] + ny * W[i] * 0.26]), deepR = S.map((p, i) => [p[0] - nx * W[i] * 0.26, p[1] - ny * W[i] * 0.26]);
  // 枝の割れ目（細い地割れ）
  const forks = [];
  for (let k = 0; k < 5; k++) {
    const i = 4 + Math.floor(r() * (S.length - 8)), side = r() < 0.5 ? 1 : -1, p = side > 0 ? edgeL[i] : edgeR[i];
    const a = Math.atan2(ny * side, nx * side) + (r() - 0.5) * 1.1 + (r() < 0.5 ? -0.5 : 0.5), len = (70 + r() * 150) * u;
    const sp = jag(r, p[0], p[1], p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len, 8, 10 * u), fw = (8 + r() * 10) * u;
    const fl = sp.map((q, j) => { const t = j / (sp.length - 1), ww = fw * (1 - t) ** 1.2; return [q[0] + Math.cos(a + Math.PI / 2) * ww * (0.5 + r() * 0.3), q[1] + Math.sin(a + Math.PI / 2) * ww * (0.5 + r() * 0.3)]; });
    const fr = sp.map((q, j) => { const t = j / (sp.length - 1), ww = fw * (1 - t) ** 1.2; return [q[0] - Math.cos(a + Math.PI / 2) * ww * (0.5 + r() * 0.3), q[1] - Math.sin(a + Math.PI / 2) * ww * (0.5 + r() * 0.3)]; });
    forks.push({ l: fl, r: fr, t: 0.2 + r() * 0.3 });
  }
  // ガラスのひび：縁のあちこちのハブから放射。長いものは画面の端まで。となりの放射を横のひびでつなぐ（くもの巣）
  const cracks = [], diag = Math.hypot(w, h);
  const hubs = [];
  for (let k = 0; k < 6; k++) { const i = 2 + Math.floor((k + r() * 0.8) / 6 * (S.length - 4)), side = r() < 0.5 ? 1 : -1; hubs.push({ p: side > 0 ? edgeL[i] : edgeR[i], side, t: i / S.length }); }
  // 離れた所の割れは置かない（TK 2026-12-02：ひびはすべて裂け目から広がる）
  for (const hb of hubs) {
    const base = hb.side ? Math.atan2(ny * hb.side, nx * hb.side) : r() * TAU, n = hb.free ? 6 + Math.floor(r() * 4) : 5 + Math.floor(r() * 4), rays = [];
    for (let j = 0; j < n; j++) {
      const a = hb.free ? base + j / n * TAU + (r() - 0.5) * 0.4 : base + (j / (n - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.3;
      const long = r() < (hb.free ? 0.2 : 0.3), len = long ? diag * (0.25 + r() * 0.35) : (40 + r() * 130) * u * (hb.free ? 0.8 : 1);
      const pts = jag(r, hb.p[0], hb.p[1], hb.p[0] + Math.cos(a) * len, hb.p[1] + Math.sin(a) * len, long ? 7 : 4, (long ? 9 : 4) * u); // ガラスのひびは、ほぼまっすぐで所々で折れる
      rays.push({ pts, a }); cracks.push({ pts, w0: (long ? 2.4 : 1.4) * u * (0.7 + r() * 0.6), t: hb.t, kind: 'ray' });
    }
    // くもの巣：となり合う放射を、ハブから同じくらいの距離でつなぐ
    rays.sort((A, B) => A.a - B.a);
    for (let j = 0; j < rays.length - 1; j++) for (const d of [0.25, 0.5]) {
      if (r() < 0.45) continue;
      const A = rays[j].pts, B = rays[j + 1].pts, ia = Math.min(A.length - 1, Math.round(A.length * d * (0.8 + r() * 0.4))), ib = Math.min(B.length - 1, Math.round(B.length * d * (0.8 + r() * 0.4)));
      if (Math.hypot(A[ia][0] - B[ib][0], A[ia][1] - B[ib][1]) > 160 * u) continue;
      cracks.push({ pts: jag(r, A[ia][0], A[ia][1], B[ib][0], B[ib][1], 2, 3 * u), w0: 0.9 * u, t: hb.t + 0.1, kind: 'web' });
    }
  }
  // 髪の毛のような細いひび（縁ぞい）
  const hair = [];
  for (let k = 0; k < 60; k++) { const i = Math.floor(r() * S.length), side = r() < 0.5 ? 1 : -1, p = side > 0 ? edgeL[i] : edgeR[i], a = Math.atan2(ny * side, nx * side) + (r() - 0.5) * 2.2, len = (8 + r() * 40) * u; hair.push(jag(r, p[0], p[1], p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len, 3, 3 * u)); }
  // 崩れたかけら：縁から少し浮いた、角ばった破片
  const chunks = Array.from({ length: 16 }, () => {
    const i = 2 + Math.floor(r() * (S.length - 4)), side = r() < 0.5 ? 1 : -1, p = side > 0 ? edgeL[i] : edgeR[i], d = (6 + r() * 40) * u, s = (3 + r() ** 2 * 12) * u, n = 4 + Math.floor(r() * 2);
    return { x: p[0] + nx * side * d, y: p[1] + ny * side * d, rot: r() * TAU, sp: (r() - 0.5) * 0.6, ph: r() * TAU, pts: Array.from({ length: n }, (_, k) => { const a = k / n * TAU + (r() - 0.5) * 0.7, rr = s * (0.6 + r() * 0.6); return [Math.cos(a) * rr, Math.sin(a) * rr]; }) };
  });
  return { w, h, u, K, look, S, W, nx, ny, edgeL, edgeR, deepL, deepR, forks, cracks, hair, chunks, layer: canvas(w, h), glow: canvas(w, h) };
}

export function drawFissure(ctx, sec, st, opts = {}) {
  const { w, h, u, K, S } = st, open = opts.open ?? 1, grow = opts.crack ?? 1, L = st.layer, x = L.getContext('2d');
  x.clearRect(0, 0, w, h);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const toward = (P, i) => [S[i][0] + (P[0] - S[i][0]) * open, S[i][1] + (P[1] - S[i][1]) * open];
  const EL = st.edgeL.map(toward), ER = st.edgeR.map(toward), DL = st.deepL.map(toward), DR = st.deepR.map(toward);
  const line = (pts, n = pts.length) => { x.beginPath(); for (let i = 0; i < n; i++) i ? x.lineTo(pts[i][0], pts[i][1]) : x.moveTo(pts[i][0], pts[i][1]); };
  const band = (A, B) => { x.beginPath(); A.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); for (let i = B.length - 1; i >= 0; i--) x.lineTo(B[i][0], B[i][1]); x.closePath(); };
  // 1) ガラスのひび（裂け目より先に、画面へ走る）
  for (const c of opts.glass ? st.cracks : []) { // 白いガラスのひびは既定で描かない（TK 2026-12-02）
    const g = clamp((grow - c.t * 0.6) / 0.4); if (g <= 0) continue;
    const n = Math.max(2, Math.ceil(c.pts.length * g));
    for (const [lw, col, a] of [[c.w0 * 3.5, K.glow, 0.12], [c.w0 * 1.6 + 0.8 * u, [0, 0, 0], 0.3], [c.w0, K.crack, 0.92]]) { x.strokeStyle = rgba(col, a); x.lineWidth = lw; line(c.pts, n); x.stroke(); }
  }
  // 細かい傷：縁から外へ、割れるのに合わせて走る（grow 0..1、傷ごとに少しずつ遅れて）
  x.lineWidth = 0.7 * u;
  st.hair.forEach((hl, k) => {
    const g = clamp((grow - (k % 7) * 0.06) / 0.45); if (g <= 0) return;
    const n = Math.max(2, Math.ceil(hl.length * g)), e = hl[n - 1], f = hl.length > n ? (hl.length * g) % 1 : 0;
    x.strokeStyle = rgba(K.crack, 0.5); line(hl, n); if (f > 0 && hl[n]) x.lineTo(e[0] + (hl[n][0] - e[0]) * f, e[1] + (hl[n][1] - e[1]) * f); x.stroke();
  });
  // 1b) 走る亀裂：開く前の、光る1本の線（opts.line：上から何割まで走ったか）
  if (opts.line > 0) {
    const n = Math.max(2, Math.ceil(S.length * clamp(opts.line))), lb = opts.lineGlow ?? 1;
    for (const [lw, col, a] of [[26 * u, K.glow, 0.25], [9 * u, K.rim, 0.6], [3 * u, K.hot, 0.95], [1.2 * u, [255, 255, 255], 1]]) { x.strokeStyle = rgba(col, a * lb); x.lineWidth = lw; line(S, n); x.stroke(); }
  }
  // 1c) 漏れる光：裂け目のまわりに、拍動に合わせてにじむ紫の光
  if (opts.leak > 0) {
    for (const [lw, a] of [[150 * u, 0.06], [80 * u, 0.1], [36 * u, 0.16]]) { x.strokeStyle = rgba(K.glow, a * opts.leak); x.lineWidth = lw * (0.85 + 0.15 * opts.leak); line(S); x.stroke(); }
  }
  if (open > 0) {
    // 2) 枝の割れ目
    for (const f of st.forks) {
      const o = clamp((open - f.t) / (1 - f.t)); if (o <= 0) continue;
      const n = Math.max(2, Math.ceil(f.l.length * o));
      band(f.l.slice(0, n), f.r.slice(0, n)); x.fillStyle = rgba(K.deep, 1); x.fill();
      x.strokeStyle = rgba(K.rim, 0.8); x.lineWidth = 1.4 * u; line(f.l.slice(0, n)); x.stroke(); line(f.r.slice(0, n)); x.stroke();
    }
    // 3) 断面の壁：縁から奥へ、明るい色から暗い色へ。左右で明暗を変えて立体に見せる
    for (const [E, D, lit] of [[EL, DL, 1], [ER, DR, 0.55]]) {
      for (let i = 0; i < E.length - 1; i++) {
        x.beginPath(); x.moveTo(E[i][0], E[i][1]); x.lineTo(E[i + 1][0], E[i + 1][1]); x.lineTo(D[i + 1][0], D[i + 1][1]); x.lineTo(D[i][0], D[i][1]); x.closePath();
        const g = x.createLinearGradient(E[i][0], E[i][1], D[i][0], D[i][1]), k = lit * (0.7 + 0.3 * Math.sin(i * 2.3));
        g.addColorStop(0, rgba(K.wallHi.map(v => v * k), 1)); g.addColorStop(1, rgba(K.wallLo, 1));
        x.fillStyle = g; x.fill(); x.strokeStyle = rgba(K.wallLo, 0.6); x.lineWidth = 0.8 * u; x.stroke();
      }
    }
    // 4) 底：異界の暗さと、奥からのぼる光
    band(DL, DR); x.fillStyle = rgba(K.deep, 1); x.fill();
    const fl = opts.pulse ?? 0.8 + 0.2 * Math.sin(sec * 5) * Math.sin(sec * 2.3);
    x.strokeStyle = rgba(K.glow, 0.5 * fl); x.lineWidth = 5 * u * open; line(S); x.stroke();
    x.strokeStyle = rgba(K.hot, 0.5 * fl); x.lineWidth = 1.2 * u; line(S); x.stroke();
    // 5) 縁：割れた断面のふちが光る
    const pulse = opts.pulse ?? 0.8 + 0.2 * Math.sin(sec * 2.2) * Math.sin(sec * 0.9 + 1);
    const rims = K.aura ? [[30 * u, K.glow, 0.14 * pulse], [16 * u, K.glow, 0.28 * pulse], [7 * u, K.rim, 0.55 * pulse], [2.2 * u, K.rim, 0.95], [0.9 * u, K.hot, 0.9]] : [[8 * u, K.rim, 0.3], [2.4 * u, K.rim, 0.85], [1 * u, K.hot, 1]];
    for (const [lw, col, a] of rims) { x.strokeStyle = rgba(col, a); x.lineWidth = lw; line(EL); x.stroke(); line(ER); x.stroke(); }
    if (K.aura) for (const f of st.forks) for (const [lw, a] of [[12 * u, 0.18], [3 * u, 0.6]]) { x.strokeStyle = rgba(K.glow, a * pulse); x.lineWidth = lw; line(f.l); x.stroke(); line(f.r); x.stroke(); }
    // 6) 浮かぶかけら
    for (const c of st.chunks) {
      // ループ（opts.loop 秒）では、浮き沈みも回転も長さの中でちょうど元に戻る動きにする
      const Lp = opts.loop, f = v => Lp ? TAU * Math.max(1, Math.round(v * Lp / TAU)) / Lp : v;
      const rot = Lp ? c.rot + Math.sin(sec * f(0.6) + c.ph) * c.sp * 1.5 : c.rot + sec * c.sp;
      x.save(); x.translate(c.x + Math.sin(sec * f(0.8) + c.ph) * 3 * u, c.y + Math.sin(sec * f(1.2) + c.ph) * 4 * u - open * 6 * u); x.rotate(rot);
      x.beginPath(); c.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
      x.fillStyle = rgba(K.wallLo, 0.95 * open); x.fill(); x.strokeStyle = rgba(K.rim, 0.85 * open); x.lineWidth = 1 * u; x.stroke(); x.restore();
    }
  }
  const G = st.glow, gx = G.getContext('2d');
  ctx.save();
  if (opts.dx || opts.dy) ctx.translate(opts.dx || 0, opts.dy || 0); // バキッと割れた瞬間の小さなゆれ（裂け目だけが動く）
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round((K.aura ? 18 : 10) * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = K.aura ? 0.9 : 0.55; ctx.drawImage(G, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(L, 0, 0);
  if (opts.flash > 0) { // 発光：画面全体が一瞬、白紫に光る
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    g.addColorStop(0, rgba(K.hot, 0.7 * opts.flash)); g.addColorStop(1, rgba(K.glow, 0.25 * opts.flash));
    ctx.fillStyle = g; ctx.fillRect(-w, -h, w * 3, h * 3);
  }
  ctx.restore();
}

/** 拍動：ドクン（強）・ドクン（弱）・休み。0..1 */
export function heartbeat(t, P = 1.7) {
  // ドクン、…ドクン、…：1拍ごとに、すっと強まってゆっくり引く。あとは休み（TK 2026-12-03 でゆっくりに）
  const ph = ((t % P) + P) % P, rise = 0.12, fall = 0.55;
  const one = q => q < 0 ? 0 : q < rise ? Math.sin(q / rise * Math.PI / 2) : Math.exp(-(((q - rise) / fall) ** 2) * 2.2);
  return clamp(one(ph) + one(ph + P));
}

/*
 * 空間の裂け目の動き（TK 2026-12-03）：
 *   ① バキン！：光とともに、1本の亀裂が上から下へ一気に走る（0.1秒）
 *   ② バキキン！：亀裂が3段に分かれて割れ開く（段ごとに小さく光り、ゆれる）
 *   ③ 開いたあとは、心臓の拍動のように紫の光が漏れる
 * loop：①②を省き、開いた状態で ③ だけをくり返す（拍動の間隔は長さを割り切れるように丸める）
 */
export const FISSURE_TIMING = { run: 0.1, runDur: 0.12, snaps: [0.85, 1.0, 1.15], snapOpen: [0.4, 0.72, 1], snapDur: 0.06 };
export function drawFissureAnim(ctx, sec, st, { D = 3.2, loop = false } = {}) {
  const T = FISSURE_TIMING, u = st.u;
  if (loop) {
    const P = D / Math.max(1, Math.round(D / 1.7)), b = heartbeat(sec, P);
    drawFissure(ctx, sec, st, { open: 1, crack: 1, pulse: 0.55 + 0.6 * b, leak: 0.35 + 0.65 * b, loop: D });
    return;
  }
  const flashAt = [T.run, ...T.snaps], flashK = [1, 0.55, 0.45, 0.6];
  let flash = 0; flashAt.forEach((a, i) => { const d = sec - a; if (d >= 0 && d < 0.3) flash = Math.max(flash, flashK[i] * (1 - d / 0.3) ** 2); });
  const lineP = clamp((sec - T.run) / T.runDur);
  let open = 0; T.snaps.forEach((a, i) => { if (sec >= a) open = (i ? T.snapOpen[i - 1] : 0) + (T.snapOpen[i] - (i ? T.snapOpen[i - 1] : 0)) * clamp((sec - a) / T.snapDur) ** 0.5; });
  let shake = 0; T.snaps.forEach(a => { const d = sec - a; if (d >= 0 && d < 0.25) shake = Math.max(shake, (1 - d / 0.25) ** 2); });
  const dx = shake * Math.sin(sec * 90) * 5 * u, dy = shake * Math.cos(sec * 77) * 3 * u;
  const after = sec - T.snaps[T.snaps.length - 1];
  const b = after > 0.15 ? heartbeat(after - 0.15) : 0;
  const lineGlow = open > 0 ? 0 : 0.75 + 0.25 * Math.sin(sec * 31) * Math.sin(sec * 13); // 開くまでの間、亀裂はちらつく
  drawFissure(ctx, sec, st, {
    open, crack: open, line: open > 0 ? 0 : lineP, lineGlow,
    pulse: after > 0 ? 0.55 + 0.6 * b : 1, leak: after > 0.15 ? 0.35 + 0.65 * b : open * 0.5,
    flash, dx, dy
  });
}
