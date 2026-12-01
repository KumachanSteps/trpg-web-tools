/*
 * 演出APNGメーカー — 地震と落石（TK キュー #7）
 *   rockSprite(seed, size, tone) … 本物の石・コンクリート片らしい塊（ふくらみ＋ざらつき＋左上からの光）
 *   dustSprite(seed)             … 砂ぼこりの柔らかい雲
 * 静止画の検討用（デザイン案）。動きはこのあと。
 */
import { rng, clamp } from './kit.js';

function canvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

/* 値ノイズ（2D） */
function noise2(seed) {
  const r = rng(seed), P = new Float32Array(256 * 256);
  for (let i = 0; i < P.length; i++) P[i] = r();
  const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
  const sm = t => t * t * (3 - 2 * t);
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y, oct = 4) => { let s = 0, a = 0.5, f = 1, m = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f + i * 31, y * f + i * 17); m += a; a *= 0.5; f *= 2.1; } return s / m; };
}

/* 石の色（tone）：concrete 灰色、stone 茶色がかった石、brick れんが */
const TONES = {
  concrete: [[118, 116, 112], [150, 147, 141]],
  stone: [[112, 100, 86], [146, 132, 112]],
  brick: [[128, 70, 52], [160, 98, 74]],
  dark: [[70, 66, 62], [98, 94, 88]]
};

/** 石の塊のスプライト。size は外接の幅（px）。角ばった輪郭、面ごとの明暗、ざらつき、欠けた縁。 */
export function rockSprite(seed, size, tone = 'concrete') {
  const r = rng(seed), N = noise2(seed * 7 + 3);
  const S = Math.ceil(size * 1.25) + 6, c = canvas(S, S), x = c.getContext('2d');
  const cx = S / 2, cy = S / 2, R = size / 2;
  // 角ばった輪郭：頂点 6〜10、半径にむら、ところどころ大きく欠ける
  const n = 6 + Math.floor(r() * 5), pts = [];
  const elong = 0.7 + r() * 0.5, rot = r() * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
    let rr = R * (0.72 + r() * 0.3);
    if (r() < 0.2) rr *= 0.75;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr * elong;
    pts.push([cx + px * Math.cos(rot) - py * Math.sin(rot), cy + px * Math.sin(rot) + py * Math.cos(rot)]);
  }
  // 面（facet）：輪郭の各辺と、中心より少しずれた頂点とで三角形に分け、面ごとに向きを変える
  const apex = [cx + (r() - 0.5) * R * 0.5, cy + (r() - 0.5) * R * 0.4];
  const L = [-0.55, -0.7, 0.45]; // 左上からの光
  const tc = TONES[tone] || TONES.concrete;
  const bt = r(), base = tc[0].map((v, i) => v + (tc[1][i] - v) * bt);
  const img = x.createImageData(S, S), D = img.data;
  // 輪郭の内側判定と、各面の法線
  const inside = (px, py) => { let s = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) s = !s; } return s; };
  // 面（facet）：内側にばらまいた点のボロノイで、割れた平らな面に分ける。面ごとに外向き＋ばらつきの向き
  const m = 5 + Math.floor(r() * 6), seeds = [];
  while (seeds.length < m) { const sx = cx + (r() - 0.5) * R * 1.8, sy = cy + (r() - 0.5) * R * 1.8; if (inside(sx, sy)) seeds.push([sx, sy]); }
  const faces = seeds.map(([sx, sy]) => {
    const ox = (sx - cx) / R, oy = (sy - cy) / R;
    let nx = ox * 1.1 + (r() - 0.5) * 0.9, ny = oy * 1.1 + (r() - 0.5) * 0.9, nz = 0.9 + r() * 0.5;
    const k = Math.hypot(nx, ny, nz); return [nx / k, ny / k, nz / k];
  });
  const Lk = Math.hypot(...L), Ln = L.map(v => v / Lk);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    if (!inside(px + 0.5, py + 0.5)) continue;
    let b1 = 0, d1 = 1e9, d2 = 1e9;
    for (let i = 0; i < m; i++) { const d = (px - seeds[i][0]) ** 2 + (py - seeds[i][1]) ** 2; if (d < d1) { d2 = d1; d1 = d; b1 = i; } else if (d < d2) d2 = d; }
    let [nx, ny, nz] = faces[b1];
    const sc = 0.18 * (40 / size) ** 0.3, e = 0.9;
    const h0 = N(px * sc, py * sc), hx = N((px + e) * sc, py * sc) - h0, hy = N(px * sc, (py + e) * sc) - h0;
    nx -= hx * 1.4; ny -= hy * 1.4;
    const k = Math.hypot(nx, ny, nz); nx /= k; ny /= k; nz /= k;
    const dif = Math.max(0, nx * Ln[0] + ny * Ln[1] + nz * Ln[2]);
    const ridge = clamp((Math.sqrt(d2) - Math.sqrt(d1)) / 1.6); // 面と面の境目は少し暗い
    const grain = 0.92 + 0.16 * N(px * 0.8, py * 0.8, 2);
    const spot = 0.85 + 0.15 * clamp((N(px * 0.06 + 9, py * 0.06, 3) - 0.4) * 4);
    const lum = (0.22 + 0.62 * dif) * grain * spot * (0.8 + 0.2 * ridge); // 部屋の明るさに合うよう、全体は少し暗め
    const o = (py * S + px) * 4;
    D[o] = clamp(base[0] * lum / 255) * 255; D[o + 1] = clamp(base[1] * lum / 255) * 255; D[o + 2] = clamp(base[2] * lum / 255) * 255; D[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // 縁の欠け：細かい点で輪郭を削る＋暗い割れ線
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < Math.max(1, size * 0.05); i++) {
    const j = Math.floor(r() * n), p = pts[j], q = pts[(j + 1) % n], t = 0.2 + r() * 0.6;
    const ex = q[0] - p[0], ey = q[1] - p[1], el = Math.hypot(ex, ey), w = Math.min(el * 0.35, size * (0.06 + r() * 0.08));
    const mx = p[0] + ex * t, my = p[1] + ey * t, ix = (cx - mx) / R, iy = (cy - my) / R;
    x.beginPath(); x.moveTo(mx - ex / el * w, my - ey / el * w); x.lineTo(mx + ex / el * w, my + ey / el * w); x.lineTo(mx + ix * w * 0.9 + (r() - 0.5) * w, my + iy * w * 0.9); x.fill();
  }
  x.globalCompositeOperation = 'source-atop';
  x.strokeStyle = 'rgba(20,18,16,0.3)'; x.lineWidth = Math.max(0.6, size * 0.012);
  for (let i = 0; i < (size > 40 ? 2 : 0); i++) {
    let px = apex[0] + (r() - 0.5) * R * 0.6, py = apex[1] + (r() - 0.5) * R * 0.6, a = r() * Math.PI * 2;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * R * 0.18; py += Math.sin(a) * R * 0.18; x.lineTo(px, py); }
    x.stroke();
  }
  // 粉をかぶった明るい縁（上側）
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(cx - R, cy - R, cx + R * 0.3, cy + R * 0.3);
  g.addColorStop(0, 'rgba(225,218,205,0.22)'); g.addColorStop(0.5, 'rgba(225,218,205,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'source-over';
  return { c, S };
}

