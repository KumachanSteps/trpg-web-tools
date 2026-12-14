// ロックオン照準のデザイン案（静止画）。style: A〜D。中心 (cx,cy)、u=h/540、col=[r,g,b]
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function br(ctx, x, y, r, len) { for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(x + sx * r, y + sy * (r - len)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - len), y + sy * r); ctx.stroke(); } }
function tri(ctx, x, y, s, rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(-s * 0.5, -s * 0.6); ctx.lineTo(s * 0.5, -s * 0.6); ctx.closePath(); ctx.fill(); ctx.restore(); }
// k：組み上がりの進み具合（0→1）。1 で静止画と同じ形
export function drawReticle(ctx, style, cx, cy, u, col, k = 1) {
  const e = 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3), m = (a, b) => a + (b - a) * e;
  ctx.save(); ctx.strokeStyle = rgba(col, 1); ctx.fillStyle = rgba(col, 1); ctx.lineCap = 'square'; ctx.shadowColor = rgba(col, 0.9); ctx.shadowBlur = 12 * u;
  if (style === 'A') { // 現行：回転したひし形＋二重の輪（外は点線）＋四方の三角＋小さなかぎ括弧
    ctx.lineWidth = 4.5 * u; ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4); ctx.strokeRect(-46 * u, -46 * u, 92 * u, 92 * u); ctx.restore();
    ctx.lineWidth = 4 * u; br(ctx, cx, cy, 44 * u, 14 * u);
    ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(cx, cy, 100 * u, 0, 7); ctx.stroke();
    ctx.setLineDash([10 * u, 8 * u]); ctx.beginPath(); ctx.arc(cx, cy, 118 * u, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) tri(ctx, cx + Math.sin(i * Math.PI / 2) * 145 * u, cy - Math.cos(i * Math.PI / 2) * 145 * u, 12 * u, i * Math.PI / 2);
  } else if (style === 'B') { // 戦闘機の目標ボックス：太い四角＋対角の X＋上に下向きの三角＋左右の横棒
    ctx.lineWidth = 5 * u; ctx.strokeRect(cx - 70 * u, cy - 70 * u, 140 * u, 140 * u);
    ctx.lineWidth = 2.5 * u; ctx.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(cx + sx * 70 * u, cy + sy * 70 * u); ctx.lineTo(cx + sx * 26 * u, cy + sy * 26 * u); } ctx.stroke();
    tri(ctx, cx, cy - 100 * u, 16 * u, 0);
    ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.moveTo(cx - 170 * u, cy); ctx.lineTo(cx - 95 * u, cy); ctx.moveTo(cx + 95 * u, cy); ctx.lineTo(cx + 170 * u, cy); ctx.stroke();
    ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(cx, cy, 6 * u, 0, 7); ctx.stroke();
  } else if (style === 'C') { // シーカーの円：目盛りの外輪が回りながら縮んで止まり、弧のかぎ括弧が外から閉じ、十字が伸びる
    const R = m(210, 130) * u, rot = m(-0.9, 0);
    ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2 + rot, L = (i % 6 ? 8 : 18) * u; ctx.lineWidth = (i % 6 ? 1.5 : 3) * u; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a) * (R - L), cy + Math.sin(a) * (R - L)); ctx.stroke(); }
    const r2 = m(150, 72) * u, sp = m(0.15, 0.42);
    ctx.lineWidth = 6 * u; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2 - rot * 0.6; ctx.beginPath(); ctx.arc(cx, cy, r2, a - sp, a + sp); ctx.stroke(); }
    const L1 = m(30, 100) * u;
    ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(cx - L1, cy); ctx.lineTo(cx - 22 * u, cy); ctx.moveTo(cx + 22 * u, cy); ctx.lineTo(cx + L1, cy); ctx.moveTo(cx, cy - L1); ctx.lineTo(cx, cy - 22 * u); ctx.moveTo(cx, cy + 22 * u); ctx.lineTo(cx, cy + L1); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 5 * u, 0, 7); ctx.fill();
  } else { // D ミサイルの照準：六角形が回りながら縮み、三角が外から内へ寄り、二重のかぎ括弧が閉じ、左右の目盛りが寄ってくる
    const hr = m(110, 62) * u, hrot = m(Math.PI / 3, 0);
    ctx.lineWidth = 4 * u; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6 + hrot; const x = cx + Math.cos(a) * hr, y = cy + Math.sin(a) * hr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke();
    const td = m(200, 98) * u;
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; tri(ctx, cx + Math.cos(a) * td, cy + Math.sin(a) * td, 14 * u, a + Math.PI / 2); }
    ctx.lineWidth = 4 * u; br(ctx, cx, cy, m(230, 130) * u, 34 * u); ctx.lineWidth = 2 * u; br(ctx, cx, cy, m(260, 145) * u, 18 * u);
    const tx = m(300, 190) * u;
    ctx.lineWidth = 2 * u; for (const sx of [-1, 1]) for (let i = -4; i <= 4; i++) { const x = cx + sx * tx, y = cy + i * 14 * u, L = (i % 2 ? 8 : 16) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx, cy, 4 * u, 0, 7); ctx.fill();
  }
  ctx.restore();
}
