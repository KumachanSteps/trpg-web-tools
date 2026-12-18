// 突風の一撃（空気砲。TK 2026-12-18）：中心で空気がはじけ、輪と空気の筋が外へ広がり、ほこりが吹き飛ぶ。紙片はなし（TK：チープなのでカット）
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), eo = t => 1 - Math.pow(1 - cl(t), 3);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const GUST_END = 1.0;
export function prepareGust({ w, h, seed = 1 }) {
  const r = rng(seed * 41 + 9), u = h / 540;
  const streaks = Array.from({ length: 60 }, () => ({ a: r() * TAU, d0: 40 + r() * 60, len: 120 + r() * 260, wd: 1 + r() * 2.5, al: 0.35 + r() * 0.45, dl: r() * 0.08, sp: 0.8 + r() * 0.5 }));
  const dust = Array.from({ length: 50 }, () => ({ a: r() * TAU, d0: 30 + r() * 80, v: 300 + r() * 450, sz: 1.5 + r() * 3, al: 0.4 + r() * 0.4 }));
  return { w, h, u, cx: w / 2, cy: h / 2, streaks, dust };
}
export function drawGust(ctx, t, st) {
  if (t < 0 || t > GUST_END) return;
  const { u, cx, cy } = st, out = 1 - cl((t - 0.55) / (GUST_END - 0.55));
  ctx.save(); ctx.lineCap = 'round';
  // 中心のはじける空気（白いもや）
  const pk = t < 0.08 ? t / 0.08 : 1 - cl((t - 0.08) / 0.4);
  if (pk > 0) { const R = (70 + 90 * eo(t / 0.4)) * u, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(235,248,255,${0.6 * pk})`); g.addColorStop(1, 'rgba(235,248,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill(); }
  // 広がる輪（空気のゆがみ）3本
  for (let k = 0; k < 3; k++) {
    const a = t - k * 0.07; if (a < 0) continue;
    const R = (60 + 520 * eo(a / 0.7)) * u, al = (0.4 - k * 0.1) * (1 - cl(a / 0.7));
    if (al <= 0) continue;
    ctx.strokeStyle = `rgba(225,240,255,${al})`; ctx.lineWidth = (7 - k * 1.8) * u; ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.3, R, 0, 0, TAU); ctx.stroke();
  }
  // 外へ飛ぶ空気の筋
  for (const s of st.streaks) {
    const a = t - s.dl; if (a < 0) continue;
    const p = eo(a / (0.45 * s.sp)), d0 = (s.d0 + 420 * p) * u, d1 = d0 + s.len * u * (0.4 + 0.6 * p), al = s.al * out * cl(a / 0.05);
    if (al <= 0.01) continue;
    const x0 = cx + Math.cos(s.a) * d0, y0 = cy + Math.sin(s.a) * d0 * 0.75, x1 = cx + Math.cos(s.a) * d1, y1 = cy + Math.sin(s.a) * d1 * 0.75;
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(230,245,255,0)'); g.addColorStop(0.5, `rgba(230,245,255,${al})`); g.addColorStop(1, 'rgba(230,245,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = s.wd * u; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // 吹き飛ぶほこり
  for (const d of st.dust) {
    const dd = (d.d0 + d.v * eo(t / 0.8)) * u, al = d.al * out;
    ctx.fillStyle = `rgba(200,185,160,${al})`; ctx.beginPath(); ctx.arc(cx + Math.cos(d.a) * dd, cy + Math.sin(d.a) * dd * 0.75, d.sz * u, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
