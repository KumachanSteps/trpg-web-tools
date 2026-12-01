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
  const dust = makeDust(r, Math.round(900 * pieces), hx, hy, 260 * u, u, REVEAL_HIT);
  return { w, h, u, hx, hy, far, list, dust };
}

/** sec 秒目。col は面の色（'r,g,b'）、dustCol は粉じんの色 */
export function drawWallReveal(ctx, sec, st, col = '14,14,16', dustCol = '205,200,194', shake = 1) {
  const { w, h, u, hx, hy, far, list, dust } = st;
  ctx.save();
  if (sec >= REVEAL_HIT) {
    const t = sec - REVEAL_HIT, e = Math.exp(-t / 0.12) * 10 * u * shake;
    ctx.translate(Math.round(Math.cos(t * 60) * e), Math.round(Math.sin(t * 47) * e * 0.7));
  }
  // まだ飛んでいない破片の分だけ、面が残る
  ctx.fillStyle = `rgb(${col})`;
  ctx.fillRect(-30 * u, -30 * u, w + 60 * u, h + 60 * u);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const p of list) if (sec > p.delay) { path(ctx, p.poly); ctx.fill(); }
  ctx.restore();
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
      ctx.globalAlpha = (i ? 0.12 : 1) * fade;
      ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
      path(ctx, p.local);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  // 粉じん
  const ht = sec - REVEAL_HIT;
  if (ht > 0) drawHaze(ctx, hx, hy, (120 + ht * 420) * u, 0.32 * Math.exp(-ht / 0.45), dustCol);
  drawDust(ctx, dust, sec, dustCol);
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
  const dust = makeDust(r, Math.round(1100 * pieces), hx, hy, 120 * u, u, BURST_HIT);
  return { w, h, u, hx, hy, chunks, dust };
}

export function drawWallBurst(ctx, sec, st, col = '14,14,16', dustCol = '205,200,194') {
  const { u, hx, hy, chunks, dust } = st;
  const ht = sec - BURST_HIT;
  if (ht > 0) drawHaze(ctx, hx, hy, (60 + ht * 520) * u, 0.38 * Math.exp(-ht / 0.5), dustCol);
  drawDust(ctx, dust, sec, dustCol);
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
      ctx.globalAlpha = i ? 0.12 : 1;
      ctx.translate(x, y); ctx.rotate(c.spin * tt); ctx.scale(s, s);
      path(ctx, c.poly);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}
