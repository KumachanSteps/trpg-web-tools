// 電撃（TK 2026-12-16〜）：スタンガン・感電の描画部品
// bolt()：2点のあいだのぎざぎざの電流（中点をずらす分割）。drawBolt()：青白い光のにじみ＋白い芯
export const TAU = Math.PI * 2;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function bolt(r, x0, y0, x1, y1, rough = 0.22, depth = 6) {
  let pts = [[x0, y0], [x1, y1]];
  let amp = Math.hypot(x1 - x0, y1 - y0) * rough;
  for (let d = 0; d < depth; d++) {
    const nx = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
      const o = (r() - 0.5) * amp;
      nx.push([ax, ay], [(ax + bx) / 2 - dy / L * o, (ay + by) / 2 + dx / L * o]);
    }
    nx.push(pts[pts.length - 1]); pts = nx; amp *= 0.55;
  }
  return pts;
}
// 枝分かれする電流：本流から、ところどころ細い枝
export function branchy(r, x0, y0, x1, y1, { rough = 0.25, branches = 3, blen = 0.35 } = {}) {
  const main = bolt(r, x0, y0, x1, y1, rough), out = [{ pts: main, w: 1 }];
  for (let b = 0; b < branches; b++) {
    const i = 2 + Math.floor(r() * (main.length - 4)), [bx, by] = main[i];
    const ang = Math.atan2(y1 - y0, x1 - x0) + (r() - 0.5) * 1.8, L = Math.hypot(x1 - x0, y1 - y0) * blen * (0.4 + r() * 0.6);
    out.push({ pts: bolt(r, bx, by, bx + Math.cos(ang) * L, by + Math.sin(ang) * L, rough * 1.1, 5), w: 0.5 });
  }
  return out;
}
export function drawBolt(ctx, pts, w, a = 1, col = [120, 190, 255]) {
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  path(); ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.18 * a})`; ctx.lineWidth = w * 9; ctx.stroke();
  path(); ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.45 * a})`; ctx.lineWidth = w * 3.6; ctx.stroke();
  path(); ctx.strokeStyle = `rgba(235,248,255,${a})`; ctx.lineWidth = w * 1.3; ctx.stroke();
  ctx.restore();
}
export function glow(ctx, x, y, R, a = 1, col = [120, 190, 255]) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, `rgba(240,250,255,${a})`); g.addColorStop(0.25, `rgba(${col[0]},${col[1]},${col[2]},${0.6 * a})`); g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.restore();
}

/* ---------- A スタンガン：2つの電極のあいだで放電がはじけ続ける（ループ） ----------
 * 形は 1/20 秒ごとに作り直す（key＝その番号）。loop 秒で番号が一周するので、ループのつなぎ目が出ない */
export function drawStunGun(ctx, sec, W, H, { seed = 1, loop = 1.5, rate = 20 } = {}) {
  const u = H / 540, n = Math.max(1, Math.round(loop * rate)), key = ((Math.floor(sec * rate) % n) + n) % n;
  const r = rng(seed * 1000 + key * 17 + 5), ax = W * 0.38, bx = W * 0.62, y = H * 0.5;
  const fl = 0.75 + 0.25 * r();
  const arcs = 3 + Math.floor(r() * 3);
  for (let k = 0; k < arcs; k++) {
    const mid = (r() - 0.5) * 200 * u, mx = W / 2 + (r() - 0.5) * 60 * u;
    const p1 = bolt(r, ax, y, mx, y + mid, 0.35, 5), p2 = bolt(r, mx, y + mid, bx, y, 0.35, 5);
    drawBolt(ctx, p1.concat(p2.slice(1)), (k ? 1.6 : 3) * u, (k ? 0.7 : 1) * fl);
  }
  for (let k = 0; k < 7; k++) {
    const sx = r() < 0.5 ? ax : bx, a = r() * TAU, L = (30 + r() * 60) * u;
    drawBolt(ctx, bolt(r, sx, y, sx + Math.cos(a) * L, y + Math.sin(a) * L, 0.4, 4), 0.8 * u, 0.8 * fl);
  }
  glow(ctx, ax, y, 46 * u * (0.9 + 0.2 * r()), fl); glow(ctx, bx, y, 46 * u * (0.9 + 0.2 * r()), fl);
  glow(ctx, W / 2, y, 170 * u, 0.3 * fl);
}

/* ---------- B 感電：命中点から枝分かれした電流が画面のあちこちへ走り、何度かはじけ直して消える ----------
 * 0〜0.12 秒：白い閃光と、電流が中心から外へのびる → 0.12〜0.7 秒：1/15 秒ごとに形を変えて明滅 → 1.0 秒で消える（TK 2026-12-16：既定は約1秒） */
export const SHOCK_END = 1.0;
export function drawShock(ctx, sec, W, H, { seed = 1, x = 0.5, y = 0.5 } = {}) {
  if (sec < 0 || sec > SHOCK_END) return;
  const u = H / 540, cx = W * x, cy = H * y;
  const grow = Math.min(1, sec / 0.12), fade = 1 - Math.max(0, (sec - 0.7) / (SHOCK_END - 0.7));
  const key = sec < 0.12 ? 0 : 1 + Math.floor((sec - 0.12) * 15);
  const r = rng(seed * 733 + key * 29 + 1);
  const fl = key === 0 ? 1 : 0.55 + 0.45 * r();
  const nb = key === 0 ? 9 : 5 + Math.floor(r() * 4);
  for (let k = 0; k < nb; k++) {
    const a = k / nb * TAU + (r() - 0.5) * 0.6, L = (180 + r() * 260) * u * (key === 0 ? 1 : 0.6 + 0.5 * r()) * grow;
    for (const b of branchy(r, cx, cy, cx + Math.cos(a) * L * 1.4, cy + Math.sin(a) * L, { branches: 3 })) {
      // のびている途中は、先の方を切る
      const pts = grow < 1 ? b.pts.slice(0, Math.max(2, Math.ceil(b.pts.length * grow))) : b.pts;
      drawBolt(ctx, pts, b.w * 1.8 * u, (b.w > 0.9 ? 1 : 0.75) * fl * fade);
    }
  }
  glow(ctx, cx, cy, 120 * u * (key === 0 ? 1.4 : 1), fl * fade);
  if (sec < 0.1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(170,215,255,${0.25 * (1 - sec / 0.1)})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}
