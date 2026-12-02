/*
 * 演出APNGメーカー — 壁が壊れる（TK 2026-12-01：本物の壁の絵ではなく、シンプルな黒い面が壁のように壊れる）
 *   ・破片はのっぺりした単色（側面や縁の光はつけない）
 *   ・粉じんは薄いもやと細かな粒
 * 2種類：
 *   prepareWallReveal / drawWallReveal … 画面をおおう面が中央から砕けて、破片が手前へ飛び、下へ落ちて消える（場面転換）
 *   prepareWallBurst  / drawWallBurst  … 場面の上に、中央から破片と粉じんが手前へ飛び散る（演出）
 * どちらも sec（秒）で描く。
 */
import { rng, TAU } from './kit.js';

function clipHalf(poly, ax, ay, bx, by) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = bx - ax, ny = by - ay;
  const side = ([x, y]) => (x - mx) * nx + (y - my) * ny;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p);
    if ((sp <= 0) !== (sq <= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

function path(ctx, poly) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** けむりの元になる、ふわっとした不規則なかたまり（白、あとで色をつける） */
function smokeSprite(seed) {
  const S = 160, c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S });
  const x = c.getContext('2d'), r = rng(seed);
  for (let i = 0; i < 60; i++) {
    const a = r() * TAU, d = Math.pow(r(), 0.8) * S * 0.28, px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d, rr = S * (0.08 + r() * 0.16);
    const g = x.createRadialGradient(px, py, 0, px, py, rr);
    g.addColorStop(0, `rgba(255,255,255,${0.12 + r() * 0.12})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
  }
  return c;
}
const SPRITES = {};
function sprites() { return SPRITES.list || (SPRITES.list = [1, 2, 3, 4].map(smokeSprite)); }
/** けむり：中心から広がりながら大きくなり、ゆっくり薄れる */
function makeSmoke(r, n, x0, y0, u, t0, spread = 1) {
  return Array.from({ length: n }, () => {
    const a = r() * TAU, sp = (40 + Math.pow(r(), 1.3) * 300 * spread) * u;
    return { x: x0 + (r() - 0.5) * 40 * u, y: y0 + (r() - 0.5) * 30 * u, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.65, r0: (25 + r() * 35) * u, r1: (90 + r() * 140) * u, rot: r() * TAU, vr: (r() - 0.5) * 0.8, a: 0.35 + r() * 0.4, life: 0.9 + r() * 0.5, t0: t0 + r() * 0.1, k: Math.floor(r() * 4) };
  });
}
function smokeLayer(w, h, st) { return st.smokeC || (st.smokeC = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })); }
function drawSmoke(ctx, smoke, sec, col, st, endFade = 1) {
  const L = smokeLayer(st.w, st.h, st), x = L.getContext('2d'), sp = sprites();
  x.clearRect(0, 0, st.w, st.h);
  let any = false;
  for (const s of smoke) {
    const t = sec - s.t0;
    if (t < 0 || t > s.life) continue;
    any = true;
    const q = t / s.life, drag = (1 - Math.exp(-t * 2.5)) / 2.5;
    const R = s.r0 + (s.r1 - s.r0) * (1 - Math.pow(1 - q, 2));
    const al = s.a * Math.min(1, t / 0.08) * Math.pow(1 - q, 1.6);
    x.save();
    x.globalAlpha = al;
    x.translate(s.x + s.vx * drag, s.y + s.vy * drag - (s.rise ?? 25) * st.u * t);
    x.rotate(s.rot + s.vr * t);
    x.drawImage(sp[s.k], -R, -R, R * 2, R * 2);
    x.restore();
  }
  if (!any) return;
  // 白いけむりに色をつけて重ねる
  x.save(); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${col})`; x.fillRect(0, 0, st.w, st.h); x.restore();
  ctx.save(); ctx.globalAlpha = endFade; ctx.drawImage(L, 0, 0); ctx.restore();
}

/** 粉じん：薄いもや＋細かな粒（色は col） */
function makeDust(r, n, x0, y0, spread, u, t0) {
  return Array.from({ length: n }, () => {
    const a = r() * TAU, sp = (20 + Math.pow(r(), 1.5) * 260) * u;
    return { x: x0 + (r() - 0.5) * spread, y: y0 + (r() - 0.5) * spread * 0.7, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 20 * u, s: (0.5 + Math.pow(r(), 3) * 2.2) * u, a: 0.3 + r() * 0.7, life: 0.6 + r() * 0.8, t0: t0 + r() * 0.08 };
  });
}
function drawDust(ctx, dust, sec, col, k = 1) {
  ctx.fillStyle = `rgb(${col})`;
  for (const d of dust) {
    const t = sec - d.t0;
    if (t < 0 || t > d.life) continue;
    const drag = (1 - Math.exp(-t * 3)) / 3; // だんだん遅くなる
    ctx.globalAlpha = d.a * k * (1 - t / d.life);
    ctx.beginPath();
    ctx.arc(d.x + d.vx * drag, d.y + d.vy * drag + 30 * t * t, d.s, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawHaze(ctx, x, y, R, a, col) {
  if (a <= 0.003) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(0.6, `rgba(${col},${a * 0.35})`);
  g.addColorStop(1, `rgba(${col},0)`);
  ctx.save();
  ctx.translate(x, y); ctx.scale(1.3, 0.85); ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.restore();
}

/* ---------- 場面転換：面が砕けて場面が現れる ---------- */

const REVEAL_HIT = 0.08; // 当たる瞬間（秒）

export function prepareWallReveal({ w, h, seed = 1, center = { x: 0.5, y: 0.5 }, pieces = 1 }) {
  const r = rng(seed * 7717 + 5);
  const u = h / 360;
  const hx = center.x * w, hy = center.y * h;
  const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - hx, y - hy)));
  const seeds = [];
  const nIn = Math.round(26 * pieces), nOut = Math.round(34 * pieces);
  for (let i = 0; i < nIn; i++) { const a = r() * TAU, d = Math.pow(r(), 1.2) * far * 0.42; seeds.push([hx + Math.cos(a) * d * 1.3, hy + Math.sin(a) * d * 0.85]); }
  for (let i = 0; i < nOut; i++) seeds.push([r() * w, r() * h]);
  const rect = [[-4, -4], [w + 4, -4], [w + 4, h + 4], [-4, h + 4]];
  const list = [];
  seeds.forEach(([ax, ay], i) => {
    let poly = rect;
    for (let j = 0; j < seeds.length && poly.length; j++) if (j !== i) poly = clipHalf(poly, ax, ay, seeds[j][0], seeds[j][1]);
    if (poly.length < 3) return;
    let cx = 0, cy = 0;
    poly.forEach(([x, y]) => { cx += x; cy += y; });
    cx /= poly.length; cy /= poly.length;
    const dx = cx - hx, dy = cy - hy, d = Math.hypot(dx, dy) || 1, k = d / far;
    list.push({
      poly, local: poly.map(([x, y]) => [x - cx, y - cy]), cx, cy, k,
      dirx: dx / d, diry: dy / d,
      delay: REVEAL_HIT + k * 0.3 + r() * 0.05,          // 中央から外へ順に
      speed: (180 + 420 * (1 - k) + r() * 120) * u,       // 中央ほど速い
      grow: 0.6 + r() * 1.6 * (1 - k * 0.6),              // 手前へ（大きくなる）
      spin: (r() - 0.5) * 5, fall: (500 + r() * 500) * u,
      life: 0.55 + r() * 0.25
    });
  });
  const dust = makeDust(r, Math.round(120 * pieces), hx, hy, 260 * u, u, REVEAL_HIT);
  const smoke = makeSmoke(r, 34, hx, hy, u, REVEAL_HIT, 1.2);
  return { w, h, u, hx, hy, far, list, dust, smoke };
}

/** sec 秒目。col は面の色（'r,g,b'）、dustCol は粉じんの色 */
export function drawWallReveal(ctx, sec, st, col = '14,14,16', dustCol = '205,200,194', shake = 1, end = 1.5) {
  const { w, h, u, hx, hy, far, list, dust, smoke } = st;
  const endFade = Math.max(0, Math.min(1, (end - sec) / 0.3)); // 最後には何も残さない
  ctx.save();
  if (sec >= REVEAL_HIT) {
    const t = sec - REVEAL_HIT, e = Math.exp(-t / 0.12) * 10 * u * shake;
    ctx.translate(Math.round(Math.cos(t * 60) * e), Math.round(Math.sin(t * 47) * e * 0.7));
  }
  const face = st.only !== 'fx', fx = st.only !== 'face'; // 'face' = 面と破片だけ / 'fx' = けむり・粉じんだけ
  if (face) {
  // まだ飛んでいない破片の分だけ、面が残る
  // 破片がすべて飛び立ったあとは、面そのものを描かない（境目の消し残しが網目のように残らないように）
  if (!(sec > (st.lastDelay ??= Math.max(...list.map(p => p.delay))))) {
    ctx.fillStyle = `rgb(${col})`;
    ctx.fillRect(-30 * u, -30 * u, w + 60 * u, h + 60 * u);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 1.5 * u; ctx.lineJoin = 'round';
    for (const p of list) if (sec > p.delay) { path(ctx, p.poly); ctx.fill(); ctx.stroke(); } // 線でも消して、となりとの境目を残さない
    ctx.restore();
    // 「壁にひびが入る」のあとに続けるときは、はじめからひびの入った面
    if (st.cracked) punchCracks(ctx, st, 1.01);
  }
  ctx.fillStyle = `rgb(${col})`;
  // 飛んでいる破片（小さいもの＝奥から先に）
  const flying = list.filter(p => sec > p.delay && sec - p.delay < p.life).sort((a, b) => a.grow - b.grow);
  for (const p of flying) {
    const t = sec - p.delay;
    const fade = Math.min(1, Math.max(0, 1 - (t - p.life * 0.65) / (p.life * 0.35)));
    const at = tt => {
      const s = 1 + p.grow * tt * 1.8;
      return [hx + (p.cx - hx + p.dirx * p.speed * tt) * (1 + tt * 0.8), hy + (p.cy - hy + p.diry * p.speed * tt) * (1 + tt * 0.8) + 0.5 * p.fall * tt * tt, s, p.spin * tt];
    };
    // 動きの残像
    for (let i = 3; i >= 0; i--) {
      const tt = Math.max(0, t - i * 0.016);
      const [x, y, s, rot] = at(tt);
      ctx.save();
      ctx.globalAlpha = (i ? 0.12 : 1) * fade * endFade;
      ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
      path(ctx, p.local);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  }
  // 粉じん
  if (fx) {
    drawSmoke(ctx, smoke, sec, dustCol, st, endFade);
    drawDust(ctx, dust, sec, dustCol, 0.5 * endFade);
  }
  ctx.restore();
}

/* ---------- 演出：場面の上に破片と粉じんが飛び散る ---------- */

const BURST_HIT = 0.05;

export function prepareWallBurst({ w, h, seed = 1, center = { x: 0.5, y: 0.5 }, pieces = 1 }) {
  const r = rng(seed * 4409 + 9);
  const u = h / 360;
  const hx = center.x * w, hy = center.y * h;
  const chunks = Array.from({ length: Math.round(46 * pieces) }, () => {
    const a = r() * TAU, n = 5 + Math.floor(r() * 3), R = (3 + Math.pow(r(), 2.2) * 16) * u;
    const poly = Array.from({ length: n }, (_, i) => { const b = (i / n) * TAU + (r() - 0.5) * 0.7, rr = R * (0.6 + r() * 0.55); return [Math.cos(b) * rr, Math.sin(b) * rr * (0.6 + r() * 0.5)]; });
    return { poly, a, dirx: Math.cos(a), diry: Math.sin(a) * 0.75, speed: (200 + r() * 560) * u, grow: 0.3 + r() * 1.6, spin: (r() - 0.5) * 9, fall: (300 + r() * 500) * u, delay: BURST_HIT + r() * 0.12, x0: hx + (r() - 0.5) * 30 * u, y0: hy + (r() - 0.5) * 20 * u };
  });
  const dust = makeDust(r, Math.round(140 * pieces), hx, hy, 120 * u, u, BURST_HIT);
  const smoke = makeSmoke(r, 30, hx, hy, u, BURST_HIT, 1);
  return { w, h, u, hx, hy, chunks, dust, smoke };
}

export function drawWallBurst(ctx, sec, st, col = '14,14,16', dustCol = '205,200,194', end = 1.5) {
  const { u, hx, hy, chunks, dust, smoke } = st;
  const endFade = Math.max(0, Math.min(1, (end - sec) / 0.3)); // 最後には何も残さない
  drawSmoke(ctx, smoke, sec, dustCol, st, endFade);
  drawDust(ctx, dust, sec, dustCol, 0.5 * endFade);
  ctx.fillStyle = `rgb(${col})`;
  const order = chunks.filter(c => sec > c.delay).sort((a, b) => a.grow - b.grow);
  for (const c of order) {
    const t = sec - c.delay;
    for (let i = 3; i >= 0; i--) {
      const tt = Math.max(0, t - i * 0.016);
      const s = 1 + c.grow * tt * 1.8;
      const x = hx + (c.x0 - hx + c.dirx * c.speed * tt) * (1 + tt * 1.1);
      const y = hy + (c.y0 - hy + c.diry * c.speed * tt) * (1 + tt * 1.1) + 0.5 * c.fall * tt * tt;
      ctx.save();
      ctx.globalAlpha = (i ? 0.12 : 1) * endFade * Math.max(0, Math.min(1, 1 - (t - 0.6) / 0.3));
      ctx.translate(x, y); ctx.rotate(c.spin * tt); ctx.scale(s, s);
      path(ctx, c.poly);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------- C：面が砕けて場面が現れ、同時に破片が手前へ飛び散る（TK 2026-12-01） ----------
 * けむりは画面の真ん中に浮かべず、下半分にしばらく低くたまってから消える。
 */
export function prepareWallCombo({ w, h, seed = 1, center = { x: 0.5, y: 0.5 }, pieces = 1 }) {
  const reveal = prepareWallReveal({ w, h, seed, center, pieces });
  const burst = prepareWallBurst({ w, h, seed: seed + 1, center, pieces });
  reveal.smoke = [];
  burst.smoke = [];
  reveal.cracked = true;
  const r = rng(seed * 2741 + 13), u = h / 360;
  const low = { w, h, u, smoke: Array.from({ length: Math.round(40 * Math.max(0.6, pieces)) }, () => {
    const x0 = w * (0.05 + r() * 0.9), side = x0 < center.x * w ? -1 : 1;
    return {
      x: x0, y: h * (0.68 + r() * 0.3), vx: side * (20 + r() * 140) * u, vy: -(5 + r() * 25) * u,
      r0: (40 + r() * 40) * u, r1: (150 + r() * 130) * u, rot: r() * TAU, vr: (r() - 0.5) * 0.4,
      a: 0.22 + r() * 0.22, life: 1.2 + r() * 0.5, t0: REVEAL_HIT + 0.1 + r() * 0.35, k: Math.floor(r() * 4), rise: 6
    };
  }) };
  return { reveal, burst, low };
}

export function drawWallCombo(ctx, sec, st, col = '14,14,16', dustCol = '178,172,165', shake = 1, end = 2) {
  st.reveal.only = st.only;
  drawWallReveal(ctx, sec, st.reveal, col, dustCol, shake, end);
  if (st.only === 'face') return;
  const endFade = Math.max(0, Math.min(1, (end - sec) / 0.3));
  // 低くたまるけむり（上へはほとんど上がらない）
  const L = st.low;
  drawSmoke(ctx, L.smoke.map(s => s), sec, dustCol, L, endFade);
  drawWallBurst(ctx, sec, st.burst, col, dustCol, end);
}

/* ---------- 壁にひびが入る（C の前に使う短い演出、TK 2026-12-01） ----------
 * C で割れる破片の境目と同じ線が、ひびとして中央から外へ入る。ひびは面に細いすきまをあけて、うしろの場面が見える。
 * 3回ガッ、ガッ、ガッと入り（揺れつき）、最後はひびの入った面のまま止まる。
 */
function crackEdges(rv) {
  if (rv.edges) return rv.edges;
  const { w, h, u, hx, hy, far, list } = rv, seen = new Set(), edges = [], r = rng(31337);
  for (const p of list) {
    for (let i = 0; i < p.poly.length; i++) {
      const a = p.poly[i], b = p.poly[(i + 1) % p.poly.length];
      const onBorder = (q, o) => Math.abs(q[0] - o[0]) < 0.5 && (q[0] < 0 || q[0] > w) || Math.abs(q[1] - o[1]) < 0.5 && (q[1] < 0 || q[1] > h);
      if (onBorder(a, b)) continue;
      const key = [a, b].map(q => `${Math.round(q[0])},${Math.round(q[1])}`).sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      // ハブに近い端から伸びる
      const da = Math.hypot(a[0] - hx, a[1] - hy), db = Math.hypot(b[0] - hx, b[1] - hy);
      const [s, e] = da <= db ? [a, b] : [b, a];
      // 少しぎざぎざに（両端は動かさない）
      const n = Math.max(2, Math.round(Math.hypot(e[0] - s[0], e[1] - s[1]) / (14 * u)));
      const pts = [s];
      for (let j = 1; j < n; j++) { const t = j / n, nx = -(e[1] - s[1]), ny = e[0] - s[0], L = Math.hypot(nx, ny) || 1, o = (r() - 0.5) * 3 * u; pts.push([s[0] + (e[0] - s[0]) * t + nx / L * o, s[1] + (e[1] - s[1]) * t + ny / L * o]); }
      pts.push(e);
      const k0 = Math.min(da, db) / far, k1 = Math.max(da, db) / far;
      edges.push({ pts, k0, k1, w0: (1.8 - k0 * 1.1) * u, w1: (1.8 - k1 * 1.1) * u });
    }
  }
  return (rv.edges = edges);
}
/** ひびを、面にあいたすきまとして描く（destination-out）。reach（0..1）より内側だけ。 */
function punchCracks(ctx, rv, reach) {
  const edges = crackEdges(rv);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const e of edges) {
    if (e.k0 >= reach) continue;
    const f = e.k1 <= reach ? 1 : (reach - e.k0) / (e.k1 - e.k0);
    const n = e.pts.length - 1, upto = f * n;
    for (let i = 0; i < n && i < upto; i++) {
      const g = Math.min(1, upto - i), [ax, ay] = e.pts[i], [bx, by] = e.pts[i + 1];
      ctx.lineWidth = e.w0 + (e.w1 - e.w0) * (i / n);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + (bx - ax) * g, ay + (by - ay) * g);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 一撃の瞬間、ひびに沿って白い光が中心から外へ走る（sec は衝撃からの秒数） */
const FLASH_RUN = 0.22, FLASH_FADE = 0.12;
function flashCracks(ctx, rv, sec, reach) {
  if (sec > FLASH_RUN + FLASH_FADE * 4) return;
  const edges = crackEdges(rv), front = 1.05 * Math.min(1, sec / FLASH_RUN);
  const tail = Math.max(0, sec - FLASH_RUN); // 走り切ったあと全体が消えていく
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of [0, 1]) {
    for (const e of edges) {
      if (e.k0 >= reach || e.k0 >= front) continue;
      // 1本のひびは1本のパスで描く（つなぎ目に光の粒が出ないように）
      const n = e.pts.length - 1, lim = Math.min(front, reach);
      const f = e.k1 <= lim ? 1 : (lim - e.k0) / (e.k1 - e.k0), upto = f * n;
      const kMid = e.k0 + (Math.min(e.k1, lim) - e.k0) * 0.5;
      const a = (0.35 + 0.65 * Math.exp(-(front - kMid) / 0.18)) * Math.exp(-tail / FLASH_FADE);
      if (a < 0.02) continue;
      const lw = (e.w0 + e.w1) / 2;
      ctx.strokeStyle = pass ? `rgba(255,255,255,${a})` : `rgba(235,240,255,${a * 0.28})`;
      ctx.lineWidth = pass ? lw * 1.1 : lw * 5;
      ctx.beginPath(); ctx.moveTo(e.pts[0][0], e.pts[0][1]);
      for (let i = 0; i < n && i < upto; i++) { const g = Math.min(1, upto - i), [ax, ay] = e.pts[i], [bx, by] = e.pts[i + 1]; ctx.lineTo(ax + (bx - ax) * g, ay + (by - ay) * g); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

const CRACK_STEPS = [{ t: 0, reach: 0.22, amp: 6 }, { t: 0.14, reach: 0.5, amp: 7 }, { t: 0.3, reach: 1.01, amp: 10 }];
const RUN_TIME = 0.9; // mode 'run': 中心から外へ走り切るまでの秒数
const runReachAt = (sec, T) => { const x = Math.min(1, Math.max(0, sec / T)); return 1.01 * (1 - Math.pow(1 - x, 1.6)); };
const runReach = sec => runReachAt(sec, RUN_TIME);
const BIT_COL = '30,29,32', BIT_EDGE = 'rgba(88,86,92,0.55)'; // ほぼ黒のかけら（ふちだけ、ほんのり見える）

/** mode: 'run'（中心からじわっと外へ走る） | 'bang'（一撃で一気に走る＋揺れ＋かけら） | 'steps'（3段） */
export function prepareWallCrack({ w, h, seed = 1, center = { x: 0.5, y: 0.5 }, pieces = 1, mode = 'bang', runTime = RUN_TIME }) {
  const rv = prepareWallReveal({ w, h, seed, center, pieces });
  crackEdges(rv);
  const r = rng(seed * 991 + 3), u = h / 360;
  const bits = [];
  const bit = (e, t0, kick) => {
    const q = e.pts[Math.floor(r() * e.pts.length)];
    bits.push({ x: q[0], y: q[1], vx: (r() - 0.5) * 60 * u * kick, vy: (-30 * kick + r() * 40) * u, s: ((kick > 1 ? 1 : 0.7) + r() * (kick > 1 ? 3.4 : 1.6)) * u, t0, spin: r() * 6 });
  };
  if (mode === 'bang') {
    // 一撃: 中心寄りから多め、外側からも少しこぼれる
    for (let i = 0; i < 60; i++) {
      const pool = rv.edges.filter(e => e.k0 < (i < 40 ? 0.45 : 1.01));
      const e = pool[Math.floor(r() * pool.length)];
      bit(e, 0.02 + e.k0 * 0.08 + r() * 0.12, 1.6);
    }
  } else if (mode === 'run') {
    // ひびの先端が通りかかったところから、ぱらぱらこぼれる
    for (let i = 0; i < 40; i++) {
      const e = rv.edges[Math.floor(r() * rv.edges.length)];
      let lo = 0, hi = runTime; // runReach(t0) = e.k0 となる t0
      for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (runReachAt(m, runTime) < e.k0) lo = m; else hi = m; }
      bit(e, hi + r() * 0.1, 0.8);
    }
  } else {
    CRACK_STEPS.forEach((s, si) => {
      const pool = rv.edges.filter(e => e.k0 < s.reach && e.k0 >= (si ? CRACK_STEPS[si - 1].reach * 0.8 : 0));
      for (let i = 0; i < 14 && pool.length; i++) bit(pool[Math.floor(r() * pool.length)], s.t + r() * 0.06, 1);
    });
  }
  return { rv, bits, u, w, h, mode, runTime };
}

/** sec 秒目。走り切ったあとは、ひびの入った面のまま止まる */
export function drawWallCrack(ctx, sec, st, col = '14,14,16', shake = 1) {
  const { rv, bits, u, w, h, mode = 'steps' } = st;
  const face = st.only !== 'fx', fx = st.only !== 'face';
  const runReach = s2 => runReachAt(s2, st.runTime || RUN_TIME);
  let reach = 0, sx = 0, sy = 0;
  if (mode === 'run') {
    reach = runReach(sec);
    const e = sec < (st.runTime || RUN_TIME) ? 1.2 * u * shake : 0; // 走っている間だけ、ごく小さく震える
    sx = Math.cos(sec * 90) * e; sy = Math.sin(sec * 73) * e * 0.7;
  } else if (mode === 'bang') {
    reach = 1.01 * Math.min(1, 0.35 + sec / 0.07); // ガッ！で一気に全面へ
    const e = Math.exp(-sec / 0.12) * 14 * u * shake;
    sx = Math.cos(sec * 70) * e; sy = Math.sin(sec * 55 + 1) * e * 0.7;
  } else {
    for (const s of CRACK_STEPS) {
      if (sec < s.t) continue;
      const t = sec - s.t;
      reach = Math.max(reach, s.reach * Math.min(1, 0.55 + t / 0.06));
      const e = Math.exp(-t / 0.08) * s.amp * u * shake;
      sx += Math.cos(t * 70 + s.t * 9) * e; sy += Math.sin(t * 55 + s.t * 7) * e * 0.7;
    }
  }
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  if (face) {
    ctx.fillStyle = `rgb(${col})`;
    ctx.fillRect(-30 * u, -30 * u, w + 60 * u, h + 60 * u);
    if (reach > 0) punchCracks(ctx, rv, reach);
  }
  if (!fx) { ctx.restore(); return; }
  if (mode === 'bang' && reach > 0) flashCracks(ctx, rv, sec, reach);
  // こぼれるかけら（下へ落ちて画面の外へ）
  ctx.fillStyle = `rgb(${st.bitCol || BIT_COL})`;
  ctx.strokeStyle = st.bitEdge || BIT_EDGE;
  ctx.lineWidth = 0.8 * u;
  for (const b of bits) {
    const t = sec - b.t0;
    if (t < 0) continue;
    const y = b.y + b.vy * t + 0.5 * (st.g || 900 * u) * t * t;
    if (y > h + 10 * u) continue;
    ctx.save();
    ctx.translate(b.x + b.vx * t, y);
    ctx.rotate(b.spin + t * 8);
    ctx.beginPath(); ctx.moveTo(-b.s, -b.s * 0.6); ctx.lineTo(b.s * 0.9, -b.s * 0.8); ctx.lineTo(b.s * 0.6, b.s * 0.7); ctx.lineTo(-b.s * 0.8, b.s * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- ツールに登録する2つ（TK 2026-12-01） ----------
 *   壁にひびが入る（演出）: ひびの入り方 = 一撃（BANG）/ じわっと
 *   壁が壊れる（場面転換）: 先に入るひび = なし / 一撃 / じわっと → C で砕ける
 * 面の色は黒か白。模様（S.seed）が同じなら、2つのひびの線は同じになる。
 */
export const WALL_COLORS = {
  black: { col: '14,14,16', dust: '178,172,165', bit: '30,29,32', edge: 'rgba(88,86,92,0.55)' },
  white: { col: '238,236,232', dust: '150,146,140', bit: '214,211,206', edge: 'rgba(120,116,110,0.6)' }
};
const CRACK_LEAD = { none: 0, bang: 0.5, run: 1 }; // 場面転換で、砕ける前のひびにかける秒数
const COMBO_LEN = 2; // C の長さ（秒）

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export const wallCrackEffect = {
  setup(P, S) {
    const C = WALL_COLORS[P.color] || WALL_COLORS.black;
    const mode = P.hit === 'run' ? 'run' : 'bang';
    const st = prepareWallCrack({ w: S.w, h: S.h, seed: S.seed || 1, mode, runTime: Math.min(RUN_TIME, S.duration * 0.9) });
    st.bitCol = C.bit; st.bitEdge = C.edge;
    // TK 2026-12-02：かけらが空中で止まったまま終わらないように、長さの中で画面の下まで落ち切らせる。
    // 間に合わないときは落ちる速さ（重力）を上げる。
    const end = S.duration - 0.04, u = st.u;
    const exitAt = g => Math.max(0, ...st.bits.map(b => {
      const d = S.h + 12 * u - b.y; // 落ちる距離
      return b.t0 + (-b.vy + Math.sqrt(b.vy * b.vy + 2 * g * d)) / g;
    }));
    let g = 900 * u;
    for (let i = 0; i < 10 && exitAt(g) > end; i++) g *= 1.15; // 速くしても約4倍まで
    st.g = g;
    if (exitAt(g) > end) { // それでも間に合わない（とても短い長さ）ときは、かけらの出る時刻を前へ詰める
      const maxT0 = Math.max(...st.bits.map(b => b.t0)), fall = exitAt(g) - maxT0, k = Math.max(0, end - fall) / maxT0;
      st.bits.forEach(b => { b.t0 *= Math.min(1, k); });
    }
    return { st, C, shake: P.shake ?? 1 };
  },
  draw(ctx, t, P, o, S) {
    drawWallCrack(ctx, t * S.duration, o.st, o.C.col, o.shake);
  }
};

export const wallBreakTransition = {
  setup(P, S) {
    const { w, h } = S;
    const C = WALL_COLORS[P.color] || WALL_COLORS.black;
    const lead = P.crack in CRACK_LEAD ? P.crack : 'bang';
    const seed = S.seed || 1, pieces = P.pieces ?? 1;
    const combo = prepareWallCombo({ w, h, seed, pieces });
    combo.reveal.cracked = lead !== 'none';
    const crack = lead === 'none' ? null : prepareWallCrack({ w, h, seed, pieces, mode: lead });
    if (crack) { crack.bitCol = C.bit; crack.bitEdge = C.edge; }
    return { combo, crack, lead: CRACK_LEAD[lead], C, shake: P.shake ?? 1, mask: makeCanvas(w, h) };
  },
  cover(ctx, p, P, st, S) {
    const revealing = !!S.revealing;
    const q = revealing ? 1 - p : p;
    const D = S.duration * (S.direction === 'inout' ? 0.5 : 1); // 行って戻るときは、半分ずつ
    const sec = q * D;
    const { combo, crack, C, shake } = st;
    const lead = Math.min(st.lead, D * 0.4);
    const paint = (c, only) => {
      combo.only = only; if (crack) crack.only = only;
      if (crack && sec < lead) drawWallCrack(c, sec, crack, only === 'face' ? '255,255,255' : C.col, shake);
      else {
        drawWallCombo(c, (sec - lead) * COMBO_LEN / Math.max(0.3, D - lead), combo, only === 'face' ? '255,255,255' : C.col, C.dust, shake, COMBO_LEN);
        if (crack && only !== 'face') { crack.only = 'fx'; drawWallCrack(c, sec, crack, C.col, 0); } // ひびのかけらは途切れずに落ち切る
      }
    };
    if (revealing) { paint(ctx, undefined); return; }
    // おおうとき：場面のほうがひび割れて砕け、そのあとに面の色が現れる（場面が残っている所＝マスク）
    const m = st.mask.getContext('2d');
    m.clearRect(0, 0, S.w, S.h);
    paint(m, 'face');
    ctx.save();
    ctx.fillStyle = `rgb(${C.col})`;
    ctx.fillRect(0, 0, S.w, S.h);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(st.mask, 0, 0);
    ctx.restore();
    paint(ctx, 'fx');
  }
};
