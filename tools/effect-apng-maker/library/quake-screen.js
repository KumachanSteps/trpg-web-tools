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

/* 石の色（tone）：TK 2026-12-01「ほぼ影絵のように暗く、細部は描かない」。どれも黒に近い色味だけの違い */
const TONES = {
  concrete: [30, 30, 31],
  stone: [34, 29, 24],
  brick: [40, 22, 18],
  dark: [17, 16, 16]
};
export const toneRGB = t => TONES[t] || TONES.concrete;

/* 凸包（石らしい外形のため。くぼみを作らない＝パズルのピースに見えない） */
function hull(P) {
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/**
 * 石・がれきの外形（中心 0,0、外接半径 ≒ 1）。kind: 'rock' ごろっとした塊 / 'slab' 板状の破片 / 'shard' とがった欠片。
 * 辺はまっすぐで、ところどころ小さく折れる（欠けた角）。大きなくぼみは作らない。
 */
export function debrisShape(r, kind = 'rock') {
  let P = [];
  if (kind === 'slab') {
    const ar = 1.8 + r() * 1.6, hw = 1, hh = 1 / ar;
    P = [[-hw, -hh], [hw * (0.7 + r() * 0.3), -hh * (0.8 + r() * 0.4)], [hw, hh * (0.6 + r() * 0.5)], [-hw * (0.8 + r() * 0.2), hh]];
    // 折れた端（片側）はぎざぎざ
    const n = 2 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) P.splice(1, 0, [hw * (0.75 + r() * 0.3), -hh + 2 * hh * i / (n + 1)]);
  } else if (kind === 'shard') {
    const L = 1, W = 0.5 + r() * 0.25;
    P = [[-L, (r() - 0.5) * 0.2], [L * (0.2 + r() * 0.4), -W], [L, (r() - 0.5) * W], [L * (r() * 0.4), W * (0.7 + r() * 0.3)]];
  } else {
    const n = 7 + Math.floor(r() * 6), el = 0.62 + r() * 0.38;
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, rr = 0.75 + r() * 0.25; P.push([Math.cos(a) * rr, Math.sin(a) * rr * el]); }
    P = hull(P);
    // 角を少し落とす（欠けた角）：一部の頂点を2点に割る
    const Q = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (r() < 0.35) { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], t = 0.12 + r() * 0.12;
        Q.push([p[0] + (a[0] - p[0]) * t, p[1] + (a[1] - p[1]) * t], [p[0] + (b[0] - p[0]) * t, p[1] + (b[1] - p[1]) * t]); }
      else Q.push(p);
    }
    P = Q;
  }
  const rot = r() * Math.PI * 2, c = Math.cos(rot), s = Math.sin(rot);
  P = P.map(([x, y]) => [x * c - y * s, x * s + y * c]);
  const m = Math.max(...P.map(([x, y]) => Math.hypot(x, y)));
  return P.map(([x, y]) => [x / m, y / m]);
}

/** 外形を塗る（影絵：ほぼ黒一色、左上の縁だけごく薄く明るい。細部は描かない） */
export function fillDebris(x, P, cx, cy, R, rgb, rim = 0.16) {
  x.beginPath(); P.forEach(([px, py], i) => (i ? x.lineTo : x.moveTo).call(x, cx + px * R, cy + py * R)); x.closePath();
  const g = x.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0, `rgb(${rgb.map(v => Math.round(v * 1.45 + 6)).join(',')})`); g.addColorStop(0.55, `rgb(${rgb.join(',')})`); g.addColorStop(1, `rgb(${rgb.map(v => Math.round(v * 0.7)).join(',')})`);
  x.fillStyle = g; x.fill();
  if (rim > 0) { // 左上を向いた辺だけに細い光
    x.lineWidth = Math.max(0.8, R * 0.045); x.lineCap = 'round';
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = -(b[0] - a[0]), k = Math.hypot(nx, ny) || 1;
      const lit = -(nx / k) * 0.6 - (ny / k) * 0.8; // 外向き法線が左上ほど明るい
      if (lit < 0.25) continue;
      x.strokeStyle = `rgba(150,145,138,${(rim * (lit - 0.25) / 0.75).toFixed(3)})`;
      x.beginPath(); x.moveTo(cx + a[0] * R, cy + a[1] * R); x.lineTo(cx + b[0] * R, cy + b[1] * R); x.stroke();
    }
  }
}