/** 砂ぼこりの雲（白っぽい茶色、ノイズでもくもく） */
export function dustSprite(seed, S = 192, col = [172, 160, 142]) {
  const N = noise2(seed * 13 + 5), c = canvas(S, S), x = c.getContext('2d'), img = x.createImageData(S, S), D = img.data;
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const dx = (px - S / 2) / (S / 2), dy = (py - S / 2) / (S / 2), d = Math.hypot(dx, dy);
    const fall = clamp(1 - d) ** 1.4;
    const v = N(px * 0.035, py * 0.035, 5);
    const a = clamp((v - 0.35) * 2.2) * fall;
    const o = (py * S + px) * 4, sh = 0.85 + 0.25 * N(px * 0.05 + 40, py * 0.05, 3);
    D[o] = col[0] * sh; D[o + 1] = col[1] * sh; D[o + 2] = col[2] * sh; D[o + 3] = a * 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** 天井のすき間から流れ落ちる砂（細い筋＋粒） */
export function drawSandStream(ctx, x0, y0, len, width, seed, alpha = 1, col = '178,166,146') {
  const r = rng(seed);
  // 芯：ぼやけた細い流れ（下へ行くほど広がって薄くなる）
  for (let k = 0; k < 3; k++) {
    const wk = width * (1 + k * 1.6), ak = [0.18, 0.09, 0.05][k] * alpha;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
    g.addColorStop(0, `rgba(${col},${ak})`); g.addColorStop(0.7, `rgba(${col},${ak * 0.5})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x0 - wk * 0.3, y0); ctx.lineTo(x0 + wk * 0.3, y0); ctx.lineTo(x0 + wk * 1.4, y0 + len); ctx.lineTo(x0 - wk * 1.4, y0 + len); ctx.fill();
  }
  // 粒：流れからこぼれて散る砂（小さく、丸っこく）
  for (let i = 0; i < len * 0.6; i++) {
    const t = Math.pow(r(), 0.8), sp = width * (0.6 + t * 2.6);
    const s = 0.7 + r() * 1.3;
    ctx.fillStyle = `rgba(${r() < 0.45 ? '96,88,78' : col},${(0.25 + r() * 0.4) * (1 - t * 0.8) * alpha})`;
    ctx.fillRect(x0 + (r() + r() - 1) * sp, y0 + t * len, s, s * (1 + r()));
  }
}

/* ================= 動き ================= */
const LEVELS = {
  light:    { amp: 4,  rocks: 14, rmin: 6,  rmax: 18,  big: 0, streams: 4, dust: 0.45, grit: 160, puffs: 0 },
  strong:   { amp: 9,  rocks: 48, rmin: 8,  rmax: 60,  big: 3, streams: 3, dust: 0.65, grit: 420, puffs: 1 },
  collapse: { amp: 14, rocks: 60, rmin: 10, rmax: 70,  big: 12, streams: 2, dust: 1,  grit: 700, puffs: 1 }
};

/** 揺れの強さ（0..1）：すぐ立ち上がり、しばらく続き、終わりの前に収まる */
function envAt(sec, D) {
  const up = clamp(sec / 0.25), down = clamp((D - 0.35 - sec) / (D * 0.35));
  return up * Math.min(1, down);
}

export function prepareQuake({ w, h, seed = 1, level = 'strong', duration = 3, tone = 'concrete', amount = 1 }) {
  const L = LEVELS[level] || LEVELS.strong, r = rng(seed * 31 + 7), u = h / 540;
  const G = 2.4 * h;                                   // 重力（px/s²）
  const lastSpawn = Math.max(0.3, duration - 1.15);   // 最後の石も画面の下まで落ちきる
  const tones = tone === 'mix' ? ['concrete', 'stone', 'dark', 'concrete', 'brick'] : [tone];
  const pool = [], bigPool = [];
  for (let i = 0; i < 10; i++) pool.push(rockSprite(seed * 100 + i, 64, tones[i % tones.length]));
  for (let i = 0; i < (L.big ? 5 : 0); i++) bigPool.push(rockSprite(seed * 200 + i, 150, tones[i % tones.length]));
  const rocks = [];
  const nR = Math.round(L.rocks * amount), nB = Math.round(L.big * amount);
  for (let i = 0; i < nR + nB; i++) {
    const big = i >= nR;
    const size = (big ? 70 + r() * 80 : L.rmin + Math.pow(r(), 2.2) * (L.rmax - L.rmin)) * u;
    const t0 = 0.12 + Math.pow(r(), 0.8) * (lastSpawn - 0.12);
    rocks.push({ big, size, t0, x: 0.04 * w + r() * 0.92 * w, vx: (r() - 0.5) * 40 * u, vy: r() * 60 * u, rot: r() * 6.28, vr: (r() - 0.5) * (big ? 1.2 : 4),
      spr: big ? bigPool[i % bigPool.length] : pool[i % pool.length] });
  }
  const streams = [];
  for (let i = 0; i < L.streams; i++) streams.push({ x: (0.1 + 0.8 * (i + r() * 0.8) / L.streams) * w, t0: 0.15 + r() * 0.5, t1: duration * (0.55 + r() * 0.15), len: (0.35 + r() * 0.35) * h, wd: (4 + r() * 4) * u, seed: seed * 50 + i });
  const grit = [];
  for (let i = 0; i < L.grit * amount; i++) grit.push({ t0: 0.1 + r() * (duration - 0.75), x: r() * w, s: (0.8 + r() * 1.8) * u, dark: r() < 0.75, v0: r() * 120 * u, a: 0.55 + r() * 0.45 });
  const clouds = [];
  const nc = 7;
  for (let i = 0; i < nc; i++) clouds.push({ x: (i + 0.2 + r() * 0.6) / nc * w, y: (r() * 0.08 - 0.02) * h, R: (90 + r() * 80) * u * (0.8 + L.dust * 0.5), spr: i % 4, t0: 0.15 + r() * 0.5 });
  const puffs = [];
  if (L.puffs) for (const k of rocks) if (k.size > 34 * u) {
    // 下の端に届く時刻：y = -size + vy t + G t²/2 = h
    const D = h + k.size * 0.6, t = (-k.vy + Math.sqrt(k.vy * k.vy + 2 * G * D)) / G;
    puffs.push({ t0: k.t0 + t, x: k.x + k.vx * t, R: k.size * 2.2, spr: Math.floor(r() * 4) });
  }
  return { w, h, u, L, G, rocks, streams, grit, clouds, puffs, dust: [1, 2, 3, 4].map(i => dustSprite(seed * 10 + i)), duration, seed };
}

/** 揺れのずれ（px） */
export function shakeAt(sec, st, k = 1) {
  const e = envAt(sec, st.duration) * st.L.amp * st.u * k, T = 6.283;
  const nx = Math.sin(T * 7.3 * sec + 1.1) * 0.55 + Math.sin(T * 12.7 * sec + 0.4) * 0.3 + Math.sin(T * 3.1 * sec) * 0.15;
  const ny = Math.sin(T * 9.1 * sec + 2.3) * 0.5 + Math.sin(T * 14.3 * sec + 0.9) * 0.3 + Math.sin(T * 2.3 * sec + 0.3) * 0.2;
  return [e * nx, e * ny * 0.7];
}

export function drawQuake(ctx, sec, st, image = null) {
  const { w, h, u, G, duration: D } = st;
  const [sx, sy] = shakeAt(sec, st);
  const env = envAt(sec, D), endFade = clamp((D - sec) / 0.45);
  if (image) { // 自分の画像ごと揺らす：少し拡大して、ずらしても端が見えないように
    const k = Math.max(w / image.width, h / image.height) * (1 + (st.L.amp * 2.6 * u) / Math.min(w, h)), iw = image.width * k, ih = image.height * k;
    ctx.drawImage(image, (w - iw) / 2 + sx, (h - ih) / 2 + sy, iw, ih);
  }
  ctx.save(); ctx.translate(sx, sy);
  // 天井の砂ぼこり（揺れに合わせて広がり、下へ少し沈んでから消える）
  for (const c of st.clouds) {
    const t = sec - c.t0; if (t <= 0) continue;
    const a = clamp(t / 0.6) * st.L.dust * (0.4 + 0.6 * Math.max(env, clamp(1 - (sec - D * 0.6) / (D * 0.4)) * 0.6)) * endFade;
    const R = c.R * (0.8 + 0.25 * t), y = c.y + t * 14 * u;
    ctx.globalAlpha = a * 0.85; ctx.drawImage(st.dust[c.spr], c.x - R, y - R * 0.9, R * 2, R * 2);
  }
  ctx.globalAlpha = 1;
  // 天井から流れ落ちる砂
  for (const s of st.streams) {
    if (sec < s.t0) continue;
    const grow = clamp((sec - s.t0) / 0.35), stop = clamp(1 - (sec - s.t1) / 0.4), a = grow * stop * endFade;
    if (a <= 0.01) continue;
    drawSandStream(ctx, s.x, 0, s.len * grow, s.wd, s.seed * 97 + Math.floor(sec * 24), a);
  }
  // 細かい砂粒・小石
  for (const g of st.grit) {
    const t = sec - g.t0; if (t <= 0) continue;
    const y = g.v0 * t + G * t * t / 2 - 4 * u; if (y > h + 8) continue;
    const v = g.v0 + G * t, len = Math.min(10 * u, v * 0.006);
    ctx.fillStyle = `rgba(${g.dark ? '50,46,42' : '150,140,126'},${g.a})`;
    ctx.fillRect(g.x, y - len, g.s, g.s + len);
  }
  // 石（回りながら落ちる、速さに合わせて少しぶれる）
  for (const k of st.rocks) {
    const t = sec - k.t0; if (t <= 0) continue;
    const y = -k.size * 0.7 + k.vy * t + G * t * t / 2; if (y - k.size > h) continue;
    const x = k.x + k.vx * t, v = k.vy + G * t, sc = k.size / (k.spr.S / 1.25);
    const { c, S } = k.spr;
    ctx.save(); ctx.translate(x, y);
    const blur = Math.min(k.size * 0.6, v / 24 * 0.7);
    ctx.rotate(k.rot + k.vr * t); ctx.scale(sc, sc);
    if (blur > 2) {
      ctx.rotate(-(k.rot + k.vr * t));
      for (let i = 5; i >= 1; i--) { ctx.globalAlpha = 0.12; ctx.save(); ctx.translate(0, -blur / sc * i / 5); ctx.rotate(k.rot + k.vr * t); ctx.drawImage(c, -S / 2, -S / 2); ctx.restore(); }
      ctx.globalAlpha = 1; ctx.rotate(k.rot + k.vr * t);
    }
    ctx.drawImage(c, -S / 2, -S / 2);
    ctx.restore();
  }
  // 床に落ちたところで舞う砂ぼこり
  for (const p of st.puffs) {
    const t = sec - p.t0; if (t <= 0 || t > 1.6) continue;
    const a = clamp(t / 0.12) * clamp(1 - t / 1.6) * 0.8 * endFade, R = p.R * (0.6 + 0.8 * Math.sqrt(t));
    ctx.globalAlpha = a; ctx.drawImage(st.dust[p.spr], p.x - R, h - R * 0.75 - t * 10 * u, R * 2, R * 2);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export const quakeEffect = {
  setup(P, S) {
    return prepareQuake({ w: S.w, h: S.h, seed: S.seed || 1, level: P.level || 'strong', duration: S.duration, tone: P.tone || 'mix', amount: P.amount ?? 1 });
  },
  draw(ctx, t, P, st, S) { drawQuake(ctx, t * S.duration, st, P.image || null); }
};
