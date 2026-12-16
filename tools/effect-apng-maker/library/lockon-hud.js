// HUD の枠のデザイン案（TK 2026-12-14）。drawHud(ctx, style, t, W, H, col)。t は秒（バーやレーダーの動き用）。文字は入れない
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const TAU = Math.PI * 2;
// ループ素材用：LOOP 秒でちょうど一周するように、動きの速さ（角速度）を切り上げてそろえる。0 ならそのまま
let LOOP = 0;
const q = w => LOOP ? Math.sign(w) * TAU * Math.max(1, Math.ceil(Math.abs(w) * LOOP / TAU - 1e-6)) / LOOP : w;
function line(ctx, pts, close) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (close) ctx.closePath(); ctx.stroke(); }
// 縦のテープ（高度・速度）：目盛りが t で流れる。side=1 で右（目盛りは左向き）
function tape(ctx, x, y0, y1, side, t, speed, u, col) {
  const step = 14 * u, off = (t * speed * u) % (step * 5);
  ctx.save(); ctx.beginPath(); ctx.rect(x - 40 * u, y0, 80 * u, y1 - y0); ctx.clip();
  ctx.lineWidth = 2 * u;
  for (let y = y0 - step * 5 + off, i = 0; y < y1 + step; y += step, i++) { const big = Math.round((y - off - y0) / step) % 5 === 0; const L = (big ? 18 : 9) * u; line(ctx, [[x, y], [x - side * L, y]]); }
  ctx.restore();
  ctx.lineWidth = 2.5 * u; line(ctx, [[x, y0], [x, y1]]);
  // 現在値の指針（三角と小さな窓）
  const ym = (y0 + y1) / 2; ctx.beginPath(); ctx.moveTo(x - side * 22 * u, ym); ctx.lineTo(x - side * 34 * u, ym - 8 * u); ctx.lineTo(x - side * 34 * u, ym + 8 * u); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2 * u; ctx.strokeRect(x + side * 8 * u - (side > 0 ? 0 : 46 * u), ym - 12 * u, 46 * u, 24 * u);
  ctx.globalAlpha *= 0.8; for (let i = 0; i < 3; i++) ctx.fillRect(x + side * 8 * u - (side > 0 ? 0 : 46 * u) + (6 + i * 13) * u, ym - 5 * u, 9 * u, 10 * u); ctx.globalAlpha /= 0.8;
}
// 方位のテープ（上）
function heading(ctx, cx, y, wd, t, u) {
  const step = 18 * u, off = (Math.sin(t * 0.8) * 40 * u) % step;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - wd / 2, y - 20 * u, wd, 40 * u); ctx.clip(); ctx.lineWidth = 2 * u;
  for (let x = cx - wd / 2 - step + off, i = 0; x < cx + wd / 2 + step; x += step, i++) { const big = i % 3 === 0; line(ctx, [[x, y], [x, y - (big ? 14 : 7) * u]]); }
  ctx.restore(); ctx.lineWidth = 2.5 * u; line(ctx, [[cx - wd / 2, y], [cx + wd / 2, y]]);
  ctx.beginPath(); ctx.moveTo(cx, y + 4 * u); ctx.lineTo(cx - 8 * u, y + 16 * u); ctx.lineTo(cx + 8 * u, y + 16 * u); ctx.closePath(); ctx.fill();
}
// 四角いレーダー：格子・回る掃引・光点
function radar(ctx, x, y, s, t, u, col) {
  ctx.lineWidth = 2.5 * u; ctx.strokeRect(x, y, s, s);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
  ctx.lineWidth = 1 * u; ctx.globalAlpha *= 0.45; for (let i = 1; i < 4; i++) { line(ctx, [[x + s * i / 4, y], [x + s * i / 4, y + s]]); line(ctx, [[x, y + s * i / 4], [x + s, y + s * i / 4]]); } ctx.globalAlpha /= 0.45;
  const cx = x + s / 2, cy = y + s / 2, a = t * q(2.2);
  ctx.lineWidth = 1.5 * u; for (const r of [0.2, 0.36]) { ctx.beginPath(); ctx.arc(cx, cy, s * r, 0, TAU); ctx.globalAlpha *= 0.6; ctx.stroke(); ctx.globalAlpha /= 0.6; }
  const g = ctx.createConicGradient(a - 1.2, cx, cy); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.19, rgba(col, 0.45)); g.addColorStop(0.191, rgba(col, 0)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x, y, s, s); ctx.fillStyle = rgba(col, 1);
  ctx.lineWidth = 2 * u; line(ctx, [[cx, cy], [cx + Math.cos(a) * s, cy + Math.sin(a) * s]]);
  for (const [bx, by, ph] of [[0.3, 0.28, 0.5], [0.7, 0.4, 2.1], [0.62, 0.74, 3.6]]) { const fade = 0.3 + 0.7 * Math.max(0, Math.cos(a - ph)) ; ctx.globalAlpha *= fade; ctx.beginPath(); ctx.arc(x + s * bx, y + s * by, 4 * u, 0, TAU); ctx.fill(); ctx.globalAlpha /= fade; }
  ctx.beginPath(); ctx.moveTo(cx, cy - 7 * u); ctx.lineTo(cx - 5 * u, cy + 5 * u); ctx.lineTo(cx + 5 * u, cy + 5 * u); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// 上下するバー