/** 石・がれきのスプライト。size は外接の幅（px）。 */
export function rockSprite(seed, size, tone = 'concrete', kind = null) {
  const r = rng(seed);
  kind = kind || (r() < 0.6 ? 'rock' : r() < 0.7 ? 'slab' : 'shard');
  const S = Math.ceil(size * 1.1) + 6, c = canvas(S, S), x = c.getContext('2d');
  fillDebris(x, debrisShape(r, kind), S / 2, S / 2, size / 2, toneRGB(tone));
  return { c, S, kind };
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
function envAt(sec, D, hold = false) {
  const up = clamp(sec / 0.25), down = hold ? 1 : clamp((D - 0.35 - sec) / (D * 0.35));
  return up * Math.min(1, down);
}

export function prepareQuake({ w, h, seed = 1, level = 'strong', duration = 3, tone = 'concrete', amount = 1, loop = false }) {
  if (level === 'collapse') loop = false;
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
    const t0 = loop ? r() * duration : 0.12 + Math.pow(r(), 0.8) * (lastSpawn - 0.12); // ループ：1周の中に均等に
    rocks.push({ big, size, t0, x: 0.04 * w + r() * 0.92 * w, vx: (r() - 0.5) * 40 * u, vy: r() * 60 * u, rot: r() * 6.28, vr: (r() - 0.5) * (big ? 1.2 : 4),
      spr: big ? bigPool[i % bigPool.length] : pool[i % pool.length] });
  }
  const streams = [];
  for (let i = 0; i < L.streams; i++) streams.push({ x: (0.1 + 0.8 * (i + r() * 0.8) / L.streams) * w, t0: 0.15 + r() * 0.5, t1: duration * (0.55 + r() * 0.15), len: (0.35 + r() * 0.35) * h, wd: (4 + r() * 4) * u, seed: seed * 50 + i });
  const grit = [];
  for (let i = 0; i < L.grit * amount; i++) grit.push({ t0: loop ? r() * duration : 0.1 + r() * (duration - 0.75), x: r() * w, s: (0.8 + r() * 1.8) * u, dark: r() < 0.75, v0: r() * 120 * u, a: 0.55 + r() * 0.45 });
  const clouds = [];
  const nc = 7;
  for (let i = 0; i < nc; i++) clouds.push({ x: (i + 0.2 + r() * 0.6) / nc * w, y: (r() * 0.08 - 0.02) * h, R: (90 + r() * 80) * u * (0.8 + L.dust * 0.5), spr: i % 4, t0: 0.15 + r() * 0.5 });
  const puffs = [];
  if (L.puffs) for (const k of rocks) if (k.size > 34 * u) {
    // 下の端に届く時刻：y = -size + vy t + G t²/2 = h
    const D = h + k.size * 0.6, t = (-k.vy + Math.sqrt(k.vy * k.vy + 2 * G * D)) / G;
    puffs.push({ t0: loop ? (k.t0 + t) % duration : k.t0 + t, x: k.x + k.vx * t, R: k.size * 2.2, spr: Math.floor(r() * 4) });
  }
  const pile = level === 'collapse' ? preparePile({ w, h, u, G, D: duration, r, tones }) : null;
  return { w, h, u, L, G, rocks, streams, grit, clouds, puffs, pile, dust: [1, 2, 3, 4].map(i => dustSprite(seed * 10 + i)), darkDust: pile ? [1, 2, 3, 4].map(i => dustSprite(seed * 20 + i, 160, [58, 54, 50])) : null, duration, seed, loop };
}


/**
 * 天井が崩れる：数秒後に大きな黒い瓦礫が落ちてきて、下から積み重なり、最後は画面全体をふさぐ（TK 2026-12-01）。
 * 柱ごとの高さ（積もった面）に合わせて、落ちる場所と止まる高さを前もって決める。
 */
