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
    const wk = width * (1 + k * 1.6), ak = [0.32, 0.14, 0.06][k] * alpha;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
    g.addColorStop(0, `rgba(${col},${ak})`); g.addColorStop(0.7, `rgba(${col},${ak * 0.5})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x0 - wk * 0.3, y0); ctx.lineTo(x0 + wk * 0.3, y0); ctx.lineTo(x0 + wk * 1.4, y0 + len); ctx.lineTo(x0 - wk * 1.4, y0 + len); ctx.fill();
  }
  // 粒：流れからこぼれて散る砂（小さく、丸っこく）
  for (let i = 0; i < len * 0.9; i++) {
    const t = Math.pow(r(), 0.8), sp = width * (0.4 + t * 2.2);
    const s = 0.7 + r() * 1.3;
    ctx.fillStyle = `rgba(${r() < 0.3 ? '96,88,78' : col},${(0.35 + r() * 0.5) * (1 - t * 0.8) * alpha})`;
    ctx.fillRect(x0 + (r() + r() - 1) * sp, y0 + t * len, s, s * (1 + r()));
  }
}
