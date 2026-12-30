// 神話・異界の攻撃（TK 2026-12-28 攻撃エフェクト拡張 8）：呪いの刻印（五芒星）。触手・精神攻撃は TK 判断で削除（2026-12-30）
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), eo = t => 1 - Math.pow(1 - cl(t), 3), eio = t => { t = cl(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function glow(ctx, b, c, f) { ctx.save(); ctx.shadowBlur = b; ctx.shadowColor = c; f(); ctx.restore(); }
function bez(P, t) { const m = 1 - t; return [m * m * m * P[0][0] + 3 * m * m * t * P[1][0] + 3 * m * t * t * P[2][0] + t * t * t * P[3][0], m * m * m * P[0][1] + 3 * m * m * t * P[1][1] + 3 * m * t * t * P[2][1] + t * t * t * P[3][1]]; }

/* ---------- 呪いの刻印：命中点に紋様が線を引くように焼きつき、赤くくすぶって、煙と火の粉を残してゆっくり消える（2.2 秒） ---------- */
export const CURSE_END = 2.2;
export function prepareCurse({ w, h, seed = 1 }) {
  const r = rng(seed * 29 + 21), u = h / 540, cx = w / 2, cy = h * 0.54;
  const smoke = Array.from({ length: 26 }, () => ({ x: (r() - 0.5) * 300, b: 0.5 + r() * 1.2, life: 0.8 + r() * 0.5, R: 26 + r() * 36, up: 120 + r() * 120 }));
  const embers = Array.from({ length: 40 }, () => ({ a: r() * TAU, d: 110 + r() * 100, b: 0.6 + r() * 1.0, life: 0.5 + r() * 0.5, up: 40 + r() * 80, s: 1 + r() * 1.5, g: 100 + r() * 80 | 0 }));
  return { w, h, u, cx, cy, smoke, embers };
}
// 紋様。各パーツは描き始め時刻 s と長さ d を持ち、k（0..1）まで描く
function sigil(ctx, cx, cy, u, t, extra) {
  const P = (s, d) => cl((t - s) / d);
  let k = P(0.0, 0.3); if (k > 0) { ctx.beginPath(); ctx.arc(cx, cy, 160 * u, -Math.PI / 2, -Math.PI / 2 + k * TAU); ctx.stroke(); }
  k = P(0.08, 0.3); if (k > 0) { ctx.beginPath(); ctx.arc(cx, cy, 140 * u, -Math.PI / 2, -Math.PI / 2 - k * TAU, true); ctx.stroke(); }
  const pt = i => { const a = -Math.PI / 2 + i * 2 / 5 * TAU; return [cx + Math.cos(a) * 140 * u, cy + Math.sin(a) * 140 * u]; };
  for (let i = 0; i < 5; i++) { k = P(0.3 + i * 0.055, 0.07); if (k <= 0) continue; const [x0, y0] = pt(i), [x1, y1] = pt(i + 1); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); ctx.stroke(); }
  k = P(0.55, 0.15); if (k > 0) { ctx.beginPath(); ctx.arc(cx, cy, 46 * u, 0, k * TAU); ctx.stroke(); }
  k = P(0.62, 0.12); if (k > 0) { ctx.save(); ctx.translate(cx, cy); ctx.scale(1, k); ctx.beginPath(); ctx.moveTo(-34 * u, 0); ctx.quadraticCurveTo(0, -26 * u, 34 * u, 0); ctx.quadraticCurveTo(0, 26 * u, -34 * u, 0); ctx.stroke(); ctx.restore(); }
  k = P(0.74, 0.06); if (k > 0) { ctx.beginPath(); ctx.arc(cx, cy, 8 * u * k, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 10; i++) { k = P(0.45 + i * 0.025, 0.05); if (k <= 0) continue; const a = (i + 0.5) / 10 * TAU - Math.PI / 2, x = cx + Math.cos(a) * 150 * u, y = cy + Math.sin(a) * 150 * u, s = 5 * u * k; ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.beginPath(); const m = i % 4;
    if (m == 0) { ctx.moveTo(-s, -s); ctx.lineTo(0, s); ctx.lineTo(s, -s); } else if (m == 1) { ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); } else if (m == 2) { ctx.arc(0, 0, s * 0.8, 0, Math.PI); } else { ctx.moveTo(-s, -s * 0.8); ctx.lineTo(s, s * 0.8); ctx.moveTo(-s, s * 0.8); ctx.lineTo(0, 0); } ctx.stroke(); ctx.restore(); }
  for (let i = 0; i < 5; i++) { k = P(0.78 + i * 0.02, 0.06); if (k <= 0) continue; const a = -Math.PI / 2 + i / 5 * TAU; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 162 * u, cy + Math.sin(a) * 162 * u); ctx.lineTo(cx + Math.cos(a) * (162 + 38 * k) * u, cy + Math.sin(a) * (162 + 38 * k) * u); ctx.stroke(); }
}
export function drawCurse(ctx, t, st) {
  if (t < 0 || t > CURSE_END) return;
  const { u, cx, cy } = st, out = 1 - cl((t - (CURSE_END - 0.6)) / 0.6);
  const flare = t < 0.9 ? 0.75 : t < 1.0 ? 0.75 + 0.6 * (t - 0.9) / 0.1 : 1.35 - 0.45 * cl((t - 1.0) / 0.35);
  const flick = 0.9 + 0.1 * Math.sin(t * 37) * Math.sin(t * 23);
  // 焼けたにじみ
  const bk = eo((t - 0.2) / 0.8) * out; if (bk > 0) { ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 190 / 230); const g = ctx.createRadialGradient(0, 0, 60 * u, 0, 0, 230 * u); g.addColorStop(0, `rgba(30,0,5,${0.55 * bk})`); g.addColorStop(0.7, `rgba(50,5,10,${0.35 * bk})`); g.addColorStop(1, 'rgba(40,0,5,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 230 * u, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 赤い光（描かれた線が燃える）→ 黒い線 → 細いハイライト
  const ga = cl(flare * flick) * out; ctx.save(); ctx.globalAlpha = ga; glow(ctx, 22 * u * flare, 'rgba(255,60,30,0.9)', () => { ctx.strokeStyle = 'rgba(255,90,40,0.85)'; ctx.lineWidth = 6 * u; sigil(ctx, cx, cy, u, t); }); ctx.restore();
  ctx.save(); ctx.globalAlpha = out; ctx.strokeStyle = 'rgba(15,4,6,1)'; ctx.lineWidth = 3.2 * u; sigil(ctx, cx, cy, u, t); ctx.restore();
  ctx.save(); ctx.globalAlpha = ga * 0.8; glow(ctx, 8 * u, '#f63', () => { ctx.strokeStyle = 'rgba(255,170,90,0.4)'; ctx.lineWidth = u; sigil(ctx, cx, cy, u, t); }); ctx.restore();
  // 描いている線の先の火花：線を引く間だけ
  // 煙・火の粉
  for (const s of st.smoke) { const a = t - s.b; if (a < 0 || a > s.life) continue; const q = a / s.life, x = cx + s.x * u, y = cy - (40 + s.up * eo(q)) * u, R = s.R * u * (1 + q); const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(40,30,35,${0.28 * Math.sin(q * Math.PI) * out})`); g.addColorStop(1, 'rgba(40,30,35,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); }
  for (const e of st.embers) { const a = t - e.b; if (a < 0 || a > e.life) continue; const q = a / e.life; ctx.fillStyle = `rgba(255,${e.g},50,${(1 - q) * out})`; ctx.beginPath(); ctx.arc(cx + Math.cos(e.a) * e.d * u, cy + Math.sin(e.a) * e.d * u - e.up * q * u, e.s * u, 0, TAU); ctx.fill(); }
}