/** 外形の上側の線（左→右、ローカル座標 px） */
function upperOutline(P, R) {
  const bins = new Map();
  for (let j = 0; j < 160; j++) {
    const q = j / 160 * P.length, a = P[Math.floor(q)], b = P[(Math.floor(q) + 1) % P.length], t = q - Math.floor(q);
    const x = (a[0] + (b[0] - a[0]) * t) * R, y = (a[1] + (b[1] - a[1]) * t) * R, k = Math.round(x / 2);
    if (!bins.has(k) || bins.get(k)[1] > y) bins.set(k, [x, y]);
  }
  return [...bins.values()].sort((a, b) => a[0] - b[0]);
}

function preparePile({ w, h, u, G, D, r, tones }) {
  const tStart = clamp(D * 0.4, 1, 2), tFull = D - 0.22;
  const cw = 4, nc = Math.ceil(w / cw) + 1, H = new Float32Array(nc).fill(h + 4 * u);
  const rgb = toneRGB(tones[0] === 'concrete' && tones.length > 1 ? 'concrete' : tones[0]);
  const chunks = [];
  while (chunks.length < 260) {
    let lowest = -1e9; for (let i = 0; i < nc; i++) lowest = Math.max(lowest, H[i]);
    if (lowest < -0.02 * h) break;
    const kind = r() < 0.72 ? 'rock' : 'slab', P = debrisShape(r, kind);
    const R = (0.08 + Math.pow(r(), 1.5) * 0.14) * h * (chunks.length < 8 ? 1.3 : 1);
    // 外形の柱ごとの上下（相対、x は中心から）
    const rel = new Map();
    for (let j = 0; j < 200; j++) { // 輪郭の線をなぞって上下を拾う
      const q = j / 200 * P.length, a = P[Math.floor(q)], b = P[(Math.floor(q) + 1) % P.length], t = q - Math.floor(q);
      const px = (a[0] + (b[0] - a[0]) * t) * R, py = (a[1] + (b[1] - a[1]) * t) * R, i = Math.round(px / cw);
      const o = rel.get(i) || [1e9, -1e9]; o[0] = Math.min(o[0], py); o[1] = Math.max(o[1], py); rel.set(i, o);
    }
    const landAt = ci => { let y = 1e9; for (const [i, [, bot]] of rel) { const k = ci + i; if (k >= 0 && k < nc) y = Math.min(y, H[k] - bot); } return y; };
    // いちばん深く沈める（すいている）場所へ：候補を8つ見る
    let ci = 0, y = -1e9;
    for (let k = 0; k < 8; k++) { const c = Math.round((-0.04 + r() * 1.08) * w / cw), yy = landAt(c); if (yy !== 1e9 && yy > y) { y = yy; ci = c; } }
    if (y === -1e9) continue;
    const x = ci * cw, prof = new Map([...rel].map(([i, v]) => [ci + i, v]));
    y += R * 0.22; // 少しめり込ませて、すき間なく積もる
    for (const [i, [top]] of prof) if (i >= 0 && i < nc) H[i] = Math.min(H[i], y + top);
    { // すそ（下へ広がる山の斜面）も高さに入れる
      const ks = [...prof.keys()], kL = Math.min(...ks), kR = Math.max(...ks), yL = y + prof.get(kL)[0], yR = y + prof.get(kR)[0];
      for (let k = Math.max(0, kL - 80); k < kL; k++) H[k] = Math.min(H[k], yL + (kL - k) * cw / 1.2);
      for (let k = kR + 1; k < Math.min(nc, kR + 80); k++) H[k] = Math.min(H[k], yR + (k - kR) * cw / 1.2);
    }
    chunks.push({ P, R, x, y, rgb, upper: upperOutline(P, R), spin: (r() - 0.5) * 1.6, prof: [...prof.entries()].filter(([i]) => i >= -2 && i <= nc + 2).sort((a, b) => a[0] - b[0]) });
  }
  // 着地の時刻：順番どおり、だんだん間隔が詰まる（最後はどさどさと）
  const n = chunks.length;
  chunks.forEach((c, i) => {
    const q = i / Math.max(1, n - 1);
    c.tl = tStart + 0.55 + (tFull - tStart - 0.6) * (1 - (1 - q) ** 1.25);
    c.tf = Math.sqrt(2 * Math.max(0, c.y + c.R * 1.1) / G);
  });
  chunks.sort((a, b) => a.tl - b.tl);
  return { chunks, tFull, cw, dustSeed: Math.floor(r() * 1e6) };
}