function bars(ctx, x, y, n, bw, hMax, t, u, seed = 1) {
  for (let i = 0; i < n; i++) { const v = 0.35 + 0.65 * Math.abs(Math.sin(t * q(1.3 + i * 0.37) + i * 1.7 * seed)); const hh = hMax * v;
    ctx.globalAlpha *= 0.25; ctx.fillRect(x + i * bw * 1.5, y - hMax, bw, hMax); ctx.globalAlpha /= 0.25; ctx.fillRect(x + i * bw * 1.5, y - hh, bw, hh); }
}
// 円グラフ（ドーナツ）：値が揺れる
function donut(ctx, cx, cy, r, t, u, ph = 0, spd = 1.1) {
  const v = 0.45 + 0.4 * Math.sin(t * q(spd) + ph);
  ctx.lineWidth = 7 * u; ctx.globalAlpha *= 0.25; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.globalAlpha /= 0.25;
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * v); ctx.stroke();
  ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.arc(cx, cy, r - 10 * u, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2 * u; line(ctx, [[cx - 6 * u, cy], [cx + 6 * u, cy]]);
}
export function drawHud(ctx, style, t, W, H, col, loop = 0) {
  LOOP = loop;
  const u = H / 540, cx = W / 2, cy = H / 2;
  ctx.save(); ctx.strokeStyle = rgba(col, 0.9); ctx.fillStyle = rgba(col, 0.9); ctx.lineCap = 'square'; ctx.lineJoin = 'miter'; ctx.shadowColor = rgba(col, 0.8); ctx.shadowBlur = 8 * u;
  if (style === 'A') { // 角のかぎ括弧＋左右の縦テープ（速度・高度）＋上の方位＋右下レーダー＋左下バー
    const X0 = 0.06 * W, Y0 = 0.09 * H, L = 70 * u; ctx.lineWidth = 3 * u;
    for (const [x, y, sx, sy] of [[X0, Y0, 1, 1], [W - X0, Y0, -1, 1], [W - X0, H - Y0, -1, -1], [X0, H - Y0, 1, -1]]) line(ctx, [[x, y + sy * L], [x, y], [x + sx * L, y]]);
    tape(ctx, 0.2 * W, 0.22 * H, 0.6 * H, -1, t, 30, u, col); tape(ctx, 0.8 * W, 0.22 * H, 0.6 * H, 1, t, -45, u, col);
    heading(ctx, cx, 0.13 * H, 0.36 * W, t, u);
    radar(ctx, W - X0 - 150 * u, H - Y0 - 150 * u, 130 * u, t, u, col);
    bars(ctx, X0 + 34 * u, H - Y0 - 26 * u, 7, 10 * u, 70 * u, t, u);
    ctx.lineWidth = 2 * u; for (let i = -5; i <= 5; i++) if (i) line(ctx, [[cx + i * 34 * u, cy - (i % 5 ? 4 : 9) * u], [cx + i * 34 * u, cy + (i % 5 ? 4 : 9) * u]]);
  } else if (style === 'B' || style === 'Blite') { const lite = style === 'Blite'; // Blite：簡易版（枠・弧の目盛りはそのまま、動く要素を少なく、ゆっくり） // 丸みのある大きな枠（上下中央にくぼみ）＋左右の弧の目盛り＋右上レーダー＋左上の円グラフ2つ＋下のバー
    const x0 = 0.05 * W, y0 = 0.1 * H, x1 = W - x0, y1 = H - y0, r = 60 * u, nw = 70 * u, nd = 14 * u;
    ctx.lineWidth = 3 * u; ctx.beginPath();
    ctx.moveTo(x0 + r, y0); ctx.lineTo(cx - nw - nd, y0); ctx.lineTo(cx - nw, y0 + nd); ctx.lineTo(cx + nw, y0 + nd); ctx.lineTo(cx + nw + nd, y0); ctx.lineTo(x1 - r, y0); ctx.arcTo(x1, y0, x1, y0 + r, r);
    ctx.lineTo(x1, y1 - r); ctx.arcTo(x1, y1, x1 - r, y1, r); ctx.lineTo(cx + nw + nd, y1); ctx.lineTo(cx + nw, y1 - nd); ctx.lineTo(cx - nw, y1 - nd); ctx.lineTo(cx - nw - nd, y1); ctx.lineTo(x0 + r, y1); ctx.arcTo(x0, y1, x0, y1 - r, r); ctx.lineTo(x0, y0 + r); ctx.arcTo(x0, y0, x0 + r, y0, r); ctx.stroke();
    for (const sx of [-1, 1]) { const R = 260 * u, ccx = cx - sx * 60 * u; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(ccx, cy, R, sx > 0 ? -0.55 : Math.PI - 0.55, sx > 0 ? 0.55 : Math.PI + 0.55); ctx.stroke();
      ctx.lineWidth = 2 * u; // 目盛りは長い線が 4 本ごと。進み具合 p（0〜1）で 4 本分ずれて一周するので、どの長さでもつなぎ目が出ない
      const fr = t * q(TAU * (lite ? 0.1 : 0.25) / 0.2) / TAU; let p = fr - Math.floor(fr); if (p > 1 - 1e-6) p = 0; const off = p * 0.2 * sx;
      for (let i = -16; i <= 16; i++) { const aa = (sx > 0 ? 0 : Math.PI) + i * 0.05 + off; if (Math.abs(aa - (sx > 0 ? 0 : Math.PI)) > 0.55) continue; const L = (((i % 4) + 4) % 4 ? 7 : 15) * u; line(ctx, [[ccx + Math.cos(aa) * R, cy + Math.sin(aa) * R], [ccx + Math.cos(aa) * (R - L), cy + Math.sin(aa) * (R - L)]]); }
      ctx.beginPath(); const pa = sx > 0 ? 0 : Math.PI; ctx.moveTo(ccx + Math.cos(pa) * (R + 6 * u), cy); ctx.lineTo(ccx + Math.cos(pa) * (R + 20 * u), cy - 8 * u); ctx.lineTo(ccx + Math.cos(pa) * (R + 20 * u), cy + 8 * u); ctx.closePath(); ctx.fill(); }
    if (!lite) {
      radar(ctx, x1 - 170 * u, y0 + 30 * u, 120 * u, t, u, col);
      donut(ctx, x0 + 70 * u, y0 + 80 * u, 30 * u, t, u, 0); donut(ctx, x0 + 150 * u, y0 + 80 * u, 30 * u, t, u, 2);
      bars(ctx, x0 + 40 * u, y1 - 30 * u, 9, 9 * u, 55 * u, t, u, 2);
      ctx.lineWidth = 2 * u; ctx.strokeRect(x1 - 170 * u, y1 - 100 * u, 120 * u, 14 * u); ctx.fillRect(x1 - 168 * u, y1 - 98 * u, 120 * u * (0.5 + 0.3 * Math.sin(t * q(1))) - 4 * u, 10 * u);
    } else {
      // 簡易版：左上に円グラフ1つ（ゆっくり）、右下に横のゲージ1本（ゆっくり）、左下と右上に小さな静かな目印
      donut(ctx, x0 + 80 * u, y0 + 80 * u, 28 * u, t, u, 0, 0.55);
      ctx.lineWidth = 2 * u; ctx.strokeRect(x1 - 170 * u, y1 - 80 * u, 120 * u, 12 * u); ctx.fillRect(x1 - 168 * u, y1 - 78 * u, 116 * u * (0.55 + 0.2 * Math.sin(t * q(0.6))), 8 * u);
      ctx.lineWidth = 2 * u; for (let i = 0; i < 4; i++) line(ctx, [[x1 - 160 * u + i * 26 * u, y0 + 40 * u], [x1 - 144 * u + i * 26 * u, y0 + 40 * u]]);
      for (let i = 0; i < 3; i++) line(ctx, [[x0 + 50 * u, y1 - 40 * u - i * 12 * u], [x0 + (90 + i * 15) * u, y1 - 40 * u - i * 12 * u]]);
    }
  } else { // C 斜めに角を切った枠（左右に太い縁）＋中央の翼形の目盛り＋左右のかぎ括弧＋右側の円グラフ2つ＋左のバー＋右下レーダー
    const x0 = 0.04 * W, y0 = 0.08 * H, x1 = W - x0, y1 = H - y0, c = 30 * u;
    ctx.lineWidth = 3 * u; line(ctx, [[x0 + c, y0], [cx - 200 * u, y0], [cx - 185 * u, y0 + 12 * u], [cx + 185 * u, y0 + 12 * u], [cx + 200 * u, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [cx + 200 * u, y1], [cx + 185 * u, y1 - 12 * u], [cx - 185 * u, y1 - 12 * u], [cx - 200 * u, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]], true);
    ctx.globalAlpha *= 0.55; ctx.fillRect(x0 - 8 * u, y0 + c + 20 * u, 8 * u, 120 * u); ctx.fillRect(x1, y0 + c + 20 * u, 8 * u, 120 * u); ctx.fillRect(x0 - 8 * u, y1 - c - 140 * u, 8 * u, 120 * u); ctx.fillRect(x1, y1 - c - 140 * u, 8 * u, 120 * u); ctx.globalAlpha /= 0.55;
    for (const sx of [-1, 1]) { ctx.lineWidth = 3 * u; const bx = cx + sx * 270 * u; line(ctx, [[bx + sx * 15 * u, cy - 165 * u], [bx, cy - 150 * u], [bx, cy + 150 * u], [bx + sx * 15 * u, cy + 165 * u]]);
      line(ctx, [[cx + sx * 75 * u, cy - 45 * u], [cx + sx * 160 * u, cy - 45 * u], [cx + sx * 190 * u, cy - 70 * u]]); line(ctx, [[cx + sx * 75 * u, cy + 45 * u], [cx + sx * 160 * u, cy + 45 * u], [cx + sx * 190 * u, cy + 70 * u]]);
      ctx.lineWidth = 2 * u; line(ctx, [[cx + sx * 85 * u, cy], [cx + sx * 240 * u, cy]]); const sh = ((t * 20 * sx) % 13) * u; for (let i = 0; i < 12; i++) { const x = cx + sx * (90 + i * 13) * u + sh; if (Math.abs(x - cx) < 85 * u || Math.abs(x - cx) > 240 * u) continue; line(ctx, [[x, cy - (i % 4 ? 4 : 8) * u], [x, cy + (i % 4 ? 4 : 8) * u]]); } }
    donut(ctx, x1 - 75 * u, cy - 50 * u, 26 * u, t, u, 1); donut(ctx, x1 - 75 * u, cy + 30 * u, 26 * u, t, u, 3);
    bars(ctx, x0 + 40 * u, cy + 50 * u, 6, 10 * u, 80 * u, t, u, 3);
    ctx.lineWidth = 2 * u; ctx.strokeRect(x0 + 40 * u, cy - 80 * u, 100 * u, 10 * u); ctx.fillRect(x0 + 42 * u, cy - 78 * u, 96 * u * (0.55 + 0.3 * Math.sin(t * 0.9)), 6 * u);
    radar(ctx, x1 - 150 * u, y1 - 145 * u, 110 * u, t, u, col);
  }
  ctx.restore();
}
