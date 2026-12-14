import { drawReticle } from './lockon-reticle.js';
import { drawHud } from './lockon-hud.js';
// 戦闘機のロックオン（TK 2026-12-14 案 v1）：HUD の照準が 1.6 秒ほどターゲットを探して動き、画面中央でロックオン
// prepareLockon({ w, h, seed, color }) / drawLockon(ctx, sec, st)。color: green（HUD 緑→ロックで赤）/ amber
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sm = t => { t = cl(t); return t * t * (3 - 2 * t); };
const eo = t => 1 - Math.pow(1 - cl(t), 3);
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${cl(a).toFixed(3)})`;
const COLORS = { green: { hud: [90, 255, 140], lock: [255, 50, 50] }, amber: { hud: [255, 190, 60], lock: [255, 60, 40] } };

export function prepareLockon({ w, h, seed = 1, color = 'green', style = 'C', hud = 'A' }) {
  const u = h / 540;
  // 探す道のり：あちこちに止まりながら動く点（画面に対する割合）
  const pts = [[0.24, 0.32], [0.7, 0.26], [0.62, 0.66], [0.3, 0.62], [0.42, 0.4], [0.5, 0.5]];
  return { w, h, u, pts, style, hud, col: COLORS[color] || COLORS.green, SEARCH: 1.6, LOCK: 1.75, tEnd: 2.6 };
}
function pathAt(st, t) {
  const n = st.pts.length - 1, x = cl(t / st.LOCK) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
  // 区間ごとに素早く動いて少し止まる（ease）＋細かい揺れ
  const e = sm(cl(f / 0.7)), a = st.pts[i], b = st.pts[i + 1];
  const jit = t < st.LOCK ? 0.006 : 0;
  return [(a[0] + (b[0] - a[0]) * e + Math.sin(t * 37) * jit) * st.w, (a[1] + (b[1] - a[1]) * e + Math.cos(t * 29) * jit) * st.h];
}
function brackets(ctx, x, y, r, len, lw, col, a) {
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = lw;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath(); ctx.moveTo(x + sx * r, y + sy * (r - len)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - len), y + sy * r); ctx.stroke();
  }
}
function pass(ctx, t, st, dark) {
  const { u, w, h, col } = st, cx = w / 2, cy = h / 2;
  const fin = 1 - cl((t - (st.tEnd - 0.3)) / 0.3), on = sm(t / 0.15) * fin;
  if (on <= 0) return;
  ctx.save(); ctx.lineCap = 'square'; ctx.shadowColor = rgba(col.hud, 0.8); ctx.shadowBlur = 8 * u;
  // HUD の枠（A：角の枠＋縦テープ＋方位＋レーダー＋バー／B：丸みのある大枠＋弧の目盛り＋レーダー＋円グラフ＋バー）。現れるときは少し広がりながら
  ctx.save(); ctx.globalAlpha = on; const sc = 1.04 - 0.04 * eo(t / 0.25); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  drawHud(ctx, st.hud, t, w, h, col.hud); ctx.restore();
  ctx.strokeStyle = rgba(col.hud, 0.75 * on); ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(cx, cy, 8 * u, 0, 7); ctx.stroke();
  const lk = t - st.LOCK; // ロック後の秒数
  const [px, py] = lk > 0 ? [cx, cy] : pathAt(st, t);
  // 探している照準：四角いかぎ括弧＋十字の線（画面の端まで細く伸びる）
  if (lk < 0.25) {
    const a = on * (lk > 0 ? 1 - lk / 0.25 : 1);
    ctx.strokeStyle = rgba(col.hud, 0.45 * a); ctx.lineWidth = 1.5 * u;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, py - 80 * u); ctx.moveTo(px, py + 80 * u); ctx.lineTo(px, h); ctx.moveTo(0, py); ctx.lineTo(px - 80 * u, py); ctx.moveTo(px + 80 * u, py); ctx.lineTo(w, py); ctx.stroke();
    const r = (lk > 0 ? 70 - 30 * eo(lk / 0.15) : 70 + 6 * Math.sin(t * 18)) * u;
    brackets(ctx, px, py, r, 22 * u, 4 * u, col.hud, a);
  }
  // ロックオン：照準（style C / D）が組み上がりながら赤で止まり、3回点滅、広がる輪
  if (lk > 0) {
    const k = eo(lk / 0.22);
    const blink = lk < 0.55 ? (Math.floor(lk / 0.09) % 2 ? 0.35 : 1) : 1, a = blink * fin;
    ctx.shadowColor = rgba(col.lock, 0.9); ctx.shadowBlur = 14 * u;
    ctx.globalAlpha = a; drawReticle(ctx, st.style, cx, cy, u, col.lock, lk / 0.22); ctx.globalAlpha = 1;
    // ロックした瞬間の広がる輪
    const e = cl((lk - 0.2) / 0.35); if (e > 0 && e < 1) { ctx.strokeStyle = rgba(col.lock, (1 - e) * fin); ctx.lineWidth = 3 * u * (1 - e) + 0.5; ctx.beginPath(); ctx.arc(cx, cy, (140 + 220 * eo(e)) * u, 0, 7); ctx.stroke(); }
  }
  ctx.restore();
}

let BUF = null;
export function drawLockon(ctx, t, st) {
  // 明るい背景でも見えるように、線をいったん別の板に描き、黒くぼかした影を下に敷いてから重ねる
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (!BUF || BUF.width !== W || BUF.height !== H) BUF = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const b = BUF.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  pass(b, t, st, false);
  ctx.save(); ctx.filter = `brightness(0) blur(${2.5 * st.u}px)`; ctx.globalAlpha = 0.75; ctx.drawImage(BUF, 0, 0); ctx.drawImage(BUF, 0, 0); ctx.restore();
  ctx.drawImage(BUF, 0, 0);
}

// 通常時の HUD 画面（ロックオンなし）のループ素材：loop 秒でつなぎ目なく一周する
export function drawHudLoop(ctx, t, { hud = 'B', color = 'green', loop = 8 } = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height, u = H / 540, col = (COLORS[color] || COLORS.green).hud;
  if (!BUF || BUF.width !== W || BUF.height !== H) BUF = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const b = BUF.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawHud(b, hud, ((t % loop) + loop) % loop, W, H, col, loop);
  b.save(); b.strokeStyle = rgba(col, 0.75); b.lineWidth = 2 * u; b.shadowColor = rgba(col, 0.8); b.shadowBlur = 8 * u; b.beginPath(); b.arc(W / 2, H / 2, 8 * u, 0, 7); b.stroke(); b.restore();
  ctx.save(); ctx.filter = `brightness(0) blur(${2.5 * u}px)`; ctx.globalAlpha = 0.75; ctx.drawImage(BUF, 0, 0); ctx.drawImage(BUF, 0, 0); ctx.restore();
  ctx.drawImage(BUF, 0, 0);
}