function drawPile(ctx, sec, st) {
  const P = st.pile, { w, h, u, G } = st;
  for (const c of P.chunks) {
    const t0 = c.tl - c.tf; if (sec < t0) continue;
    const t = sec - t0, landed = sec >= c.tl;
    let y = landed ? c.y : c.y - (c.tf * c.tf - t * t) * G / 2;
    if (landed) { const k = sec - c.tl; if (k < 0.12) y += Math.sin(k / 0.12 * Math.PI) * c.R * 0.04; } // どすっと沈む
    const ang = landed ? 0 : c.spin * (c.tl - sec);
    ctx.save(); ctx.translate(c.x, y); ctx.rotate(ang);
    if (landed) { // 下は山の中身：外形の上側から画面の下まで、同じ暗い色で埋める
      const U = c.upper, bot = h + 60 * u - y;
      ctx.fillStyle = `rgb(${c.rgb.map(v => Math.round(v * 0.7)).join(',')})`;
      ctx.beginPath(); U.forEach(([px, py], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, px, py + 1));
      ctx.lineTo(U[U.length - 1][0] + bot * 1.2, bot); ctx.lineTo(U[0][0] - bot * 1.2, bot); ctx.closePath(); ctx.fill();
    }
    fillDebris(ctx, c.P, 0, 0, c.R, c.rgb, 0.2);
    ctx.restore();
  }
  // 着地したところで舞う、暗い砂ぼこり
  for (const c of P.chunks) {
    const t = sec - c.tl; if (t <= 0 || t > 0.9) continue;
    const a = clamp(t / 0.08) * clamp(1 - t / 0.9) * 0.55, R = c.R * (1 + 1.2 * Math.sqrt(t));
    ctx.globalAlpha = a; ctx.drawImage(st.darkDust[(c.x | 0) % 4], c.x - R, c.y - R * 0.9 - t * 30 * u, R * 2, R * 1.4);
  }
  ctx.globalAlpha = 1;
}

/** 揺れのずれ（px） */
export function shakeAt(sec, st, k = 1) {
  let e = (st.loop ? 1 : envAt(sec, st.duration, !!st.pile)) * st.L.amp * st.u * k; const T = 6.283;
  const D = st.duration, f = v => Math.max(1, Math.round(v * D)) / D; // 周波数を1周に合わせる（ループの継ぎ目が見えない）
  if (st.pile) for (const c of st.pile.chunks) { const t = sec - c.tl; if (t > 0 && t < 0.4) e += c.R / st.h * 40 * st.u * k * (1 - t / 0.4) ** 2; }
  const nx = Math.sin(T * f(7.3) * sec + 1.1) * 0.55 + Math.sin(T * f(12.7) * sec + 0.4) * 0.3 + Math.sin(T * f(3.1) * sec) * 0.15;
  const ny = Math.sin(T * f(9.1) * sec + 2.3) * 0.5 + Math.sin(T * f(14.3) * sec + 0.9) * 0.3 + Math.sin(T * f(2.3) * sec + 0.3) * 0.2;
  return [e * nx, e * ny * 0.7];
}

export function drawQuake(ctx, sec, st, image = null) {
  const { w, h, u, G, duration: D } = st;
  const [sx, sy] = shakeAt(sec, st);
  const loop = st.loop, env = loop ? 1 : envAt(sec, D), endFade = loop ? 1 : clamp((D - sec) / 0.45);
  const lt = t0 => loop ? (((sec - t0) % D) + D) % D : sec - t0; // ループでは1周前の続きも描く
  if (image) { // 自分の画像ごと揺らす：少し拡大して、ずらしても端が見えないように
    const k = Math.max(w / image.width, h / image.height) * (1 + (st.L.amp * 2.6 * u) / Math.min(w, h)), iw = image.width * k, ih = image.height * k;
    ctx.drawImage(image, (w - iw) / 2 + sx, (h - ih) / 2 + sy, iw, ih);
  }
  ctx.save(); ctx.translate(sx, sy);
  // 天井の砂ぼこり（揺れに合わせて広がり、下へ少し沈んでから消える）
  for (const c of st.clouds) {
    if (loop) { // ループ：ずっと漂う（ゆっくり息をする）
      const ph = Math.sin(6.283 * sec / D + c.t0 * 9), R = c.R * (0.95 + 0.06 * ph), y = c.y + 6 * u * (1 + ph);
      ctx.globalAlpha = st.L.dust * 0.62 * 0.85; ctx.drawImage(st.dust[c.spr], c.x - R, y - R * 0.9, R * 2, R * 2); continue;
    }
    const t = sec - c.t0; if (t <= 0) continue;
    const a = clamp(t / 0.6) * st.L.dust * (0.4 + 0.6 * Math.max(env, clamp(1 - (sec - D * 0.6) / (D * 0.4)) * 0.6)) * endFade;
    const R = c.R * (0.8 + 0.25 * t), y = c.y + t * 14 * u;
    ctx.globalAlpha = a * 0.85; ctx.drawImage(st.dust[c.spr], c.x - R, y - R * 0.9, R * 2, R * 2);
  }
  ctx.globalAlpha = 1;
  // 天井から流れ落ちる砂
  for (const s of st.streams) {
    if (!loop && sec < s.t0) continue;
    const grow = loop ? 1 : clamp((sec - s.t0) / 0.35), stop = loop ? 1 : clamp(1 - (sec - s.t1) / 0.4), a = grow * stop * endFade;
    if (a <= 0.01) continue;
    drawSandStream(ctx, s.x, 0, s.len * grow, s.wd, s.seed * 97 + Math.floor(sec * 24), a);
  }
  // 細かい砂粒・小石
  for (const g of st.grit) {
    const t = lt(g.t0); if (t <= 0) continue;
    const y = g.v0 * t + G * t * t / 2 - 4 * u; if (y > h + 8) continue;
    const v = g.v0 + G * t, len = Math.min(10 * u, v * 0.006);
    ctx.fillStyle = `rgba(${g.dark ? '50,46,42' : '150,140,126'},${g.a})`;
    ctx.fillRect(g.x, y - len, g.s, g.s + len);
  }
  // 石（回りながら落ちる、速さに合わせて少しぶれる）
  for (const k of st.rocks) {
    const t = lt(k.t0); if (t <= 0) continue;
    const y = -k.size * 0.7 + k.vy * t + G * t * t / 2; if (y - k.size > h) continue;
    const x = k.x + k.vx * t, v = k.vy + G * t, sc = k.size / (k.spr.S / 1.1);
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
    const t = lt(p.t0); if (t <= 0 || t > 1.6) continue;
    const a = clamp(t / 0.12) * clamp(1 - t / 1.6) * 0.8 * endFade, R = p.R * (0.6 + 0.8 * Math.sqrt(t));
    ctx.globalAlpha = a; ctx.drawImage(st.dust[p.spr], p.x - R, h - R * 0.75 - t * 10 * u, R * 2, R * 2);
  }
  ctx.globalAlpha = 1;
  if (st.pile) drawPile(ctx, sec, st);
  ctx.restore();
  if (st.pile) { // 最後は画面全体を黒でふさぐ（揺れで端がのぞかないように）
    const a = clamp((sec - st.pile.tFull + 0.12) / 0.12);
    if (a > 0) { const c = st.pile.chunks[0].rgb; ctx.fillStyle = `rgba(${c.map(v => Math.round(v * 0.7)).join(',')},${a})`; ctx.fillRect(0, 0, w, h); }
  }
}

/** 天井が崩れる（1回だけ・最後は画面がふさがる）：別のアセット element.ceiling-collapse 用 */
export const collapseEffect = {
  setup(P, S) {
    return prepareQuake({ w: S.w, h: S.h, seed: S.seed || 1, level: 'collapse', duration: S.duration, tone: P.tone || 'mix', amount: P.amount ?? 1 });
  },
  draw(ctx, t, P, st, S) { drawQuake(ctx, t * S.duration, st, P.image || null); }
};

export const quakeEffect = {
  setup(P, S) {
    return prepareQuake({ w: S.w, h: S.h, seed: S.seed || 1, level: P.level || 'strong', duration: S.duration, tone: P.tone || 'mix', amount: P.amount ?? 1, loop: S.play === 'loop' });
  },
  draw(ctx, t, P, st, S) { drawQuake(ctx, t * S.duration, st, P.image || null); }
};
